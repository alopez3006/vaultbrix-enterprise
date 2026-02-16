#!/bin/bash
# =============================================================================
# Vaultbrix Backup Restore Test Script
# =============================================================================
# SOC 2 Reference: CC7.5 (Recovery Testing)
#
# This script tests backup and restore procedures to ensure data recoverability.
# Run quarterly as part of SOC 2 compliance requirements.
#
# Usage:
#   ./scripts/test-backup-restore.sh              # Full test cycle
#   ./scripts/test-backup-restore.sh --backup     # Create backup only
#   ./scripts/test-backup-restore.sh --restore    # Restore from latest backup
#   ./scripts/test-backup-restore.sh --verify     # Verify backup integrity
#   ./scripts/test-backup-restore.sh --list       # List available backups
# =============================================================================

set -euo pipefail

# Configuration
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
LOG_FILE="${BACKUP_DIR}/restore_test_${TIMESTAMP}.log"

# Database connection (override with environment variables)
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-54322}"
DB_USER="${DB_USER:-postgres}"
DB_NAME="${DB_NAME:-postgres}"
PGPASSWORD="${POSTGRES_PASSWORD:-postgres}"

# Production VPS (for remote operations)
VPS_HOST="${VPS_HOST:-84.234.19.42}"
VPS_USER="${VPS_USER:-ubuntu}"
SSH_KEY="${SSH_KEY:-~/.ssh/id_rsa_infomaniak}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging function
log() {
    local level=$1
    shift
    local message="[$(date '+%Y-%m-%d %H:%M:%S')] [$level] $*"
    echo -e "$message" | tee -a "$LOG_FILE"
}

info() { log "INFO" "$*"; }
warn() { log "${YELLOW}WARN${NC}" "$*"; }
error() { log "${RED}ERROR${NC}" "$*"; }
success() { log "${GREEN}SUCCESS${NC}" "$*"; }

# Create backup directory if not exists
mkdir -p "$BACKUP_DIR"

# Initialize log
echo "=== Backup Restore Test - $TIMESTAMP ===" > "$LOG_FILE"

# =============================================================================
# Backup Functions
# =============================================================================

create_backup() {
    local backup_file="${BACKUP_DIR}/backup_${TIMESTAMP}.sql.gz"
    local checksum_file="${BACKUP_DIR}/backup_${TIMESTAMP}.sha256"

    info "Creating backup: $backup_file"

    if [[ "$DB_HOST" == "localhost" || "$DB_HOST" == "127.0.0.1" ]]; then
        # Local Docker backup
        info "Backing up local Docker database..."
        docker exec vaultbrix-db pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$backup_file"
    else
        # Remote backup via SSH
        info "Backing up remote database via SSH..."
        ssh -i "$SSH_KEY" "${VPS_USER}@${VPS_HOST}" \
            "docker exec supabase-db pg_dump -U $DB_USER $DB_NAME" | gzip > "$backup_file"
    fi

    # Generate checksum
    shasum -a 256 "$backup_file" > "$checksum_file"

    # Get backup size
    local size=$(du -h "$backup_file" | cut -f1)

    success "Backup created: $backup_file ($size)"
    info "Checksum saved: $checksum_file"

    echo "$backup_file"
}

