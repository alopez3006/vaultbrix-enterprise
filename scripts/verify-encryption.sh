#!/bin/bash
# =============================================================================
# Vaultbrix Encryption Verification Script
# =============================================================================
# SOC 2 Reference: CC6.1, CC6.7 (Encryption Controls)
#
# This script verifies that encryption at rest is properly configured.
# Run monthly as part of SOC 2 compliance requirements.
#
# Usage:
#   ./scripts/verify-encryption.sh              # Local/dev environment
#   ./scripts/verify-encryption.sh --production # Production environment
# =============================================================================

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PRODUCTION_MODE=false
VPS_HOST="${VPS_HOST:-84.234.19.42}"
VPS_USER="${VPS_USER:-ubuntu}"
SSH_KEY="${SSH_KEY:-~/.ssh/id_rsa_infomaniak}"

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --production|-p)
            PRODUCTION_MODE=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --production, -p    Check production environment"
            echo "  --help, -h          Show this help"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

echo "=============================================="
echo "  Vaultbrix Encryption Verification Report"
echo "=============================================="
echo ""
echo "Date: $(date '+%Y-%m-%d %H:%M:%S')"
echo "Environment: $([ "$PRODUCTION_MODE" = true ] && echo "PRODUCTION" || echo "DEVELOPMENT")"
echo ""

CHECKS_PASSED=0
CHECKS_FAILED=0
CHECKS_WARNED=0

# Helper functions
check_pass() {
    echo -e "${GREEN}✓${NC} $1"
    ((CHECKS_PASSED++))
}

check_fail() {
    echo -e "${RED}✗${NC} $1"
    ((CHECKS_FAILED++))
}

check_warn() {
    echo -e "${YELLOW}!${NC} $1"
    ((CHECKS_WARNED++))
}

run_remote() {
    if [ "$PRODUCTION_MODE" = true ]; then
        ssh -i "$SSH_KEY" "${VPS_USER}@${VPS_HOST}" "$1" 2>/dev/null
    else
        eval "$1" 2>/dev/null
    fi
}

# =============================================================================
# 1. LUKS Volume Encryption
# =============================================================================
echo "1. LUKS Volume Encryption"
echo "   ----------------------"

if [ "$PRODUCTION_MODE" = true ]; then
    LUKS_STATUS=$(run_remote "sudo cryptsetup status docker-encrypted 2>&1" || echo "not found")
    if echo "$LUKS_STATUS" | grep -q "cipher:"; then
        CIPHER=$(echo "$LUKS_STATUS" | grep cipher | awk '{print $2}')
        check_pass "LUKS enabled with cipher: $CIPHER"
    else
        check_warn "LUKS not detected on production (may use provider encryption)"
    fi
else
    check_warn "LUKS check skipped in development (not required for local)"
fi

echo ""

# =============================================================================
# 2. pgcrypto Extension
# =============================================================================
echo "2. pgcrypto Extension"
echo "   -------------------"

DB_CONTAINER=$([ "$PRODUCTION_MODE" = true ] && echo "supabase-db" || echo "vaultbrix-db")

PGCRYPTO_COUNT=$(run_remote "docker exec $DB_CONTAINER psql -U postgres -t -c \"SELECT count(*) FROM pg_extension WHERE extname = 'pgcrypto';\"" | tr -d ' ' || echo "0")

if [ "$PGCRYPTO_COUNT" = "1" ]; then
    check_pass "pgcrypto extension is enabled"
else
    check_fail "pgcrypto extension is NOT enabled"
    echo "       Run migration: 010_enable_pgcrypto.sql"
fi

# Check encryption schema
SCHEMA_EXISTS=$(run_remote "docker exec $DB_CONTAINER psql -U postgres -t -c \"SELECT count(*) FROM pg_namespace WHERE nspname = '_encryption';\"" | tr -d ' ' || echo "0")

if [ "$SCHEMA_EXISTS" = "1" ]; then
    check_pass "_encryption schema exists"
else
    check_warn "_encryption schema not found (run migration 010)"
fi

echo ""

# =============================================================================
# 3. Backup Encryption
# =============================================================================
echo "3. Backup Encryption"
echo "   ------------------"

