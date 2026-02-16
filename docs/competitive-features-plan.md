# Vaultbrix Competitive Features Implementation Plan

**Version:** 1.0
**Date:** 2026-02-08
**Status:** Draft - Pending Approval

---

## Executive Summary

This plan implements 8 critical features to achieve competitive parity with Neon and Supabase while leveraging Vaultbrix's unique Snipara Context Engine advantage.

**Features:**
1. Database Branching (copy-on-write)
2. Preview Environment Integrations (GitHub Actions, Vercel, Cloudflare)
3. Scale-to-Zero (compute cost optimization)
4. Schema Diff on PRs (automated review)
5. Point-in-Time Recovery (PITR)
6. Declarative Schema Management
7. Backup/Restore with Tiered Retention
8. Migration Automation (from Neon, Supabase, PlanetScale, etc.)

**Estimated Complexity:** High
**Dependencies:** PostgreSQL 17, pg_cron, Snipara Context Engine

---

## Feature 1: Database Branching

### Overview
Enable instant copy-on-write database branches for development, testing, and preview environments.

### Technical Approach

**Option A: Schema-Based Branching (Recommended for POC)**
- Create new schema as branch: `tenant_{slug}_branch_{name}`
- Copy tables structure + data using `CREATE TABLE ... AS SELECT`
- Lightweight, works with existing architecture
- Limitation: Not true copy-on-write, full data copy

**Option B: pg_branch Extension (Future)**
- True copy-on-write using PostgreSQL fork
- Requires custom PostgreSQL build
- Better for large databases

**Option C: Neon-style Storage Separation (Long-term)**
- Separate storage layer with page-level COW
- Requires significant infrastructure changes

### Implementation Details

```
Database Schema Changes:
├── _vaultbrix.branches
│   ├── id (UUID)
│   ├── tenant_id (FK → tenants)
│   ├── name (VARCHAR)
│   ├── parent_branch_id (UUID, nullable for main)
│   ├── source_snapshot_at (TIMESTAMP)
│   ├── schema_name (VARCHAR) - e.g., tenant_acme_branch_feature1
│   ├── status (ENUM: creating, ready, merging, deleted)
│   ├── created_at, updated_at
│   └── metadata (JSONB) - git_ref, pr_number, etc.
```

### API Endpoints

```
POST   /api/v1/projects/:id/branches              # Create branch
GET    /api/v1/projects/:id/branches              # List branches
GET    /api/v1/projects/:id/branches/:branchId    # Get branch details
DELETE /api/v1/projects/:id/branches/:branchId    # Delete branch
POST   /api/v1/projects/:id/branches/:branchId/merge    # Merge to parent
POST   /api/v1/projects/:id/branches/:branchId/reset    # Reset to parent state
GET    /api/v1/projects/:id/branches/:branchId/diff     # Schema diff
```

### New Services

```typescript
// control-plane/src/services/branching.ts
export interface BranchService {
  createBranch(tenantId: string, name: string, options?: BranchOptions): Promise<Branch>
  deleteBranch(branchId: string): Promise<void>
  mergeBranch(branchId: string, targetBranchId?: string): Promise<MergeResult>
  resetBranch(branchId: string): Promise<void>
  getBranchDiff(branchId: string, targetBranchId?: string): Promise<SchemaDiff>
  listBranches(tenantId: string): Promise<Branch[]>
}

interface BranchOptions {
  fromBranch?: string      // Default: main
  includeData?: boolean    // Default: true
  gitRef?: string          // For CI/CD tracking
  prNumber?: number        // GitHub PR association
  autoDelete?: boolean     // Delete on PR close
  ttlHours?: number        // Auto-expire branch
}
```

### Pricing Tier Integration

| Plan | Max Branches | Branch TTL | Data Included |
|------|-------------|------------|---------------|
| Free | 2 | 24 hours | Schema only |
| Pro | 10 | 7 days | Full data |
| Enterprise | Unlimited | 30 days | Full data |

---

## Feature 2: Preview Environment Integrations

### Overview
Automated branch creation for CI/CD preview deployments.

### Supported Platforms
- GitHub Actions (primary)
- Vercel
- Cloudflare Pages
- GitLab CI
- Fly.io

### GitHub Actions Integration

