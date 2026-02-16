#!/bin/bash
# =============================================================================
# Vaultbrix Swiss Backup - VPS Setup Script
# =============================================================================
# Sets up rclone and Infomaniak Swiss Backup on the production VPS.
#
# Run this script on the VPS:
#   curl -sSL https://raw.githubusercontent.com/alopez3006/vaultbrix/main/scripts/infomaniak-backup/setup-swiss-backup.sh | sudo bash
#
# Or manually:
#   scp -i ~/.ssh/id_rsa_infomaniak scripts/infomaniak-backup/* ubuntu@84.234.19.42:/tmp/
#   ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42 "sudo bash /tmp/setup-swiss-backup.sh"
# =============================================================================

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}==========================================${NC}"
echo -e "${BLUE} Vaultbrix Swiss Backup Setup${NC}"
echo -e "${BLUE}==========================================${NC}"
echo ""

# Check if running as root or with sudo
if [[ $EUID -ne 0 ]]; then
    echo -e "${RED}Error: This script must be run as root or with sudo${NC}"
    exit 1
fi

# Get the actual user (not root)
ACTUAL_USER="${SUDO_USER:-ubuntu}"
ACTUAL_HOME=$(eval echo ~${ACTUAL_USER})

echo -e "${YELLOW}Installing for user: ${ACTUAL_USER}${NC}"
echo -e "${YELLOW}Home directory: ${ACTUAL_HOME}${NC}"
echo ""

# Step 1: Install rclone
echo -e "${GREEN}[1/5] Installing rclone...${NC}"
if command -v rclone &> /dev/null; then
    echo "  rclone already installed: $(rclone version | head -1)"
else
    curl https://rclone.org/install.sh | sudo bash
    echo "  rclone installed: $(rclone version | head -1)"
fi

# Step 2: Create rclone config directory
echo -e "${GREEN}[2/5] Creating rclone configuration...${NC}"
RCLONE_CONFIG_DIR="${ACTUAL_HOME}/.config/rclone"
mkdir -p "$RCLONE_CONFIG_DIR"

# Create rclone config (using the credentials from Infomaniak)
cat > "${RCLONE_CONFIG_DIR}/rclone.conf" << 'EOF'
[infomaniak-backup]
type = swift
env_auth = false
user = SBI-MP355027
key = OWVu+PvIymv25iRF38udOWVu+PvIymv25iRF38ud
auth = https://swiss-backup03.infomaniak.com/identity/v3
tenant = sb_project_SBI-MP355027
domain = default
auth_version = 3
endpoint_type = public
EOF

chown -R "${ACTUAL_USER}:${ACTUAL_USER}" "${RCLONE_CONFIG_DIR}"
chmod 600 "${RCLONE_CONFIG_DIR}/rclone.conf"
echo "  Configuration created at: ${RCLONE_CONFIG_DIR}/rclone.conf"

# Step 3: Test connection
echo -e "${GREEN}[3/5] Testing connection to Infomaniak Swiss Backup...${NC}"
if sudo -u "$ACTUAL_USER" rclone lsd infomaniak-backup: --timeout 30s &>/dev/null; then
    echo -e "  ${GREEN}Connection successful!${NC}"
else
    echo -e "  ${RED}Connection failed. Please check credentials.${NC}"
    exit 1
fi

# Step 4: Create backup script directory and install scripts
echo -e "${GREEN}[4/5] Installing backup scripts...${NC}"
BACKUP_SCRIPTS_DIR="/opt/vaultbrix/scripts/infomaniak-backup"
mkdir -p "$BACKUP_SCRIPTS_DIR"

# Copy backup script (if running from the repo)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "${SCRIPT_DIR}/backup-to-swiss.sh" ]]; then
    cp "${SCRIPT_DIR}/backup-to-swiss.sh" "${BACKUP_SCRIPTS_DIR}/"
    chmod +x "${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh"
    echo "  Backup script installed from local source"
else
    # Download from GitHub
    curl -sSL "https://raw.githubusercontent.com/alopez3006/vaultbrix/main/scripts/infomaniak-backup/backup-to-swiss.sh" \
        -o "${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh"
    chmod +x "${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh"
    echo "  Backup script downloaded from GitHub"
fi

# Create log directory
mkdir -p /var/log/vaultbrix
chown -R "${ACTUAL_USER}:${ACTUAL_USER}" /var/log/vaultbrix

# Step 5: Setup cron job
echo -e "${GREEN}[5/5] Setting up automated backup cron job...${NC}"

# Create cron file
CRON_FILE="/etc/cron.d/vaultbrix-swiss-backup"
cat > "$CRON_FILE" << EOF
# Vaultbrix Swiss Backup - Automated backup to Infomaniak
# Runs daily at 3:00 AM Geneva time (UTC+1/+2)
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin

# Full backup daily at 3:00 AM
0 3 * * * ${ACTUAL_USER} ${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh >> /var/log/vaultbrix/swiss-backup-cron.log 2>&1

# Database-only backup every 6 hours (at 9:00, 15:00, 21:00)
0 9,15,21 * * * ${ACTUAL_USER} ${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh --db-only >> /var/log/vaultbrix/swiss-backup-cron.log 2>&1
EOF

chmod 644 "$CRON_FILE"
echo "  Cron job created: ${CRON_FILE}"
echo "    - Full backup: Daily at 3:00 AM"
echo "    - DB backup: Every 6 hours (9:00, 15:00, 21:00)"

# Create logrotate config
LOGROTATE_FILE="/etc/logrotate.d/vaultbrix-backup"
cat > "$LOGROTATE_FILE" << EOF
/var/log/vaultbrix/*.log {
    weekly
    rotate 12
    compress
    delaycompress
    missingok
    notifempty
    create 0640 ${ACTUAL_USER} ${ACTUAL_USER}
}
EOF

echo "  Log rotation configured"

# Summary
echo ""
echo -e "${BLUE}==========================================${NC}"
echo -e "${GREEN} Setup Complete!${NC}"
echo -e "${BLUE}==========================================${NC}"
echo ""
echo -e "Configuration:"
echo -e "  - rclone config: ${RCLONE_CONFIG_DIR}/rclone.conf"
echo -e "  - Backup script: ${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh"
echo -e "  - Cron job: ${CRON_FILE}"
echo -e "  - Logs: /var/log/vaultbrix/"
echo ""
echo -e "Commands:"
echo -e "  ${YELLOW}# Run manual backup${NC}"
echo -e "  sudo -u ${ACTUAL_USER} ${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh"
echo ""
echo -e "  ${YELLOW}# List remote backups${NC}"
echo -e "  sudo -u ${ACTUAL_USER} ${BACKUP_SCRIPTS_DIR}/backup-to-swiss.sh --list"
echo ""
echo -e "  ${YELLOW}# Check backup logs${NC}"
echo -e "  tail -f /var/log/vaultbrix/swiss-backup-cron.log"
echo ""
echo -e "  ${YELLOW}# Test rclone connection${NC}"
echo -e "  sudo -u ${ACTUAL_USER} rclone lsd infomaniak-backup:"
echo ""
echo -e "${GREEN}Swiss Backup is now configured and will run automatically!${NC}"