if [ "$PRODUCTION_MODE" = true ]; then
    BACKUP_DIR="/opt/vaultbrix/backups"
    ENCRYPTED_BACKUP=$(run_remote "ls -t $BACKUP_DIR/*.age 2>/dev/null | head -1" || echo "")

    if [ -n "$ENCRYPTED_BACKUP" ]; then
        check_pass "Encrypted backups found: $ENCRYPTED_BACKUP"
    else
        # Check for gzip backups (acceptable but not ideal)
        GZIP_BACKUP=$(run_remote "ls -t $BACKUP_DIR/*.sql.gz 2>/dev/null | head -1" || echo "")
        if [ -n "$GZIP_BACKUP" ]; then
            check_warn "Backups are compressed but not encrypted with age"
            echo "       Consider using: age -r <public_key> backup.sql.gz"
        else
            check_fail "No backups found in $BACKUP_DIR"
        fi
    fi
else
    BACKUP_DIR="./backups"
    if ls "$BACKUP_DIR"/*.sql.gz 1> /dev/null 2>&1; then
        check_pass "Development backups exist (encryption not required for dev)"
    else
        check_warn "No development backups found (run test-backup-restore.sh)"
    fi
fi

echo ""

# =============================================================================
# 4. TLS in Transit
# =============================================================================
echo "4. TLS in Transit"
echo "   ---------------"

if [ "$PRODUCTION_MODE" = true ]; then
    # Check API endpoint
    TLS_CHECK=$(timeout 10 openssl s_client -connect api.vaultbrix.com:443 </dev/null 2>/dev/null || echo "failed")

    if echo "$TLS_CHECK" | grep -q "Verify return code: 0"; then
        CERT_SUBJECT=$(echo "$TLS_CHECK" | grep "subject=" | head -1)
        check_pass "Valid TLS certificate for api.vaultbrix.com"
    else
        check_fail "TLS verification failed for api.vaultbrix.com"
    fi

    # Check app endpoint
    TLS_CHECK_APP=$(timeout 10 openssl s_client -connect app.vaultbrix.com:443 </dev/null 2>/dev/null || echo "failed")

    if echo "$TLS_CHECK_APP" | grep -q "Verify return code: 0"; then
        check_pass "Valid TLS certificate for app.vaultbrix.com"
    else
        check_fail "TLS verification failed for app.vaultbrix.com"
    fi
else
    check_warn "TLS check skipped in development (localhost uses HTTP)"
fi

echo ""

# =============================================================================
# 5. Database Connection Encryption
# =============================================================================
echo "5. Database Connection Encryption"
echo "   --------------------------------"

SSL_MODE=$(run_remote "docker exec $DB_CONTAINER psql -U postgres -t -c \"SHOW ssl;\"" | tr -d ' ' || echo "off")

if [ "$SSL_MODE" = "on" ]; then
    check_pass "PostgreSQL SSL is enabled"
else
    if [ "$PRODUCTION_MODE" = true ]; then
        check_fail "PostgreSQL SSL is disabled in production"
    else
        check_warn "PostgreSQL SSL is disabled (acceptable for local development)"
    fi
fi

echo ""

# =============================================================================
# 6. Data Checksums
# =============================================================================
echo "6. Data Integrity (Checksums)"
echo "   ---------------------------"

CHECKSUMS=$(run_remote "docker exec $DB_CONTAINER psql -U postgres -t -c \"SHOW data_checksums;\"" | tr -d ' ' || echo "off")

if [ "$CHECKSUMS" = "on" ]; then
    check_pass "PostgreSQL data checksums are enabled"
else
    check_warn "Data checksums not enabled (consider for new deployments)"
fi

echo ""

# =============================================================================
# Summary
# =============================================================================
echo "=============================================="
echo "  Summary"
echo "=============================================="
echo ""
echo -e "Passed:  ${GREEN}$CHECKS_PASSED${NC}"
echo -e "Warnings: ${YELLOW}$CHECKS_WARNED${NC}"
echo -e "Failed:  ${RED}$CHECKS_FAILED${NC}"
echo ""

if [ $CHECKS_FAILED -eq 0 ]; then
    echo -e "${GREEN}All critical checks passed.${NC}"
    if [ $CHECKS_WARNED -gt 0 ]; then
        echo -e "${YELLOW}Review warnings for potential improvements.${NC}"
    fi
    exit 0
else
    echo -e "${RED}Some checks failed. Review and remediate before next audit.${NC}"
    exit 1
fi