```yaml
# .github/workflows/preview.yml
name: Preview Environment
on:
  pull_request:
    types: [opened, synchronize, reopened, closed]

jobs:
  create-branch:
    if: github.event.action != 'closed'
    runs-on: ubuntu-latest
    steps:
      - name: Create Vaultbrix Branch
        uses: vaultbrix/create-branch-action@v1
        with:
          project-id: ${{ secrets.VAULTBRIX_PROJECT_ID }}
          api-key: ${{ secrets.VAULTBRIX_API_KEY }}
          branch-name: pr-${{ github.event.number }}

  delete-branch:
    if: github.event.action == 'closed'
    runs-on: ubuntu-latest
    steps:
      - name: Delete Vaultbrix Branch
        uses: vaultbrix/delete-branch-action@v1
        with:
          project-id: ${{ secrets.VAULTBRIX_PROJECT_ID }}
          api-key: ${{ secrets.VAULTBRIX_API_KEY }}
          branch-name: pr-${{ github.event.number }}
```

### GitHub Actions to Publish

```
vaultbrix/create-branch-action
vaultbrix/delete-branch-action
vaultbrix/reset-branch-action
vaultbrix/schema-diff-action
```

### Vercel Integration

```typescript
// Vercel Integration Webhook Handler
// control-plane/src/routes/integrations/vercel.ts

POST /integrations/vercel/webhook
  - deployment.created → Create branch
  - deployment.deleted → Delete branch
  - deployment.promoted → Merge branch to main
```

### API Endpoints

```
POST   /api/v1/integrations/github/install      # OAuth flow
POST   /api/v1/integrations/vercel/install      # OAuth flow
GET    /api/v1/projects/:id/integrations        # List integrations
DELETE /api/v1/projects/:id/integrations/:type  # Remove integration
```

---

## Feature 3: Scale-to-Zero

### Overview
Automatically pause idle tenant databases to reduce compute costs.

### Technical Approach

**Architecture:**
```
┌─────────────────────────────────────────────────────────────┐
│                    CONNECTION PROXY                         │
│  (Pgcat/Supavisor with idle detection)                     │
├─────────────────────────────────────────────────────────────┤
│  Incoming Query → Check tenant state                        │
│    ├── Active: Route to connection pool                     │
│    └── Paused: Wake up tenant (async), return retry-after   │
└─────────────────────────────────────────────────────────────┘
```

**Idle Detection:**
- Track last query timestamp per tenant
- pg_cron job every 5 minutes to check idle tenants
- Configurable idle timeout (default: 5 minutes for free tier)

**Wake-up Process:**
- Cold start target: < 3 seconds
- Pre-warm connection pool
- Restore session state

### Database Schema Changes

```sql
ALTER TABLE _vaultbrix.tenants ADD COLUMN
  last_activity_at TIMESTAMP DEFAULT NOW(),
  auto_pause_enabled BOOLEAN DEFAULT true,
  idle_timeout_minutes INTEGER DEFAULT 5,
  wake_up_count INTEGER DEFAULT 0;

CREATE TABLE _vaultbrix.activity_log (
  tenant_id UUID REFERENCES tenants(id),
  query_count INTEGER DEFAULT 0,
  last_query_at TIMESTAMP,
  period_start TIMESTAMP,
  PRIMARY KEY (tenant_id, period_start)
);
```

### New Services

```typescript
// control-plane/src/services/scale-to-zero.ts
export interface ScaleToZeroService {
  checkIdleTenants(): Promise<void>           // Called by pg_cron
  pauseTenant(tenantId: string): Promise<void>
  wakeTenant(tenantId: string): Promise<void>
  recordActivity(tenantId: string): Promise<void>
  getActivityStats(tenantId: string): Promise<ActivityStats>
}
```

### Pricing Tier Integration

| Plan | Idle Timeout | Wake-up Time | Always-On Option |
|------|-------------|--------------|------------------|
| Free | 5 minutes | Best effort | No |
| Pro | 30 minutes | < 2 seconds | Yes (+€10/mo) |
| Enterprise | Configurable | < 1 second | Included |

---

## Feature 4: Schema Diff on PRs

### Overview
Automatically post schema diff comments on GitHub PRs when migrations change.

### Technical Approach

1. Compare branch schema vs parent schema
2. Generate human-readable diff
3. Post as PR comment via GitHub API
4. Update comment on subsequent pushes

### Schema Diff Output Format

