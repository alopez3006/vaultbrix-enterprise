# Migration Automation

**Version:** 1.0.0
**Last Updated:** 2026-02-16
**Status:** Production Ready

## Overview

Vaultbrix Migration Automation provides comprehensive validation and auto-repair for database migrations from external providers (Supabase, Neon, PlanetScale, AWS RDS, etc.) to Vaultbrix tenant schemas.

The system achieves **~99% automation** by detecting and auto-repairing common migration issues.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    MIGRATION PIPELINE                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. ANALYZE SOURCE                                              │
│     └── analyzeSource() → SourceAnalysis                        │
│                                                                 │
│  2. MIGRATE SCHEMA                                              │
│     ├── migrateTypes() → Copy enum types                        │
│     ├── migrateTableStructure() → Create tables                 │
│     └── migrateData() → Copy rows                               │
│                                                                 │
│  3. VALIDATE & AUTO-REPAIR                                      │
│     ├── verifyMigration() → Tables exist                        │
│     ├── validateSchemaCompleteness() → All columns exist        │
│     │   └── repairMissingColumns() → Add missing columns        │
│     ├── validateConstraints() → PK, UNIQUE, FK exist            │
│     │   └── repairMissingConstraints() → Add missing constraints│
│     ├── validateIndexes() → Performance indexes exist           │
│     │   └── repairMissingIndexes() → Create missing indexes     │
│     └── validateRLSPolicies() → Security policies exist         │
│         └── repairMissingRLSPolicies() → Create missing policies│
│                                                                 │
│  4. FINALIZE                                                    │
│     ├── ANALYZE tables → Update statistics                      │
│     ├── Grant permissions → Tenant role access                  │
│     └── Complete migration                                      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Validation & Auto-Repair Matrix

| Issue Type | Detection | Auto-Repair | Notes |
|------------|-----------|-------------|-------|
| Missing columns | ✅ | ✅ | Including enum-typed columns |
| Missing enum types | ✅ | ✅ | Copies enum values from source |
| Missing PRIMARY KEY | ✅ | ✅ | Critical for ORM compatibility |
| Missing UNIQUE constraints | ✅ | ✅ | Preserves data integrity |
| Missing FOREIGN KEY | ✅ | ✅ | Queries source for referenced table |
| Missing indexes | ✅ | ✅ | Non-constraint indexes for performance |
| Missing RLS policies | ✅ | ✅ | Adjusts schema references |

---

## Validation Functions

### 1. Schema Completeness (`validateSchemaCompleteness`)

**Purpose:** Detect columns that exist in source but not in target.

**Common causes:**
- Enum types not copied to tenant schema
- Column type not supported
- Column creation failed silently

**Auto-repair:** `repairMissingColumns()`
- Queries source for column definition
- If enum type: creates enum in target schema first
- Adds column with correct type, nullable, and default

**Example log output:**
```
[info] Validating schema completeness...
[warn] Table Trade: 1 columns missing (status)
[warn] Schema validation found 1 tables with missing columns. Attempting auto-repair...
[info] Auto-repair successful: 1 columns added (Trade.status)
```

---

### 2. Constraint Validation (`validateConstraints`)

**Purpose:** Detect missing PRIMARY KEY, UNIQUE, and FOREIGN KEY constraints.

**Common causes:**
- Constraint creation failed due to data issues
- FK referenced table not yet created
- Constraint name collision

**Auto-repair:** `repairMissingConstraints()`
- PRIMARY KEY: Adds PK constraint on specified columns
- UNIQUE: Adds unique constraint
- FOREIGN KEY: Queries source for referenced table/columns, creates FK pointing to target schema

**Example log output:**
```
[info] Validating constraints (PRIMARY KEY, UNIQUE, FK)...
[warn] Table CardReference: missing PRIMARY KEY on (id)
[warn] Table OwnedCard: missing PRIMARY KEY on (id)
[info] Constraint auto-repair successful: 2 constraints added
```

---

### 3. Index Validation (`validateIndexes`)

**Purpose:** Detect missing non-constraint indexes (performance indexes).

**What's checked:**
- All indexes from `pg_index` excluding:
  - Primary key indexes
  - Constraint-backed indexes (unique, FK)

**Auto-repair:** `repairMissingIndexes()`
- Creates index with correct columns
- Preserves UNIQUE flag if applicable

**Example log output:**
```
[info] Validating indexes...
[warn] Table products: missing index on (category_id, created_at)
[info] Index auto-repair successful: 1 indexes created
```

---

### 4. RLS Policy Validation (`validateRLSPolicies`)

**Purpose:** Detect missing Row Level Security policies. **Critical for security.**

**What's checked:**
- All policies from `pg_policy`
- Policy command (SELECT, INSERT, UPDATE, DELETE, ALL)
- USING and WITH CHECK expressions

