# Vaultbrix Infomaniak Swiss Backup

Automated backup solution using Infomaniak's Swiss Backup service with rclone.

## Overview

| Component | Description |
|-----------|-------------|
| **Provider** | Infomaniak Swiss Backup |
| **Protocol** | OpenStack Swift (Keystone v3) |
| **Location** | Switzerland (Emplacement 03) |
| **Storage** | 1 TB available |
| **Encryption** | In-transit (HTTPS) + at-rest (Infomaniak) |

## Files

| File | Purpose |
|------|---------|
| `rclone.conf.template` | Template config (safe to commit) |
| `rclone.conf.vps` | Actual config with credentials (**DO NOT COMMIT**) |
| `backup-to-swiss.sh` | Main backup script |
| `setup-swiss-backup.sh` | VPS setup script |

## Quick Setup

### 1. Deploy to VPS

```bash
# From your local machine
scp -i ~/.ssh/id_rsa_infomaniak scripts/infomaniak-backup/*.sh ubuntu@84.234.19.42:/tmp/

# SSH to VPS and run setup
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42
sudo bash /tmp/setup-swiss-backup.sh
```

### 2. Verify Installation

```bash
# On VPS - Test connection
rclone lsd infomaniak-backup:

# Run manual backup
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh

# List remote backups
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh --list
```

## Backup Schedule

| Time | Backup Type | Description |
|------|-------------|-------------|
| 03:00 | Full | Database + volumes + config |
| 09:00 | Database | PostgreSQL dump only |
| 15:00 | Database | PostgreSQL dump only |
| 21:00 | Database | PostgreSQL dump only |

All times are server time (Europe/Zurich).

## What Gets Backed Up

### Database Backups
- Full PostgreSQL dump using `pg_dumpall`
- Compressed with gzip
- SHA256 checksum verification
- Stored at: `vaultbrix-backups/database/YYYYMMDD_HHMMSS/`

### Volume Backups
- All Docker volumes matching `vaultbrix*` or `supabase*`
- Tarball archives with gzip compression
- Stored at: `vaultbrix-backups/volumes/YYYYMMDD_HHMMSS/`

### Configuration Backups
- `docker-compose.yml` files
- `Caddyfile` configurations
- Environment file manifest (not contents)
- Stored at: `vaultbrix-backups/config/YYYYMMDD_HHMMSS/`

## Commands

```bash
# Full backup
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh

# Database only
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh --db-only

# Config only
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh --config-only

# List remote backups
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh --list

# Restore (download to local)
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh --restore 20260211_143000
```

## Restore Procedure

### 1. Download Backup
```bash
/opt/vaultbrix/scripts/infomaniak-backup/backup-to-swiss.sh --restore 20260211_143000
```

### 2. Restore Database
```bash
# Find your backup
ls /tmp/vaultbrix-backup/restore_*/database/

# Restore to database container
gunzip -c /tmp/vaultbrix-backup/restore_20260211_143000/database/db_20260211_143000.sql.gz \
  | docker exec -i supabase-db psql -U postgres
```

### 3. Verify Restore
```bash
docker exec supabase-db psql -U postgres -c "SELECT count(*) FROM _vaultbrix.tenants;"
```

## Retention Policy

| Backup Type | Retention |
|-------------|-----------|
| All backups | 30 days |

Older backups are automatically deleted by the daily cleanup job.

## Monitoring

### Check Backup Logs
```bash
# Recent activity
tail -f /var/log/vaultbrix/swiss-backup-cron.log

# Today's detailed log
cat /var/log/vaultbrix/swiss-backup-$(date +%Y%m%d).log
```

### Check Storage Usage
```bash
rclone size infomaniak-backup:vaultbrix-backups
```

### Alert on Failure
Add to your monitoring system:
```bash
# Check if backup ran in last 24 hours
rclone lsd infomaniak-backup:vaultbrix-backups/database/ | tail -1 | grep "$(date +%Y%m%d)"
```

## Troubleshooting

### Connection Failed
```bash
# Test authentication
rclone config show infomaniak-backup
rclone lsd infomaniak-backup: --timeout 60s -vv
```

### Backup Too Large
```bash
# Check what's taking space
du -sh /opt/vaultbrix/*
docker system df
```

### Credentials Expired
1. Log in to [Infomaniak Manager](https://manager.infomaniak.com)
2. Navigate to Swiss Backup
3. Generate a new password
4. Update `/home/ubuntu/.config/rclone/rclone.conf`

## Security

- Credentials stored in `~/.config/rclone/rclone.conf` with `chmod 600`
- rclone.conf.vps is excluded from git via `.gitignore`
- Data encrypted in transit (HTTPS/TLS)
- Data encrypted at rest by Infomaniak
- Swiss data residency (GDPR compliant)

## Infomaniak Account Details

| Field | Value |
|-------|-------|
| Username | SBI-MP355027 |
| Auth URL | https://swiss-backup03.infomaniak.com/identity/v3 |
| Tenant | sb_project_SBI-MP355027 |
| Domain | default |
| Location | 03 (Switzerland) |

## SOC 2 Compliance

This backup solution supports SOC 2 requirements:

- **CC7.5**: Recovery testing via `--restore` command
- **CC6.7**: Encrypted transmission (TLS 1.3)
- **CC6.1**: Data residency in Switzerland

Run quarterly restore tests:
```bash
./scripts/infomaniak-backup/backup-to-swiss.sh --restore $(rclone lsd infomaniak-backup:vaultbrix-backups/database/ | tail -1 | awk '{print $NF}')
```