```markdown
## 🗃️ Vaultbrix Schema Diff

**Branch:** `pr-123` vs `main`

### ➕ Added
- Table `orders` with columns: id, user_id, total, created_at
- Index `idx_orders_user_id` on orders(user_id)

### ✏️ Modified
- Column `users.email`: Added NOT NULL constraint
- Column `products.price`: Changed from INTEGER to DECIMAL(10,2)

### ➖ Removed
- Table `temp_imports` (was empty)

### ⚠️ Warnings
- Adding NOT NULL to `users.email` may fail if NULL values exist
- Changing `products.price` type requires data migration

---
*Generated by [Vaultbrix](https://vaultbrix.com) • [View full diff](https://app.vaultbrix.com/...)*
```

### Implementation

```typescript
// control-plane/src/services/schema-diff.ts
export interface SchemaDiffService {
  compareBranches(branchA: string, branchB: string): Promise<SchemaDiff>
  generateMarkdown(diff: SchemaDiff): string
  postToGitHub(diff: SchemaDiff, prNumber: number): Promise<void>
  detectBreakingChanges(diff: SchemaDiff): BreakingChange[]
}

interface SchemaDiff {
  added: SchemaObject[]
  modified: SchemaModification[]
  removed: SchemaObject[]
  warnings: DiffWarning[]
}
```

### GitHub Action

```yaml
- name: Post Schema Diff
  uses: vaultbrix/schema-diff-action@v1
  with:
    project-id: ${{ secrets.VAULTBRIX_PROJECT_ID }}
    branch-name: pr-${{ github.event.number }}
    github-token: ${{ secrets.GITHUB_TOKEN }}
```

---

## Feature 5: Point-in-Time Recovery (PITR)

### Overview
Restore database to any point within retention window.

### Technical Approach

**WAL Archiving:**
- Enable continuous WAL archiving to object storage (Exoscale SOS)
- Use pg_basebackup for periodic base backups
- WAL segments archived every 5 minutes or 16MB

**Recovery Process:**
1. Create new branch from base backup
2. Replay WAL up to target timestamp
3. Branch available as `tenant_{slug}_recovery_{timestamp}`

### Database Schema Changes

```sql
CREATE TABLE _vaultbrix.backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  type VARCHAR(20), -- 'base', 'wal', 'snapshot'
  storage_path VARCHAR(500),
  size_bytes BIGINT,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  wal_position pg_lsn,
  status VARCHAR(20), -- 'in_progress', 'completed', 'failed'
  retention_until TIMESTAMP,
  metadata JSONB
);

CREATE TABLE _vaultbrix.recovery_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  timestamp TIMESTAMP,
  wal_position pg_lsn,
  description VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW()
);
```

### API Endpoints

```
GET    /api/v1/projects/:id/backups              # List backups
POST   /api/v1/projects/:id/backups              # Create manual backup
GET    /api/v1/projects/:id/recovery-points      # List recovery points
POST   /api/v1/projects/:id/restore              # Restore to point-in-time
  Body: { target_time: "2026-02-08T10:30:00Z" } or { recovery_point_id: "..." }
```

### New Services

```typescript
// control-plane/src/services/pitr.ts
export interface PITRService {
  createBaseBackup(tenantId: string): Promise<Backup>
  archiveWAL(tenantId: string): Promise<void>
  listRecoveryPoints(tenantId: string, from: Date, to: Date): Promise<RecoveryPoint[]>
  restoreToPoint(tenantId: string, targetTime: Date): Promise<Branch>
  createNamedRecoveryPoint(tenantId: string, description: string): Promise<RecoveryPoint>
  pruneOldBackups(tenantId: string): Promise<void>
}
```

### Pricing Tier Integration

| Plan | Retention | Recovery Granularity | Named Points |
|------|-----------|---------------------|--------------|
| Free | 24 hours | 1 hour | 1 |
| Pro | 7 days | 5 minutes | 10 |
| Enterprise | 30 days | 1 minute | Unlimited |

---

## Feature 6: Declarative Schema Management

### Overview
Version-controlled schema definitions that sync to database automatically.

### Technical Approach

**Schema Definition Format (YAML):**
```yaml
# schema.vaultbrix.yaml
version: "1.0"
schema:
  tables:
    users:
      columns:
        id:
          type: uuid
          primary_key: true
          default: gen_random_uuid()
        email:
          type: varchar(255)
          unique: true
          not_null: true
        created_at:
          type: timestamptz
          default: now()
      indexes:
        - columns: [email]
          unique: true
      rls:
        enabled: true
        policies:
          - name: users_own_data
            for: ALL
            using: "auth.uid() = id"

    posts:
      columns:
        id:
          type: uuid
          primary_key: true
        user_id:
          type: uuid
          references: users(id)
          on_delete: cascade
        title:
          type: varchar(255)
        content:
          type: text
      rls:
        enabled: true
```

