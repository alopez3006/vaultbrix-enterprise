# Vaultbrix Competitive Features - Implementation Chunks

**Generated:** 2026-02-08
**Status:** Ready for Implementation
**Total Chunks:** 24

---

## Implementation Phases Overview

| Phase | Chunks | Focus | Dependencies |
|-------|--------|-------|--------------|
| **Phase 1** | C01-C06 | Foundation - DB schema, core services | None |
| **Phase 2** | C07-C12 | Branching & Recovery features | Phase 1 |
| **Phase 3** | C13-C18 | Integrations & automation | Phase 2 |
| **Phase 4** | C19-C24 | Polish, testing, documentation | Phase 3 |

---

## Feature Mapping

| # | Feature | Chunks |
|---|---------|--------|
| 1 | Database Branching (copy-on-write) | C01, C03, C07, C19, C22, C23 |
| 2 | Preview Environment Integrations | C13, C14, C15, C22, C24 |
| 3 | Scale-to-Zero (auto-pause) | C01, C02, C08, C20, C21, C23 |
| 4 | Schema Diff on PRs | C10, C15, C22 |
| 5 | Point-in-Time Recovery (PITR) | C01, C04, C09, C20, C21, C23 |
| 6 | Declarative Schema Management | C05, C11, C19, C24 |
| 7 | Backup/Restore with Tiered Retention | C06, C12, C20, C21 |
| 8 | Migration Automation | C16, C17, C18, C19, C22, C24 |

---

## Phase 1: Foundation (C01-C06)

### C01 - Core Database Schema
- **Feature:** 1, 3, 5
- **Dependencies:** None
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/db/migrations/005_competitive_features.sql`
  - `control-plane/src/types/branch.ts`
  - `control-plane/src/types/backup.ts`
- **Description:** Create database tables for branches, backups, activity logs, recovery points

### C02 - Tenant Activity Tracking Service
- **Feature:** 3
- **Dependencies:** C01
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/activity.ts`
  - `control-plane/src/routes/activity.ts`
  - `control-plane/src/db/queries.ts` (extend)
- **Description:** Track tenant query activity for scale-to-zero decisions

### C03 - Branch Storage Backend
- **Feature:** 1
- **Dependencies:** C01
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/branch-storage.ts`
  - `control-plane/src/services/schema-copy.ts`
- **Description:** Implement schema-based branching with table/data copy

### C04 - WAL Archive System
- **Feature:** 5
- **Dependencies:** C01
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/wal-archiver.ts`
  - `control-plane/src/services/s3-storage.ts`
  - `control-plane/src/jobs/archive-wal.ts`
- **Description:** Continuous WAL archiving to Exoscale SOS for PITR

### C05 - Schema Parser & Validator
- **Feature:** 6
- **Dependencies:** None
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/schema-parser.ts`
  - `control-plane/src/services/schema-validator.ts`
  - `control-plane/src/types/declarative-schema.ts`
- **Description:** Parse and validate YAML schema definitions

### C06 - Backup Retention Engine
- **Feature:** 7
- **Dependencies:** C01
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/backup-retention.ts`
  - `control-plane/src/jobs/prune-backups.ts`
- **Description:** Tiered backup retention based on plan (12h/7d/30d)

---

## Phase 2: Branching & Recovery (C07-C12)

### C07 - Branch CRUD Operations
- **Feature:** 1
- **Dependencies:** C03
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/branching.ts`
  - `control-plane/src/routes/branches.ts`
- **Description:** Create, list, merge, reset, delete branches

### C08 - Auto-Pause System
- **Feature:** 3
- **Dependencies:** C02
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/scale-to-zero.ts`
  - `control-plane/src/jobs/check-idle.ts`
  - `control-plane/src/middleware/wake-tenant.ts`
- **Description:** Auto-pause idle tenants, wake on request

### C09 - Point-in-Time Recovery
- **Feature:** 5
- **Dependencies:** C04
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/pitr.ts`
  - `control-plane/src/routes/recovery.ts`
- **Description:** Restore to any point within retention window

### C10 - Schema Diff Engine
- **Feature:** 4
- **Dependencies:** C05, C07
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/schema-diff.ts`
  - `control-plane/src/utils/diff-formatter.ts`
- **Description:** Compare schemas between branches, generate readable diffs

### C11 - Declarative Schema Apply
- **Feature:** 6
- **Dependencies:** C05
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/schema-applier.ts`
  - `control-plane/src/services/migration-generator.ts`
  - `control-plane/src/routes/schema.ts`
- **Description:** Apply YAML schema changes, generate migrations

### C12 - Backup Create & Restore
- **Feature:** 7
- **Dependencies:** C06
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/backup.ts`
  - `control-plane/src/routes/backups.ts`
- **Description:** Create manual/scheduled backups, restore from backup

---

## Phase 3: Integrations (C13-C18)

