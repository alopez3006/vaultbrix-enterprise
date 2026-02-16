# Point-in-Time Recovery (PITR) and Backups

Point-in-Time Recovery (PITR) allows you to restore your database to any moment in time within your retention window. Combined with automated backups, PITR provides protection against data loss, corruption, and mistakes.

## Short Answer

PITR continuously archives database changes (Write-Ahead Logs), enabling restoration to any specific timestamp within your retention period (7-30 days depending on tier). Daily automated backups provide additional restore points. All backups are encrypted and stored in Swiss datacenters.

## Supabase-Compatible Behavior

If you have used Supabase backups, the workflow is similar:
- Daily automated backups
- PITR for continuous recovery
- Manual on-demand backups
- Restore via dashboard or CLI

Vaultbrix maintains compatibility with Supabase backup/restore workflows.

## Vaultbrix-Specific Features

### Swiss Backup Storage

All backups are stored in Swiss object storage (Exoscale SOS, S3-compatible):
- Physical location: Geneva (CH-GVA-2)
- Subject to Swiss Federal Data Protection Act (LPD), not US CLOUD Act
- AES-256 encryption at rest
- Encrypted in transit (TLS 1.3)
- Immutable storage (no modification after creation)

### Integrated Snipara Snapshots

Each backup includes:
- Database schema and data
- Snipara context snapshot (schema awareness, memories)
- RLS policies and security settings
- Extensions and configuration

Restoring a backup restores the entire project state, including AI agent context.

### Compliance-Ready Audit Trails

Backup operations are logged (Business/Enterprise):
- Backup creation timestamps
- Restore operations with user/reason
- Data access during restore
- Retention policy enforcement

## Backup Types

| Type | Frequency | Retention | Use Case |
|------|-----------|-----------|----------|
| **Daily Automated** | Every 24h | Tier-dependent (7-30 days) | Regular restore points |
| **PITR (WAL Archives)** | Continuous | Tier-dependent (7-30 days) | Restore to exact timestamp |
| **On-Demand Manual** | User-triggered | 90 days (configurable) | Pre-migration snapshots |

## Daily Automated Backups

### Backup Schedule

Automated backups run daily during off-peak hours (configurable):

```bash
# View backup schedule
vaultbrix backups schedule

# Output:
# Automated Backup Schedule
# Frequency: Daily at 02:00 UTC
# Retention: 14 days (Pro tier)
# Next backup: 2026-02-10 02:00:00 UTC
# Estimated duration: 8 minutes
```

### Configure Backup Time

```bash
# Set backup time to 03:00 UTC
vaultbrix backups schedule --time "03:00 UTC"

# Set backup time with timezone
vaultbrix backups schedule --time "22:00 PST"
```

### List Automated Backups

```bash
vaultbrix backups list --type automated

# Output:
# Automated Backups
#
# BACKUP ID               CREATED              SIZE     STATUS
# daily_20260209_020000   2026-02-09 02:00:00  2.3 GB   completed
# daily_20260208_020000   2026-02-08 02:00:00  2.1 GB   completed
# daily_20260207_020000   2026-02-07 02:00:00  2.0 GB   completed
# daily_20260206_020000   2026-02-06 02:00:00  1.9 GB   completed
#
# Retention: 14 days (10 backups remaining)
```

## Point-in-Time Recovery (PITR)

### How PITR Works

PITR continuously archives PostgreSQL Write-Ahead Logs (WAL):
1. Every database change is written to WAL
2. WAL files are archived to Swiss object storage every 5 minutes
3. WAL archives are retained for your tier's retention period
4. You can restore to any second within that period

**Example Timeline:**
```
2026-02-09 10:00:00 - Database normal state
2026-02-09 14:32:15 - User accidentally runs DELETE FROM users
2026-02-09 14:35:00 - Mistake discovered
```

With PITR, restore to `2026-02-09 14:32:14` (1 second before deletion).

### Enable PITR

PITR is enabled by default on Pro tier and above:

```bash
vaultbrix backups pitr status

# Output:
# PITR Status: Enabled
# Retention: 14 days (Pro tier)
# Earliest restore point: 2026-01-26 02:00:00 UTC
# Latest restore point: 2026-02-09 18:45:23 UTC (now)
# WAL archives: 2,880 files (10 GB)
```

