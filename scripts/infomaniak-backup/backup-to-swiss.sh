#!/bin/bash
# =============================================================================
# Vaultbrix Swiss Backup Script
# =============================================================================
# Syncs Vaultbrix data to Infomaniak Swiss Backup using rclone
#
# Usage:
#   ./backup-to-swiss.sh                    # Full backup
#   ./backup-to-swiss.sh --db-only          # Database backup only
#   ./backup-to-swiss.sh --config-only      # Config backup only
#   ./backup-to-swiss.sh --list             # List remote backups
#   ./backup-to-swiss.sh --restore <date>   # Restore from specific date
#
# SOC 2 Reference: CC7.5 (Recovery), CC6.7 (Transmission Protection)
# =============================================================================

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="/var/log/vaultbrix"
LOG_FILE="${LOG_DIR}/swiss-backup-$(date +%Y%m%d).log"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Vaultbrix paths
VAULTBRIX_DIR="${VAULTBRIX_DIR:-/opt/vaultbrix}"
BACKUP_TEMP_DIR="${BACKUP_TEMP_DIR:-/tmp/vaultbrix-backup}"

# Remote destination (Infomaniak Swiss Backup)
REMOTE_NAME="${REMOTE_NAME:-infomaniak-backup}"
REMOTE_CONTAINER="${REMOTE_CONTAINER:-vaultbrix-backups}"

# Retention (days)
RETENTION_DAYS="${RETENTION_DAYS:-30}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Ensure log directory exists
mkdir -p "$LOG_DIR"
mkdir -p "$BACKUP_TEMP_DIR"

# Logging
log() {
    local level=$1
    shift
    local message="[$(date '+%Y-%m-%d %H:%M:%S')] [$level] $*"
    echo -e "$message" | tee -a "$LOG_FILE"
}

info() { log "INFO" "$*"; }
warn() { log "${YELLOW}WARN${NC}" "$*"; }
error() { log "${RED}ERROR${NC}" "$*"; exit 1; }
success() { log "${GREEN}OK${NC}" "$*"; }

# Check prerequisites
check_prerequisites() {
    info "Checking prerequisites..."

    # Check rclone
    if ! command -v rclone &> /dev/null; then
        error "rclone is not installed. Run: curl https://rclone.org/install.sh | sudo bash"
    fi
    success "rclone found: $(rclone version | head -1)"

    # Check rclone config
    if ! rclone listremotes | grep -q "^${REMOTE_NAME}:$"; then
        error "Remote '${REMOTE_NAME}' not configured in rclone. Check ~/.config/rclone/rclone.conf"
    fi
    success "Remote '${REMOTE_NAME}' configured"

    # Test connection
    info "Testing connection to Swiss Backup..."
    if rclone lsd "${REMOTE_NAME}:" --timeout 30s &>/dev/null; then
        success "Connection to Swiss Backup successful"
    else
        error "Cannot connect to Swiss Backup. Check credentials."
    fi
}

# Create container if it doesn't exist
ensure_container() {
    info "Ensuring container '${REMOTE_CONTAINER}' exists..."
    if ! rclone lsd "${REMOTE_NAME}:" | grep -q "${REMOTE_CONTAINER}"; then
        info "Creating container '${REMOTE_CONTAINER}'..."
        rclone mkdir "${REMOTE_NAME}:${REMOTE_CONTAINER}"
    fi
    success "Container ready"
}

# Backup PostgreSQL database
backup_database() {
    info "=== DATABASE BACKUP ==="

    local db_backup_file="${BACKUP_TEMP_DIR}/db_${TIMESTAMP}.sql.gz"
    local db_checksum_file="${BACKUP_TEMP_DIR}/db_${TIMESTAMP}.sha256"

    # Get database container name
    local db_container=$(docker ps --format '{{.Names}}' | grep -E 'supabase-db|vaultbrix-db' | head -1)

    if [[ -z "$db_container" ]]; then
        warn "No database container found (supabase-db or vaultbrix-db). Skipping database backup."
        return 0
    fi

    info "Backing up database from container: $db_container"

    # Create PostgreSQL dump
    if docker exec "$db_container" pg_dumpall -U postgres | gzip > "$db_backup_file"; then
        success "Database dump created: $(du -h "$db_backup_file" | cut -f1)"
    else
        error "Database dump failed"
    fi

    # Create checksum
    shasum -a 256 "$db_backup_file" > "$db_checksum_file"
    info "Checksum: $(cat "$db_checksum_file")"

    # Upload to Swiss Backup
    info "Uploading database backup to Swiss Backup..."
    local remote_path="${REMOTE_NAME}:${REMOTE_CONTAINER}/database/${TIMESTAMP}/"

    rclone copy "$db_backup_file" "$remote_path" --progress --checksum
    rclone copy "$db_checksum_file" "$remote_path" --checksum

    success "Database backup uploaded to: $remote_path"

    # Cleanup local temp
    rm -f "$db_backup_file" "$db_checksum_file"
}