### Migration Generation

```bash
# CLI command
vaultbrix schema diff --project acme
# Output: Shows changes between local schema.vaultbrix.yaml and remote

vaultbrix schema push --project acme
# Generates and applies migration

vaultbrix schema pull --project acme
# Downloads current schema as YAML
```

### API Endpoints

```
GET    /api/v1/projects/:id/schema/declarative   # Get current declarative schema
POST   /api/v1/projects/:id/schema/declarative   # Update declarative schema
GET    /api/v1/projects/:id/schema/diff          # Compare local vs remote
POST   /api/v1/projects/:id/schema/apply         # Apply schema changes
GET    /api/v1/projects/:id/migrations           # List migrations
```

### New Services

```typescript
// control-plane/src/services/declarative-schema.ts
export interface DeclarativeSchemaService {
  parseSchema(yaml: string): ParsedSchema
  generateMigration(current: Schema, target: Schema): Migration
  applyMigration(tenantId: string, migration: Migration): Promise<void>
  validateSchema(schema: ParsedSchema): ValidationResult
  exportSchema(tenantId: string): Promise<string> // YAML output
}
```

---

## Feature 7: Backup/Restore with Tiered Retention

### Overview
Automated backups with plan-based retention periods and easy restore.

### Technical Approach

**Backup Types:**
1. **Continuous WAL** - For PITR (see Feature 5)
2. **Daily Snapshots** - Full logical backup (pg_dump)
3. **Manual Snapshots** - User-triggered before major changes

**Storage:**
- Exoscale SOS (S3-compatible, Swiss region)
- Encrypted at rest (AES-256)
- Compressed (zstd)

### Database Schema Changes

```sql
-- Extend existing backups table
ALTER TABLE _vaultbrix.backups ADD COLUMN
  backup_type VARCHAR(20), -- 'continuous', 'daily', 'manual'
  encryption_key_id VARCHAR(100),
  compression_ratio DECIMAL(5,2),
  verified_at TIMESTAMP,
  restore_tested BOOLEAN DEFAULT false;

CREATE TABLE _vaultbrix.backup_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  schedule_type VARCHAR(20), -- 'hourly', 'daily', 'weekly'
  cron_expression VARCHAR(100),
  retention_hours INTEGER,
  enabled BOOLEAN DEFAULT true,
  last_run_at TIMESTAMP,
  next_run_at TIMESTAMP
);
```

### API Endpoints

```
GET    /api/v1/projects/:id/backups                    # List all backups
POST   /api/v1/projects/:id/backups                    # Create manual backup
GET    /api/v1/projects/:id/backups/:backupId          # Get backup details
DELETE /api/v1/projects/:id/backups/:backupId          # Delete backup (if allowed)
POST   /api/v1/projects/:id/backups/:backupId/restore  # Restore from backup
GET    /api/v1/projects/:id/backups/:backupId/download # Download backup file
POST   /api/v1/projects/:id/backup-schedule            # Configure schedule
```

### Pricing Tier Integration

| Plan | Retention | Backup Frequency | Manual Backups | Download |
|------|-----------|-----------------|----------------|----------|
| Free | 12 hours | Every 12 hours | 1 | No |
| Pro | 7 days | Daily + hourly WAL | 10 | Yes |
| Enterprise | 30 days | Continuous + daily | Unlimited | Yes |

### New Services

```typescript
// control-plane/src/services/backup.ts
export interface BackupService {
  createBackup(tenantId: string, type: BackupType): Promise<Backup>
  restoreBackup(backupId: string, options?: RestoreOptions): Promise<Branch>
  listBackups(tenantId: string, filters?: BackupFilters): Promise<Backup[]>
  deleteBackup(backupId: string): Promise<void>
  downloadBackup(backupId: string): Promise<ReadableStream>
  configureSchedule(tenantId: string, schedule: BackupSchedule): Promise<void>
  pruneExpiredBackups(): Promise<void> // Called by pg_cron
  verifyBackupIntegrity(backupId: string): Promise<VerificationResult>
}

interface RestoreOptions {
  targetBranch?: string    // Create as new branch (default)
  overwriteMain?: boolean  // Dangerous: overwrite main branch
  tableFilter?: string[]   // Restore specific tables only
}
```

---

## Feature 8: Migration Automation from Competitors

### Overview
One-click migration from Neon, Supabase, PlanetScale, and other PostgreSQL providers.

### Supported Sources