Enable PITR on Starter tier (optional, additional cost):

```bash
vaultbrix backups pitr enable --retention 7d

# Output:
# Enabling PITR...
# Retention: 7 days
# Additional cost: €15/month
# ✓ PITR enabled
```

### Restore to Specific Timestamp

```bash
# Restore to exact timestamp
vaultbrix backups restore --timestamp "2026-02-09 14:32:14"

# Output:
# ⚠ Warning: This will replace your current database
#
# Current state: 2026-02-09 18:45:23 UTC
# Restore to: 2026-02-09 14:32:14 UTC
# Time difference: 4 hours 13 minutes 9 seconds
#
# Changes that will be lost:
# - All transactions after 2026-02-09 14:32:14
# - Estimated affected rows: 450
#
# Create backup before restore? [Y/n] Y
#
# Creating backup: pre-restore-20260209-184523
# Downloading WAL archives...
# Applying WAL from daily_20260209_020000...
# Replaying transactions to 2026-02-09 14:32:14...
# ✓ Database restored to 2026-02-09 14:32:14
#
# Verification:
# SELECT COUNT(*) FROM users; -- Should show count before deletion
```

### Restore to "N Minutes Ago"

```bash
# Restore to 2 hours ago
vaultbrix backups restore --ago "2h"

# Restore to 30 minutes ago
vaultbrix backups restore --ago "30m"

# Restore to 3 days ago
vaultbrix backups restore --ago "3d"
```

## Manual On-Demand Backups

### Create Manual Backup

```bash
# Create backup with descriptive name
vaultbrix backups create pre-migration-20260209

# Output:
# Creating backup: pre-migration-20260209
# Initiating pg_dump...
# Compressing backup...
# Uploading to Swiss storage...
# ✓ Backup created (2.3 GB)
#
# Backup ID: manual_pre-migration-20260209
# Created: 2026-02-09 18:50:32 UTC
# Size: 2.3 GB (compressed)
# Retention: 90 days
```

### Create Backup with Custom Retention

```bash
# Create backup with 1-year retention (Business/Enterprise)
vaultbrix backups create annual-2026 --retention 365d
```

### List Manual Backups

```bash
vaultbrix backups list --type manual

# Output:
# Manual Backups
#
# BACKUP ID                      CREATED              SIZE     RETENTION
# manual_pre-migration-20260209  2026-02-09 18:50:32  2.3 GB   90 days
# manual_before-schema-change    2026-02-08 10:15:00  2.1 GB   90 days
# manual_pre-data-import         2026-02-05 14:22:18  1.8 GB   90 days
```

## Restoring from Backups

### Restore from Daily Backup

```bash
# List available daily backups
vaultbrix backups list --type automated

# Restore from specific backup
vaultbrix backups restore daily_20260208_020000

# Output:
# ⚠ Warning: This will replace your current database
# Restore from: daily_20260208_020000 (2026-02-08 02:00:00 UTC)
# Backup size: 2.1 GB
# Estimated time: 15 minutes
#
# Create backup before restore? [Y/n] Y
#
# Creating safety backup...
# Downloading backup from Swiss storage...
# Dropping existing database...
# Restoring schema...
# Restoring data...
# ✓ Database restored successfully
#
# Post-restore tasks:
# - Restart application servers
# - Verify data integrity
# - Update Snipara context (automatic)
```

### Restore from Manual Backup

```bash
vaultbrix backups restore manual_pre-migration-20260209
```

### Restore to New Branch (Non-Destructive)

Instead of replacing production, restore to a new branch:

```bash
# Restore backup to new branch for verification
vaultbrix backups restore daily_20260208_020000 \
  --to-branch verification-20260208

# Output:
# Creating new branch: verification-20260208
# Restoring backup to branch...
# ✓ Branch created with restored data
#
# Branch URL: https://verification-20260208-abc123.vaultbrix.com
# Inspect restored data at this URL
# If satisfied, merge to production or delete branch
```

## Backup Retention Policies

### Retention by Tier