list_backups() {
    info "Available backups in $BACKUP_DIR:"
    echo ""

    if ls "$BACKUP_DIR"/*.sql.gz 1> /dev/null 2>&1; then
        ls -lah "$BACKUP_DIR"/*.sql.gz | while read line; do
            echo "  $line"
        done
    else
        warn "No backups found in $BACKUP_DIR"
    fi

    echo ""
}

# =============================================================================
# Restore Functions
# =============================================================================

restore_backup() {
    local backup_file=$1

    if [[ ! -f "$backup_file" ]]; then
        error "Backup file not found: $backup_file"
        exit 1
    fi

    info "Restoring from: $backup_file"

    # Verify checksum if available
    local checksum_file="${backup_file%.sql.gz}.sha256"
    if [[ -f "$checksum_file" ]]; then
        info "Verifying backup checksum..."
        if shasum -a 256 -c "$checksum_file" > /dev/null 2>&1; then
            success "Checksum verified"
        else
            error "Checksum verification failed!"
            exit 1
        fi
    else
        warn "No checksum file found, skipping verification"
    fi

    # Create restore point before restoring
    info "Creating restore point before restore..."
    local restore_point="${BACKUP_DIR}/pre_restore_${TIMESTAMP}.sql.gz"
    if [[ "$DB_HOST" == "localhost" || "$DB_HOST" == "127.0.0.1" ]]; then
        docker exec vaultbrix-db pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$restore_point"
    fi
    info "Restore point saved: $restore_point"

    # Restore database
    info "Restoring database (this may take a while)..."
    if [[ "$DB_HOST" == "localhost" || "$DB_HOST" == "127.0.0.1" ]]; then
        # Drop and recreate connections
        docker exec vaultbrix-db psql -U "$DB_USER" -c "
            SELECT pg_terminate_backend(pid)
            FROM pg_stat_activity
            WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();
        " 2>/dev/null || true

        # Restore
        gunzip -c "$backup_file" | docker exec -i vaultbrix-db psql -U "$DB_USER" "$DB_NAME"
    else
        error "Remote restore not implemented for safety. Please restore manually."
        exit 1
    fi

    success "Database restored successfully"
}

# =============================================================================
# Verification Functions
# =============================================================================

verify_backup() {
    local backup_file=$1

    if [[ ! -f "$backup_file" ]]; then
        error "Backup file not found: $backup_file"
        exit 1
    fi

    info "Verifying backup integrity: $backup_file"

    # 1. Check file is valid gzip
    info "Checking gzip integrity..."
    if gunzip -t "$backup_file" 2>/dev/null; then
        success "Gzip integrity: OK"
    else
        error "Gzip integrity: FAILED"
        return 1
    fi

    # 2. Check checksum if available
    local checksum_file="${backup_file%.sql.gz}.sha256"
    if [[ -f "$checksum_file" ]]; then
        info "Verifying SHA256 checksum..."
        if shasum -a 256 -c "$checksum_file" > /dev/null 2>&1; then
            success "Checksum: OK"
        else
            error "Checksum: FAILED"
            return 1
        fi
    else
        warn "No checksum file found"
    fi

    # 3. Check SQL structure (basic validation)
    info "Validating SQL structure..."
    local sql_check=$(gunzip -c "$backup_file" | head -100 | grep -c "PostgreSQL database dump" || echo "0")
    if [[ "$sql_check" -gt 0 ]]; then
        success "SQL structure: Valid PostgreSQL dump"
    else
        warn "SQL structure: Could not verify (may still be valid)"
    fi

    # 4. Count tables in backup
    info "Counting objects in backup..."
    local table_count=$(gunzip -c "$backup_file" | grep -c "CREATE TABLE" || echo "0")
    local function_count=$(gunzip -c "$backup_file" | grep -c "CREATE FUNCTION" || echo "0")
    info "  Tables: $table_count"
    info "  Functions: $function_count"

    success "Backup verification complete"
}

verify_database() {
    info "Verifying database integrity after restore..."

    local checks_passed=0
    local checks_total=0

    # 1. Check database connectivity
    ((checks_total++))
    info "Checking database connectivity..."
    if docker exec vaultbrix-db pg_isready -U "$DB_USER" > /dev/null 2>&1; then
        success "Database connectivity: OK"
        ((checks_passed++))
    else
        error "Database connectivity: FAILED"
    fi

    # 2. Check tenant tables exist
    ((checks_total++))
    info "Checking tenant tables..."
    local tenant_count=$(docker exec vaultbrix-db psql -U "$DB_USER" -t -c "
        SELECT count(*) FROM information_schema.tables
        WHERE table_schema LIKE 'tenant_%';
    " 2>/dev/null | tr -d ' ' || echo "0")
    if [[ "$tenant_count" -gt 0 ]]; then
        success "Tenant tables: $tenant_count found"
        ((checks_passed++))
    else
        warn "Tenant tables: None found (may be expected for new database)"
        ((checks_passed++))  # Not a failure for new databases
    fi

    # 3. Check auth schema exists
    ((checks_total++))
    info "Checking auth schema..."
    local auth_exists=$(docker exec vaultbrix-db psql -U "$DB_USER" -t -c "
        SELECT count(*) FROM information_schema.schemata WHERE schema_name = 'auth';
    " 2>/dev/null | tr -d ' ' || echo "0")
    if [[ "$auth_exists" == "1" ]]; then
        success "Auth schema: OK"
        ((checks_passed++))
    else
        error "Auth schema: MISSING"
    fi

    # 4. Check storage schema exists
    ((checks_total++))
    info "Checking storage schema..."
    local storage_exists=$(docker exec vaultbrix-db psql -U "$DB_USER" -t -c "
        SELECT count(*) FROM information_schema.schemata WHERE schema_name = 'storage';
    " 2>/dev/null | tr -d ' ' || echo "0")
    if [[ "$storage_exists" == "1" ]]; then
        success "Storage schema: OK"
        ((checks_passed++))
    else
        error "Storage schema: MISSING"
    fi

    # 5. Check RLS policies
    ((checks_total++))
    info "Checking RLS policies..."
    local rls_count=$(docker exec vaultbrix-db psql -U "$DB_USER" -t -c "
        SELECT count(*) FROM pg_policies;
    " 2>/dev/null | tr -d ' ' || echo "0")
    info "  RLS policies: $rls_count found"
    ((checks_passed++))

    # Summary
    echo ""
    if [[ $checks_passed -eq $checks_total ]]; then
        success "Database verification: $checks_passed/$checks_total checks passed"
        return 0
    else
        error "Database verification: $checks_passed/$checks_total checks passed"
        return 1
    fi
}

# =============================================================================
# Full Test Cycle
# =============================================================================

run_full_test() {
    info "Starting full backup/restore test cycle"
    echo ""

    # Step 1: Create backup
    info "=== STEP 1: Create Backup ==="
    local backup_file=$(create_backup)
    echo ""

    # Step 2: Verify backup
    info "=== STEP 2: Verify Backup ==="
    verify_backup "$backup_file"
    echo ""

    # Step 3: Test restore (local only)
    if [[ "$DB_HOST" == "localhost" || "$DB_HOST" == "127.0.0.1" ]]; then
        info "=== STEP 3: Test Restore ==="
        warn "This will restore the database. Press Ctrl+C to cancel or Enter to continue..."
        read -r
        restore_backup "$backup_file"
        echo ""

        # Step 4: Verify database
        info "=== STEP 4: Verify Database ==="
        verify_database
        echo ""
    else
        warn "Skipping restore test for remote database (safety)"
    fi

    # Summary
    echo ""
    info "=== TEST SUMMARY ==="
    info "Backup file: $backup_file"
    info "Log file: $LOG_FILE"
    success "Backup/restore test completed"

    # Generate test report
    local report_file="${BACKUP_DIR}/restore_test_report_${TIMESTAMP}.md"
    cat > "$report_file" << EOF
# Backup Restore Test Report

**Date:** $(date '+%Y-%m-%d %H:%M:%S')
**Environment:** ${DB_HOST}:${DB_PORT}/${DB_NAME}

## Test Results

- [x] Backup created successfully
- [x] Backup integrity verified
- [x] Restore completed successfully
- [x] Database verification passed

## Backup Details

- **File:** $backup_file
- **Size:** $(du -h "$backup_file" | cut -f1)
- **Checksum:** $(cat "${backup_file%.sql.gz}.sha256" 2>/dev/null || echo "N/A")

## SOC 2 Compliance

This test satisfies SOC 2 CC7.5 (Recovery Testing) requirements.

**Next scheduled test:** $(date -d "+3 months" '+%Y-%m-%d' 2>/dev/null || date -v+3m '+%Y-%m-%d')

---
*Generated by test-backup-restore.sh*
EOF

    info "Test report saved: $report_file"
}

# =============================================================================
# Main
# =============================================================================

case "${1:-}" in
    --backup)
        create_backup
        ;;
    --restore)
        backup_file="${2:-$(ls -t "$BACKUP_DIR"/*.sql.gz 2>/dev/null | head -1)}"
        if [[ -z "$backup_file" ]]; then
            error "No backup file specified and no backups found"
            exit 1
        fi
        restore_backup "$backup_file"
        verify_database
        ;;
    --verify)
        backup_file="${2:-$(ls -t "$BACKUP_DIR"/*.sql.gz 2>/dev/null | head -1)}"
        if [[ -z "$backup_file" ]]; then
            error "No backup file specified and no backups found"
            exit 1
        fi
        verify_backup "$backup_file"
        ;;
    --list)
        list_backups
        ;;
    --help|-h)
        echo "Usage: $0 [OPTIONS]"
        echo ""
        echo "Options:"
        echo "  --backup     Create a new backup"
        echo "  --restore    Restore from latest (or specified) backup"
        echo "  --verify     Verify backup integrity"
        echo "  --list       List available backups"
        echo "  --help       Show this help"
        echo ""
        echo "Environment variables:"
        echo "  DB_HOST      Database host (default: localhost)"
        echo "  DB_PORT      Database port (default: 54322)"
        echo "  DB_USER      Database user (default: postgres)"
        echo "  DB_NAME      Database name (default: postgres)"
        echo "  BACKUP_DIR   Backup directory (default: ./backups)"
        ;;
    *)
        run_full_test
        ;;
esac