### C13 - GitHub Actions Integration
- **Feature:** 2
- **Dependencies:** C07, C10
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/github.ts`
  - `control-plane/src/routes/integrations/github.ts`
  - `.github/actions/vaultbrix-branch/action.yml`
- **Description:** OAuth flow, webhook handlers, published actions

### C14 - Vercel Integration
- **Feature:** 2
- **Dependencies:** C07
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/vercel.ts`
  - `control-plane/src/routes/integrations/vercel.ts`
- **Description:** Vercel marketplace integration, preview branch sync

### C15 - PR Schema Diff Bot
- **Feature:** 4
- **Dependencies:** C10, C13
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/pr-diff-bot.ts`
  - `control-plane/src/templates/diff-comment.md`
- **Description:** Auto-post schema diff comments on PRs

### C16 - Neon Migration Tool
- **Feature:** 8
- **Dependencies:** C11
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/migration/neon.ts`
  - `control-plane/src/routes/migrations.ts`
- **Description:** Import from Neon (pg_dump, branches, roles)

### C17 - Supabase Migration Tool
- **Feature:** 8
- **Dependencies:** C11
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/migration/supabase.ts`
- **Description:** Import from Supabase (auth users, storage, RLS)

### C18 - PlanetScale Migration Tool
- **Feature:** 8
- **Dependencies:** C11
- **Complexity:** High
- **Files:**
  - `control-plane/src/services/migration/planetscale.ts`
  - `control-plane/src/services/migration/mysql-to-pg.ts`
- **Description:** Import from PlanetScale (MySQL to PG conversion)

---

## Phase 4: Polish (C19-C24)

### C19 - CLI Interface
- **Feature:** 1, 6, 8
- **Dependencies:** C07, C11, C16, C17, C18
- **Complexity:** Medium
- **Files:**
  - `cli/` (new package)
  - `cli/src/commands/branch.ts`
  - `cli/src/commands/schema.ts`
  - `cli/src/commands/migrate.ts`
- **Description:** `vaultbrix` CLI for branching, schema, migrations

### C20 - Dashboard Enhancements
- **Feature:** 1, 3, 5, 7
- **Dependencies:** C07, C08, C09, C12
- **Complexity:** Medium
- **Files:**
  - `frontend/src/app/dashboard/branches/`
  - `frontend/src/app/dashboard/backups/`
  - `frontend/src/app/dashboard/recovery/`
- **Description:** UI for branches, backups, PITR, scale-to-zero

### C21 - Monitoring & Metrics
- **Feature:** 3, 5, 7
- **Dependencies:** C08, C09, C12
- **Complexity:** Medium
- **Files:**
  - `control-plane/src/services/metrics.ts`
  - `control-plane/src/routes/metrics.ts`
- **Description:** Prometheus metrics, alerting rules

### C22 - Integration Tests
- **Feature:** 1, 2, 4, 8
- **Dependencies:** C13, C14, C15, C16, C17, C18
- **Complexity:** Medium
- **Files:**
  - `control-plane/tests/integration/`
  - `control-plane/tests/fixtures/`
- **Description:** End-to-end tests for all integrations

### C23 - Performance Optimization
- **Feature:** 1, 3, 5
- **Dependencies:** C07, C08, C09
- **Complexity:** High
- **Files:**
  - Various optimization patches
- **Description:** Query optimization, caching, connection pooling

### C24 - Documentation & Examples
- **Feature:** 1, 2, 6, 8
- **Dependencies:** C19, C20
- **Complexity:** Low
- **Files:**
  - `docs/branching.md`
  - `docs/migrations.md`
  - `docs/schema-management.md`
  - `examples/`
- **Description:** User documentation, API docs, example projects

---

## Dependency Graph

```
C01 (Schema) ─┬─→ C02 (Activity) ─→ C08 (Auto-Pause)
              ├─→ C03 (Branch Storage) ─→ C07 (Branching) ─┬─→ C13 (GitHub)
              ├─→ C04 (WAL Archive) ─→ C09 (PITR)          ├─→ C14 (Vercel)
              └─→ C06 (Retention) ─→ C12 (Backup)          └─→ C10 (Diff) ─→ C15 (PR Bot)

C05 (Parser) ─→ C11 (Apply) ─┬─→ C16 (Neon)
                             ├─→ C17 (Supabase)
                             └─→ C18 (PlanetScale)

C07, C08, C09, C12 ─→ C20 (Dashboard)
C13-C18 ─→ C22 (Tests)
C07, C08, C09 ─→ C23 (Optimization)
C19, C20 ─→ C24 (Docs)
```

---

## Estimated Timeline

| Phase | Duration | Parallel Work |
|-------|----------|---------------|
| Phase 1 | 2 weeks | C01 first, then C02-C06 in parallel |
| Phase 2 | 2 weeks | C07-C12 with dependencies |
| Phase 3 | 2 weeks | C13-C18 mostly parallel |
| Phase 4 | 2 weeks | C19-C24 mostly parallel |
| **Total** | **8 weeks** | |

---

## Next Steps

1. ✅ Plan created and chunked
2. ⏳ Upload to Snipara for context
3. ⏳ Get user approval
4. ⏳ Begin Phase 1 implementation with RLM-Runtime