| Tier | Daily Backups | PITR | Manual Backups |
|------|---------------|------|----------------|
| **Free** | 7 days | Not available | Not available |
| **Starter** | 7 days | 7 days (optional, +€15/mo) | 30 days |
| **Pro** | 14 days | 14 days (included) | 90 days |
| **Business** | 30 days | 30 days (included) | 1 year |
| **Enterprise** | Custom | Custom | Custom |

### Configure Retention

```bash
# Business/Enterprise: Set custom retention
vaultbrix backups retention --daily 60d --pitr 45d

# Output:
# ⚠ Custom retention increases storage costs
# Daily backups: 30 days → 60 days (+€20/month)
# PITR: 30 days → 45 days (+€30/month)
# Total: +€50/month
#
# Continue? [y/N] y
# ✓ Retention policies updated
```

## Backup Verification

### Test Backup Integrity

```bash
# Verify backup is restorable
vaultbrix backups verify daily_20260209_020000

# Output:
# Verifying backup: daily_20260209_020000
# Downloading backup...
# Checking compression integrity...
# Parsing SQL dump...
# Validating schema...
# ✓ Backup is valid and restorable
# Estimated restore time: 12 minutes
```

### Automated Integrity Checks

Enable automated backup verification (Business/Enterprise):

```bash
vaultbrix backups verify --schedule weekly

# Output:
# Automated Verification Schedule
# Frequency: Weekly (Sundays at 04:00 UTC)
# Action on failure: Alert via email + Slack
# ✓ Automated verification enabled
```

## Backup Export (Download)

### Download Backup File

```bash
# Download backup to local disk
vaultbrix backups download daily_20260209_020000 \
  --output ./backups/

# Output:
# Downloading: daily_20260209_020000
# Size: 2.3 GB (compressed)
# Downloading from Swiss storage...
# Progress: [████████████████████████████] 100%
# ✓ Downloaded to: ./backups/daily_20260209_020000.sql.gz
```

### Extract and Inspect

```bash
# Decompress backup
gunzip ./backups/daily_20260209_020000.sql.gz

# Inspect schema (without restoring)
head -n 100 ./backups/daily_20260209_020000.sql

# Grep for specific table
grep "CREATE TABLE users" ./backups/daily_20260209_020000.sql
```

### Restore from Downloaded Backup

```bash
# Restore from local file (alternative to cloud restore)
psql -h localhost -U postgres -d my_db -f ./backups/daily_20260209_020000.sql
```

## Backup Import (Upload)

### Upload External Backup

```bash
# Upload backup from another provider (e.g., Supabase export)
vaultbrix backups upload ./supabase-export.sql.gz \
  --name imported-from-supabase

# Output:
# Validating backup file...
# ✓ Valid PostgreSQL dump
# Compressing (if not compressed)...
# Uploading to Swiss storage...
# Progress: [████████████████████████████] 100%
# ✓ Backup uploaded: imported-from-supabase
```

### Restore from Uploaded Backup

```bash
vaultbrix backups restore imported-from-supabase
```

## Advanced: Selective Backups

### Backup Specific Tables Only

```bash
# Backup only specific tables
vaultbrix backups create users-and-orders \
  --tables users,orders

# Output:
# Creating selective backup: users-and-orders
# Tables: users, orders
# ✓ Backup created (450 MB)
```

### Backup Schema Only (No Data)

```bash
# Backup schema definitions only
vaultbrix backups create schema-only-20260209 \
  --schema-only

# Output:
# Creating schema-only backup...
# ✓ Backup created (12 MB)
# Includes: tables, indexes, RLS policies, functions, triggers
# Excludes: data
```

### Backup Specific Schema (Multi-Tenant)

```bash
# Backup single tenant schema
vaultbrix backups create tenant-abc123 \
  --schema tenant_abc123

# Output:
# Creating tenant backup: tenant-abc123
# Schema: tenant_abc123
# ✓ Backup created (320 MB)
```

## Disaster Recovery Plan

### Scenario 1: Accidental Data Deletion

**User accidentally deletes all users:**