# Backup Docker volumes
backup_volumes() {
    info "=== DOCKER VOLUMES BACKUP ==="

    local volumes_backup="${BACKUP_TEMP_DIR}/volumes_${TIMESTAMP}"
    mkdir -p "$volumes_backup"

    # List Vaultbrix-related volumes
    local volumes=$(docker volume ls --format '{{.Name}}' | grep -E 'vaultbrix|supabase' || true)

    if [[ -z "$volumes" ]]; then
        warn "No Vaultbrix/Supabase volumes found. Skipping volume backup."
        return 0
    fi

    for vol in $volumes; do
        info "Backing up volume: $vol"
        local vol_backup="${volumes_backup}/${vol}.tar.gz"

        # Create tarball of volume data
        docker run --rm \
            -v "${vol}:/source:ro" \
            -v "${volumes_backup}:/backup" \
            alpine tar -czf "/backup/${vol}.tar.gz" -C /source .

        info "  -> $(du -h "$vol_backup" | cut -f1)"
    done

    # Upload to Swiss Backup
    info "Uploading volume backups to Swiss Backup..."
    local remote_path="${REMOTE_NAME}:${REMOTE_CONTAINER}/volumes/${TIMESTAMP}/"

    rclone copy "$volumes_backup" "$remote_path" --progress --checksum

    success "Volume backups uploaded to: $remote_path"

    # Cleanup
    rm -rf "$volumes_backup"
}

# Backup configuration files
backup_configs() {
    info "=== CONFIGURATION BACKUP ==="

    local config_backup="${BACKUP_TEMP_DIR}/config_${TIMESTAMP}"
    mkdir -p "$config_backup"

    # Backup key configuration files (excluding secrets in .env)
    local config_files=(
        "${VAULTBRIX_DIR}/docker-compose.yml"
        "${VAULTBRIX_DIR}/docker-compose.dev.yml"
        "${VAULTBRIX_DIR}/frontend/docker-compose.yml"
        "${VAULTBRIX_DIR}/Caddyfile"
        "${VAULTBRIX_DIR}/caddy/Caddyfile"
    )

    for config in "${config_files[@]}"; do
        if [[ -f "$config" ]]; then
            local relative_path="${config#${VAULTBRIX_DIR}/}"
            local dest_dir="${config_backup}/$(dirname "$relative_path")"
            mkdir -p "$dest_dir"
            cp "$config" "$dest_dir/"
            info "  -> Backed up: $relative_path"
        fi
    done

    # Backup .env files (encrypted or redacted)
    # Create a manifest of .env files (not the contents)
    find "${VAULTBRIX_DIR}" -name ".env*" -type f 2>/dev/null | while read -r env_file; do
        echo "$(basename "$env_file"): $(stat -c %s "$env_file" 2>/dev/null || stat -f %z "$env_file") bytes, modified: $(stat -c %y "$env_file" 2>/dev/null || stat -f %Sm "$env_file")"
    done > "${config_backup}/env_files_manifest.txt"

    # Create tarball
    local config_tarball="${BACKUP_TEMP_DIR}/config_${TIMESTAMP}.tar.gz"
    tar -czf "$config_tarball" -C "$config_backup" .

    # Upload
    info "Uploading configuration backup..."
    local remote_path="${REMOTE_NAME}:${REMOTE_CONTAINER}/config/${TIMESTAMP}/"
    rclone copy "$config_tarball" "$remote_path" --progress

    success "Configuration backup uploaded"

    # Cleanup
    rm -rf "$config_backup" "$config_tarball"
}

# Cleanup old backups
cleanup_old_backups() {
    info "=== CLEANUP OLD BACKUPS (older than ${RETENTION_DAYS} days) ==="

    # Use rclone delete with min-age filter
    local cutoff_date=$(date -d "-${RETENTION_DAYS} days" +%Y%m%d 2>/dev/null || date -v-${RETENTION_DAYS}d +%Y%m%d)

    info "Removing backups older than: $cutoff_date"

    # List and delete old backups
    for backup_type in database volumes config; do
        info "Checking ${backup_type} backups..."
        rclone lsd "${REMOTE_NAME}:${REMOTE_CONTAINER}/${backup_type}/" 2>/dev/null | while read -r line; do
            local dir_date=$(echo "$line" | awk '{print $NF}' | cut -d'_' -f1)
            if [[ "$dir_date" < "$cutoff_date" ]]; then
                local dir_name=$(echo "$line" | awk '{print $NF}')
                info "  Deleting old backup: ${backup_type}/${dir_name}"
                rclone purge "${REMOTE_NAME}:${REMOTE_CONTAINER}/${backup_type}/${dir_name}" 2>/dev/null || true
            fi
        done
    done

    success "Cleanup completed"
}