**Auto-repair:** `repairMissingRLSPolicies()`
- Enables RLS on table if not already
- Creates policy with adjusted schema references
- Replaces `public.table` with `target_schema.table` in expressions

**Example log output:**
```
[info] Validating RLS policies...
[warn] Table users: missing RLS policy 'users_tenant_isolation' (SELECT)
[info] RLS auto-repair successful: 1 policies created
```

---

## Migration Service API

### Core Functions

```typescript
// Analyze source database
migrationService.analyzeSource(input: AnalyzeSourceInput): Promise<SourceAnalysis>

// Run full migration with validation
migrationService.runMigration(input: StartMigrationInput): Promise<MigrationResult>

// Individual validation functions
migrationService.validateSchemaCompleteness(connectionString, targetSchema, tables)
migrationService.validateConstraints(connectionString, targetSchema, tables)
migrationService.validateIndexes(connectionString, targetSchema, tables)
migrationService.validateRLSPolicies(connectionString, targetSchema, tables)

// Repair functions
migrationService.repairMissingColumns(connectionString, targetSchema, issues)
migrationService.repairMissingConstraints(connectionString, targetSchema, issues)
migrationService.repairMissingIndexes(targetSchema, issues)
migrationService.repairMissingRLSPolicies(targetSchema, issues)
```

### Supported Providers

| Provider | Protocol | SSL Required |
|----------|----------|--------------|
| Supabase | postgresql:// | Yes (pooler) |
| Neon | postgresql:// | Yes |
| PlanetScale | mysql:// | Yes |
| AWS RDS | postgresql:// / mysql:// | Configurable |
| Railway | postgresql:// | No |
| Render | postgresql:// | Yes |
| Generic PostgreSQL | postgresql:// | Configurable |
| Generic MySQL | mysql:// | Configurable |

---

## Known Limitations (~1% edge cases)

| Issue | Status | Workaround |
|-------|--------|------------|
| Views with complex deps | Not auto-repaired | Manual recreation |
| Stored procedures | Not migrated | Manual migration |
| Triggers | Not migrated | Manual migration |
| Composite types | Not validated | Manual check |
| Domain types | Not validated | Manual check |
| Materialized views | Not migrated | Manual migration |

---

## Test Coverage

```
File: control-plane/src/services/migration.test.ts
Tests: 24 pass, 5 skip, 0 fail
Assertions: 98 expect() calls

Test Suites:
├── parseConnectionString
├── encryptConnectionString / decryptConnectionString
├── formatMigration
├── analyzeSource
├── validateSchemaCompleteness
├── End-to-End Migration Validation
├── Constraint Validation (PK, UNIQUE, FK)
├── Index Validation
├── RLS Policy Validation
└── Complete Migration Validation Flow
```

---

## Commit History

| Commit | Date | Description |
|--------|------|-------------|
| `7f0a85c` | 2026-02-15 | Schema validation - detect missing columns |
| `68d49bf` | 2026-02-15 | Auto-repair missing columns + enum types |
| `0025fba` | 2026-02-15 | Constraint validation (PK/UNIQUE) + auto-repair |
| `2160deb` | 2026-02-15 | FK auto-repair + Index + RLS validation |

---

## Related Documentation

- [Migration Troubleshooting](./MIGRATION_TROUBLESHOOTING.md)
- [Swaploom Migration Plan](./SWAPLOOM_MIGRATION_PLAN.md)
- [Tenant Schema Guide](./TENANT_SCHEMA_GUIDE.md)

---

## Example: Swaploom Migration Fix

The automation was developed to fix issues discovered during the Swaploom migration:

### Issue 1: Missing Columns
- `Trade.status` column missing
- `CreditTransaction.type` column missing
- **Root cause:** `TradeStatus` and `CreditTransactionType` enums were in `public` schema but not copied to `tenant_swaploom`
- **Fix:** `validateSchemaCompleteness()` + `repairMissingColumns()`

### Issue 2: Missing Primary Keys
- `CardReference` table missing PRIMARY KEY
- `OwnedCard` table missing PRIMARY KEY
- **Root cause:** Constraint creation failed (unknown)
- **Symptom:** Prisma panicked on relation queries
- **Fix:** `validateConstraints()` + `repairMissingConstraints()`

---

## Usage in Dashboard

The migration automation runs automatically when users:

1. Go to **Dashboard → Migrations → New Migration**
2. Enter source connection string
3. Click **Analyze** (runs `analyzeSource()`)
4. Click **Start Migration** (runs `runMigration()`)

All validation and auto-repair happens transparently. Users see:
- Progress percentage
- Table/row counts
- Warnings for any issues (repaired or not)
- Final success/failure status