```bash
# 1. Immediately create a backup of current state (even if broken)
vaultbrix backups create emergency-before-restore

# 2. Identify when the deletion occurred
vaultbrix db logs --filter "DELETE FROM users" --last 1h

# Output:
# 2026-02-09 14:32:15 UTC - DELETE FROM users WHERE 1=1

# 3. Restore to 1 second before deletion
vaultbrix backups restore --timestamp "2026-02-09 14:32:14"

# 4. Verify data restored
vaultbrix db shell
> SELECT COUNT(*) FROM users; -- Should show original count
```

### Scenario 2: Database Corruption

**Database fails to start due to corruption:**

```bash
# 1. Check backup status (use separate device if database is offline)
vaultbrix backups list

# 2. Restore from most recent daily backup
vaultbrix backups restore daily_20260209_020000

# 3. Apply PITR to recover transactions since daily backup
vaultbrix backups restore --timestamp "2026-02-09 18:00:00"

# 4. Verify database health
vaultbrix db health
```

### Scenario 3: Failed Migration

**Migration corrupted data:**

```bash
# 1. Restore from pre-migration backup
vaultbrix backups restore pre-migration-20260209

# 2. Fix migration
# Edit supabase/migrations/20260209143215_broken_migration.sql

# 3. Test migration in branch
vaultbrix branches create test-fixed-migration
vaultbrix branches use test-fixed-migration
vaultbrix db push

# 4. If successful, apply to production
vaultbrix branches use production
vaultbrix db push
```

### Scenario 4: Ransomware Attack (Business/Enterprise)

**Ransomware encrypted database:**

```bash
# 1. Isolate compromised infrastructure
# Disconnect from network, revoke all API keys

# 2. Create new Vaultbrix project
vaultbrix projects create secure-recovery

# 3. Restore from immutable backup (stored in Swiss object storage)
vaultbrix backups restore daily_20260208_020000 \
  --to-project secure-recovery

# 4. Rotate all credentials
vaultbrix projects rotate-keys --project secure-recovery --all

# 5. Redirect application to new project
# Update VAULTBRIX_URL in environment variables
```

## Backup Monitoring

### Backup Health Dashboard

```bash
vaultbrix backups health

# Output:
# Backup Health Status
#
# Daily Backups:
# ✓ Last backup: 2026-02-09 02:00:00 UTC (successful)
# ✓ Success rate (30 days): 100% (30/30)
# ✓ Average duration: 8 minutes
#
# PITR:
# ✓ Status: Active
# ✓ WAL archiving: Current (last archive 2 minutes ago)
# ✓ Retention: 14 days (2,880 WAL files, 10 GB)
#
# Storage:
# Total backup storage: 32 GB
# Storage quota: 50 GB (Pro tier)
# Available: 18 GB
```

### Backup Alerts

Configure alerts for backup failures (Business/Enterprise):

```bash
vaultbrix backups alerts configure \
  --on-failure email,slack \
  --email admin@example.com \
  --slack-webhook https://hooks.slack.com/...

# Output:
# Backup Alerts Configured
# ✓ Email: admin@example.com
# ✓ Slack: #database-alerts
# Triggers:
#   - Daily backup failure
#   - PITR WAL archive failure
#   - Backup verification failure
```

## Backup Costs

### Storage Costs

Backup storage is billed separately from database storage:

| Tier | Included Backup Storage | Additional Cost |
|------|-------------------------|-----------------|
| Free | 5 GB | Not available |
| Starter | 10 GB | €0.10/GB/month |
| Pro | 50 GB | €0.08/GB/month |
| Business | 200 GB | €0.05/GB/month |
| Enterprise | Custom | Custom |

**Example (Pro tier):**
- Database: 12 GB
- Daily backups (14 days): 28 GB
- PITR WAL archives: 10 GB
- Manual backups: 5 GB
- **Total: 43 GB (within 50 GB included)**

**Example (Pro tier with overage):**
- Database: 12 GB
- Daily backups (14 days): 35 GB
- PITR WAL archives: 15 GB
- Manual backups: 10 GB
- **Total: 60 GB**
- **Overage: 10 GB × €0.08 = €0.80/month**

### Optimize Backup Costs

```bash
# Delete old manual backups
vaultbrix backups delete manual_old-backup-20250101

# Compress backups (automatic, but check compression ratio)
vaultbrix backups stats

# Output:
# Backup Statistics
# Raw database size: 12 GB
# Compressed backup size: 2.3 GB
# Compression ratio: 80.8%

# Reduce PITR retention (Business/Enterprise)
vaultbrix backups retention --pitr 7d
```