# List remote backups
list_backups() {
    info "=== REMOTE BACKUPS ON SWISS BACKUP ==="
    echo ""

    echo -e "${BLUE}Database Backups:${NC}"
    rclone lsl "${REMOTE_NAME}:${REMOTE_CONTAINER}/database/" 2>/dev/null | tail -20 || echo "  (none)"
    echo ""

    echo -e "${BLUE}Volume Backups:${NC}"
    rclone lsl "${REMOTE_NAME}:${REMOTE_CONTAINER}/volumes/" 2>/dev/null | tail -20 || echo "  (none)"
    echo ""

    echo -e "${BLUE}Config Backups:${NC}"
    rclone lsl "${REMOTE_NAME}:${REMOTE_CONTAINER}/config/" 2>/dev/null | tail -20 || echo "  (none)"
    echo ""

    # Show storage usage
    echo -e "${BLUE}Storage Usage:${NC}"
    rclone size "${REMOTE_NAME}:${REMOTE_CONTAINER}" 2>/dev/null || echo "  Unable to calculate"
}

# Restore from backup
restore_backup() {
    local restore_date=$1

    if [[ -z "$restore_date" ]]; then
        error "Usage: $0 --restore <date> (e.g., 20260211_143000)"
    fi

    warn "=== RESTORE FROM BACKUP: $restore_date ==="
    warn "This will download backup files. It will NOT automatically restore the database."

    local restore_dir="${BACKUP_TEMP_DIR}/restore_${restore_date}"
    mkdir -p "$restore_dir"

    # Download database backup
    info "Downloading database backup..."
    rclone copy "${REMOTE_NAME}:${REMOTE_CONTAINER}/database/${restore_date}/" "$restore_dir/database/" --progress || warn "No database backup found for $restore_date"

    # Download config backup
    info "Downloading config backup..."
    rclone copy "${REMOTE_NAME}:${REMOTE_CONTAINER}/config/${restore_date}/" "$restore_dir/config/" --progress || warn "No config backup found for $restore_date"

    success "Backup downloaded to: $restore_dir"
    info ""
    info "To restore the database, run:"
    info "  gunzip -c ${restore_dir}/database/db_${restore_date}.sql.gz | docker exec -i <db-container> psql -U postgres"
}

# Full backup
full_backup() {
    info "========================================"
    info "VAULTBRIX SWISS BACKUP - FULL BACKUP"
    info "Timestamp: $TIMESTAMP"
    info "========================================"
    echo ""

    check_prerequisites
    ensure_container

    backup_database
    backup_volumes
    backup_configs
    cleanup_old_backups

    echo ""
    info "========================================"
    success "FULL BACKUP COMPLETED SUCCESSFULLY"
    info "Log file: $LOG_FILE"
    info "========================================"
}

# Main
case "${1:-}" in
    --db-only)
        check_prerequisites
        ensure_container
        backup_database
        ;;
    --config-only)
        check_prerequisites
        ensure_container
        backup_configs
        ;;
    --list)
        check_prerequisites
        list_backups
        ;;
    --restore)
        check_prerequisites
        restore_backup "${2:-}"
        ;;
    --help|-h)
        echo "Vaultbrix Swiss Backup Script"
        echo ""
        echo "Usage: $0 [OPTIONS]"
        echo ""
        echo "Options:"
        echo "  (no option)     Full backup (database, volumes, config)"
        echo "  --db-only       Backup database only"
        echo "  --config-only   Backup configuration files only"
        echo "  --list          List remote backups"
        echo "  --restore DATE  Download backup from specific date"
        echo "  --help          Show this help"
        echo ""
        echo "Environment variables:"
        echo "  VAULTBRIX_DIR     Vaultbrix installation path (default: /opt/vaultbrix)"
        echo "  REMOTE_NAME       rclone remote name (default: infomaniak-backup)"
        echo "  REMOTE_CONTAINER  Swift container name (default: vaultbrix-backups)"
        echo "  RETENTION_DAYS    Days to keep backups (default: 30)"
        ;;
    *)
        full_backup
        ;;
esac