| Provider | Method | Auth Data | Schema | Full Data |
|----------|--------|-----------|--------|-----------|
| Neon | pg_dump + connection string | ✅ | ✅ | ✅ |
| Supabase | pg_dump + connection string | ✅ | ✅ | ✅ |
| PlanetScale | mysqldump + pgloader | ❌ | ✅ | ✅ |
| AWS RDS | pg_dump + IAM | ❌ | ✅ | ✅ |
| Railway | pg_dump + connection string | ❌ | ✅ | ✅ |
| Render | pg_dump + connection string | ❌ | ✅ | ✅ |
| Heroku | pg_dump + connection string | ❌ | ✅ | ✅ |
| Generic PostgreSQL | pg_dump | ❌ | ✅ | ✅ |
| Generic MySQL | mysqldump + pgloader | ❌ | ✅ | ✅ |

### Migration Workflow

```
┌──────────────────────────────────────────────────────────────────┐
│  MIGRATION WIZARD                                                │
├──────────────────────────────────────────────────────────────────┤
│  Step 1: Select Source                                           │
│  ○ Neon  ○ Supabase  ○ PlanetScale  ○ Other PostgreSQL           │
│                                                                  │
│  Step 2: Provide Connection Details                              │
│  Connection String: postgres://user:pass@host:5432/db            │
│  [Test Connection]                                               │
│                                                                  │
│  Step 3: Select What to Migrate                                  │
│  ☑ Schema (tables, indexes, constraints)                         │
│  ☑ Data (all rows)                                               │
│  ☑ Auth users (Supabase/Neon only)                               │
│  ☑ Storage objects (Supabase only)                               │
│  ☐ Edge Functions (manual review required)                       │
│                                                                  │
│  Step 4: Review & Migrate                                        │
│  - Estimated size: 2.3 GB                                        │
│  - Estimated time: ~15 minutes                                   │
│  - Snipara will auto-index your schema                           │
│  [Start Migration]                                               │
└──────────────────────────────────────────────────────────────────┘
```

### Database Schema Changes

```sql
CREATE TABLE _vaultbrix.migrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  source_provider VARCHAR(50),
  source_connection JSONB, -- Encrypted
  status VARCHAR(20), -- 'pending', 'analyzing', 'migrating', 'completed', 'failed'
  progress_percent INTEGER DEFAULT 0,
  tables_total INTEGER,
  tables_migrated INTEGER,
  rows_total BIGINT,
  rows_migrated BIGINT,
  errors JSONB,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  metadata JSONB -- source version, features detected, etc.
);

CREATE TABLE _vaultbrix.migration_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  migration_id UUID REFERENCES migrations(id),
  level VARCHAR(10), -- 'info', 'warn', 'error'
  message TEXT,
  details JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### API Endpoints

```
POST   /api/v1/migrations/analyze                # Analyze source database
  Body: { provider: "neon", connection_string: "..." }
  Response: { tables: [...], estimated_size: "2.3GB", estimated_time: "15m" }

POST   /api/v1/migrations/start                  # Start migration
  Body: {
    provider: "neon",
    connection_string: "...",
    options: { include_auth: true, include_storage: true }
  }

GET    /api/v1/migrations/:id                    # Get migration status
GET    /api/v1/migrations/:id/logs               # Get migration logs
POST   /api/v1/migrations/:id/cancel             # Cancel migration
POST   /api/v1/migrations/:id/retry              # Retry failed migration
```

### Provider-Specific Handlers

```typescript
// control-plane/src/services/migration/index.ts
export interface MigrationService {
  analyzeSource(provider: Provider, connection: ConnectionConfig): Promise<SourceAnalysis>
  startMigration(tenantId: string, source: SourceConfig): Promise<Migration>
  getMigrationStatus(migrationId: string): Promise<MigrationStatus>
  cancelMigration(migrationId: string): Promise<void>
  retryMigration(migrationId: string): Promise<void>
}

// control-plane/src/services/migration/providers/
├── neon.ts        # Neon-specific logic (branches, roles)
├── supabase.ts    # Supabase-specific (auth, storage, RLS)
├── planetscale.ts # MySQL to PostgreSQL conversion
├── rds.ts         # AWS RDS specific
└── generic.ts     # Generic pg_dump/restore
```

### Supabase-Specific Migration

```typescript
// control-plane/src/services/migration/providers/supabase.ts
export interface SupabaseMigration {
  // Standard PostgreSQL migration
  migrateSchema(): Promise<void>
  migrateData(): Promise<void>