## Swiss Compliance Notes

### Data Residency

All backups stored in Switzerland:
- Physical location: Exoscale SOS (Geneva)
- No cross-border transfer (even within Exoscale network)
- Swiss LPD applies, not US CLOUD Act

### Encryption

Backups encrypted at rest and in transit:
- Encryption: AES-256-GCM
- Key management: AWS KMS equivalent (Exoscale Key Management)
- BYOK available (Enterprise tier)

### Audit Trail

Backup operations logged (Business/Enterprise):

```sql
-- Query backup audit trail
SELECT
  timestamp,
  operation, -- 'create', 'restore', 'delete'
  backup_id,
  user_email,
  reason,
  status
FROM _vaultbrix.backup_audit_log
WHERE timestamp > NOW() - INTERVAL '30 days'
ORDER BY timestamp DESC;
```

Example entry:
```json
{
  "timestamp": "2026-02-09T18:50:32Z",
  "operation": "restore",
  "backup_id": "daily_20260208_020000",
  "user_email": "admin@example.com",
  "reason": "Rollback failed migration",
  "status": "completed"
}
```

### Right to Deletion (GDPR Article 17)

When users request data deletion, backups are handled:
- **Active backups**: User data removed within 30 days
- **Archived backups**: Marked for deletion at retention expiration
- **PITR**: User data purged from WAL archives

**Note:** Backups retain data for their retention period (7-30 days) to ensure recoverability. Inform users of this retention when processing deletion requests.

## Best Practices

### 1. Always Create Pre-Migration Backups

```bash
# Before any schema change
vaultbrix backups create pre-migration-$(date +%Y%m%d-%H%M%S)
vaultbrix db push
```

### 2. Test Restores Regularly

```bash
# Monthly restore test to branch
vaultbrix backups restore daily_20260209_020000 \
  --to-branch restore-test-$(date +%Y%m%d)

# Verify data integrity in branch
vaultbrix branches use restore-test-20260209
vaultbrix db shell
> SELECT COUNT(*) FROM users;

# Delete test branch
vaultbrix branches delete restore-test-20260209
```

### 3. Document Restore Procedures

Create runbook for team:
```markdown
# Database Restore Runbook

## Emergency Contact
- On-call: +41 XX XXX XX XX
- Backup admin: admin@example.com

## Restore Steps
1. Create emergency backup: `vaultbrix backups create emergency-$(date +%Y%m%d-%H%M%S)`
2. Identify restore timestamp: Check logs, user reports
3. Restore to branch first: `vaultbrix backups restore --timestamp "YYYY-MM-DD HH:MM:SS" --to-branch verification`
4. Verify data in branch: Connect app to branch URL
5. If verified, restore to production: `vaultbrix backups restore --timestamp "YYYY-MM-DD HH:MM:SS"`
6. Notify team: Post in #incidents channel
```

### 4. Monitor Backup Health

Set up alerts for:
- Backup failures
- PITR WAL archive gaps
- Storage quota approaching limit

### 5. Use Lifecycle Policies (Business/Enterprise)

```yaml
# backup-lifecycle.yml
policies:
  - name: "Keep monthly backups for 1 year"
    match:
      type: daily
      day_of_month: 1
    retention: 365d

  - name: "Delete pre-migration backups after 30 days"
    match:
      name_pattern: "pre-migration-*"
    retention: 30d

  - name: "Archive old backups to glacier storage"
    match:
      type: daily
      age_days: 90
    action: archive
```

## Summary

Vaultbrix backups provide comprehensive data protection:
- **Daily automated backups** for regular restore points (7-30 days retention)
- **PITR** for second-precision recovery (continuous WAL archiving)
- **Manual backups** for critical snapshots (pre-migration, pre-deployment)
- **Swiss storage** with encryption and immutability
- **Integrated Snipara snapshots** for full project state recovery
- **Compliance-ready** audit trails and retention policies

Backups are your safety net. Create them before risky changes, test restores regularly, and monitor backup health. In a disaster, backups are the difference between minor inconvenience and catastrophic data loss.