  // Supabase-specific
  migrateAuthUsers(): Promise<void>      // auth.users → our GoTrue
  migrateStorageObjects(): Promise<void> // storage.objects → our Storage
  migrateRLSPolicies(): Promise<void>    // Preserve RLS policies
  migrateEdgeFunctions(): Promise<void>  // Export function code for review
  migrateSecrets(): Promise<void>        // vault.secrets (encrypted)
}
```

### Neon-Specific Migration

```typescript
// control-plane/src/services/migration/providers/neon.ts
export interface NeonMigration {
  migrateSchema(): Promise<void>
  migrateData(): Promise<void>

  // Neon-specific
  migrateBranches(): Promise<void>       // Import branch structure
  migrateRoles(): Promise<void>          // Neon custom roles
  detectServerlessConfig(): Promise<void> // Autoscaling settings for reference
}
```

---

## Implementation Phases

### Phase 1: Foundation (Weeks 1-2)
- [ ] Database schema changes for all features
- [ ] Core branching service (Feature 1)
- [ ] Basic backup service (Feature 7)

### Phase 2: Branching & Recovery (Weeks 3-4)
- [ ] Complete branching with merge/reset
- [ ] PITR implementation (Feature 5)
- [ ] Schema diff service (Feature 4)

### Phase 3: Integrations (Weeks 5-6)
- [ ] GitHub Actions for branching (Feature 2)
- [ ] Vercel integration webhook
- [ ] Schema diff PR comments

### Phase 4: Scale & Migration (Weeks 7-8)
- [ ] Scale-to-zero with idle detection (Feature 3)
- [ ] Migration wizard UI (Feature 8)
- [ ] Neon & Supabase migration providers

### Phase 5: Polish (Weeks 9-10)
- [ ] Declarative schema management (Feature 6)
- [ ] CLI tooling
- [ ] Documentation & examples
- [ ] Testing & hardening

---

## File Structure (New Files)

```
control-plane/src/
├── services/
│   ├── branching.ts           # Feature 1
│   ├── preview-envs.ts        # Feature 2
│   ├── scale-to-zero.ts       # Feature 3
│   ├── schema-diff.ts         # Feature 4
│   ├── pitr.ts                # Feature 5
│   ├── declarative-schema.ts  # Feature 6
│   ├── backup.ts              # Feature 7
│   └── migration/
│       ├── index.ts           # Feature 8
│       ├── providers/
│       │   ├── neon.ts
│       │   ├── supabase.ts
│       │   ├── planetscale.ts
│       │   └── generic.ts
│       └── transformers/
│           └── mysql-to-pg.ts
├── routes/
│   ├── branches.ts
│   ├── integrations/
│   │   ├── github.ts
│   │   └── vercel.ts
│   ├── backups.ts
│   ├── migrations.ts
│   └── schema.ts
└── db/
    └── migrations/
        ├── 005_branching.sql
        ├── 006_backups.sql
        ├── 007_migrations.sql
        └── 008_scale_to_zero.sql
```

---

## Dependencies to Add

```json
{
  "dependencies": {
    "@octokit/rest": "^20.0.0",        // GitHub API
    "@octokit/webhooks": "^12.0.0",    // GitHub webhooks
    "js-yaml": "^4.1.0",               // YAML parsing
    "pg-copy-streams": "^6.0.0",       // Fast data copy
    "archiver": "^6.0.0",              // Backup compression
    "node-cron": "^3.0.0",             // Backup scheduling
    "@aws-sdk/client-s3": "^3.0.0"     // S3-compatible storage
  }
}
```

---

## Success Metrics

| Metric | Target |
|--------|--------|
| Branch creation time | < 5 seconds (schema+data < 1GB) |
| Branch merge time | < 10 seconds |
| PITR restore time | < 2 minutes |
| Scale-to-zero wake time | < 3 seconds |
| Migration throughput | > 100 MB/minute |
| Schema diff generation | < 2 seconds |

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Large database branching slow | Implement incremental copy, warn users |
| WAL storage costs | Implement retention policies, compression |
| Migration data corruption | Verify checksums, test restores |
| Scale-to-zero cold starts | Pre-warm pools, optimize connection setup |
| Schema diff false positives | Use robust comparison, allow ignore rules |

---

## Next Steps

1. **User approval** of this plan
2. **Upload to Snipara** for context indexing
3. **Decompose into chunks** using rlm_decompose
4. **Implement iteratively** using RLM-Runtime
5. **Document learnings** after each phase
