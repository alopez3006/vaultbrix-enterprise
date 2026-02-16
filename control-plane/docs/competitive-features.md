# Vaultbrix Competitive Features Implementation

## Overview

This document describes the implementation of 8 competitive features that differentiate Vaultbrix from Neon, Supabase, and PlanetScale.

## Features Implemented

### 1. Scale-to-Zero (Feature C01-C02)

**Service:** `src/services/activity.ts`

Automatically pauses idle tenants to reduce costs.

| Plan | Idle Timeout | Grace Period |
|------|-------------|--------------|
| Free | 15 min | 30 sec |
| Pro | 1 hour | 60 sec |
| Enterprise | Disabled | - |

**Key Methods:**
- `recordActivity(tenantId, type, metadata)` - Track queries/connections
- `getActivityStats(tenantId)` - Get usage statistics
- `getIdleTenants()` - Find tenants to pause
- `pauseIdleTenants()` - Auto-pause idle tenants (scheduler job)
- `cleanupActivityLog(retentionDays)` - Remove old logs

### 2. Database Branching (Feature C03)

**Service:** `src/services/branching.ts`
**Routes:** `src/routes/branches.ts`

Neon-style copy-on-write database branches for development workflows.

**API Endpoints:**
- `POST /api/v1/projects/:projectId/branches` - Create branch
- `GET /api/v1/projects/:projectId/branches` - List branches
- `GET /api/v1/projects/:projectId/branches/:branchId` - Get branch
- `GET /api/v1/projects/:projectId/branches/:branchId/diff` - Compare branches
- `POST /api/v1/projects/:projectId/branches/:branchId/merge` - Merge branch
- `POST /api/v1/projects/:projectId/branches/:branchId/reset` - Reset branch
- `DELETE /api/v1/projects/:projectId/branches/:branchId` - Delete branch

**Key Methods:**
- `createBranch()` - Clone schema with/without data
- `diffBranches()` - Compare schema differences
- `mergeBranch()` - Apply changes to target
- `resetBranch()` - Reset to parent state
- `cleanupExpiredBranches()` - Remove expired branches (scheduler job)

### 3. Tiered Backup/Restore (Feature C04)

**Service:** `src/services/backup.ts`
**Routes:** `src/routes/backups.ts`

Configurable backup retention based on plan.

**Retention Policies:**

| Plan | Daily | Weekly | Monthly | Manual |
|------|-------|--------|---------|--------|
| Free | 7 | 0 | 0 | 3 |
| Pro | 14 | 4 | 3 | 10 |
| Enterprise | 30 | 12 | 12 | 50 |

**API Endpoints:**
- `POST /api/v1/projects/:projectId/backups` - Create backup
- `GET /api/v1/projects/:projectId/backups` - List backups
- `GET /api/v1/projects/:projectId/backups/:backupId` - Get backup
- `POST /api/v1/projects/:projectId/backups/:backupId/restore` - Restore
- `DELETE /api/v1/projects/:projectId/backups/:backupId` - Delete
- `GET /api/v1/projects/:projectId/backups/schedule` - Get schedule
- `PUT /api/v1/projects/:projectId/backups/schedule` - Update schedule

**Key Methods:**
- `createBackup()` - Perform pg_dump backup
- `restoreBackup()` - Restore from backup (optionally to new branch)
- `upsertSchedule()` - Configure backup schedule
- `runScheduledBackups()` - Execute scheduled backups (scheduler job)
- `cleanupExpiredBackups()` - Remove expired backups (scheduler job)

### 4. Migration Automation (Feature C05)

**Service:** `src/services/migration.ts`
**Routes:** `src/routes/migrations.ts`

One-click migration from Neon, Supabase, PlanetScale, AWS RDS, and more.

**Supported Providers:**
- Neon
- Supabase (with auth/storage migration)
- PlanetScale (MySQL → PostgreSQL)
- AWS RDS
- Railway
- Render
- Heroku
- Generic PostgreSQL
- Generic MySQL

**API Endpoints:**
- `POST /api/v1/projects/:projectId/migrations/analyze` - Analyze source
- `POST /api/v1/projects/:projectId/migrations` - Start migration
- `GET /api/v1/projects/:projectId/migrations` - List migrations
- `GET /api/v1/projects/:projectId/migrations/:migrationId` - Get status
- `GET /api/v1/projects/:projectId/migrations/:migrationId/logs` - Get logs
- `POST /api/v1/projects/:projectId/migrations/:migrationId/cancel` - Cancel

**Key Methods:**
- `analyzeSource()` - Pre-migration analysis
- `startMigration()` - Begin async migration
- `runMigration()` - Execute migration (background)
- `getMigration()` / `listMigrations()` - Query status
- `cancelMigration()` - Stop running migration

### 5. Point-in-Time Recovery (Feature C06)

**Service:** `src/services/pitr.ts`
**Routes:** `src/routes/recovery.ts`

Restore to any point in time using WAL archiving.

**PITR Configuration by Plan:**

| Plan | Enabled | Retention | Interval |
|------|---------|-----------|----------|
| Free | No | - | - |
| Pro | Yes | 7 days | 15 min |
| Enterprise | Yes | 30 days | 5 min |

**API Endpoints:**
- `POST /api/v1/projects/:projectId/recovery/points` - Create recovery point
- `GET /api/v1/projects/:projectId/recovery/points` - List points
- `GET /api/v1/projects/:projectId/recovery/points/:pointId` - Get point
- `POST /api/v1/projects/:projectId/recovery/restore/:pointId` - Restore to point
- `POST /api/v1/projects/:projectId/recovery/restore-timestamp` - Restore to time
- `DELETE /api/v1/projects/:projectId/recovery/points/:pointId` - Delete point

**Key Methods:**
- `createRecoveryPoint()` - Create manual checkpoint
- `restoreToPoint()` - Restore to specific point
- `restoreToTimestamp()` - Restore to specific time
- `findNearestPoint()` - Find closest recovery point
- `cleanupExpiredPoints()` - Remove old points (scheduler job)

## Background Scheduler

**File:** `src/scheduler.ts`

Runs periodic maintenance jobs:

| Job | Default Interval | Description |
|-----|-----------------|-------------|
| pauseIdleTenants | 1 min | Scale-to-zero check |
| cleanupExpiredBranches | 5 min | Remove expired branches |
| runScheduledBackups | 1 min | Execute scheduled backups |
| cleanupExpiredBackups | 1 hour | Remove expired backups |
| cleanupExpiredRecoveryPoints | 1 hour | Remove expired PITR points |
| cleanupActivityLog | 24 hours | Prune old activity logs |

**Manual Job Execution:**
```typescript
import { scheduler } from './scheduler';
await scheduler.runOnce('pauseIdleTenants');
```

**Status Endpoint:**
- `GET /scheduler/status` - Returns running status and job list

## Database Schema

**Migration:** `src/db/migrations/005_competitive_features.sql`

Creates tables in `_vaultbrix` schema:
- `activity_logs` - Activity tracking
- `branches` - Database branches
- `backups` - Backup records
- `backup_schedules` - Backup configuration
- `migrations` - Migration tracking
- `migration_logs` - Migration progress logs
- `recovery_points` - PITR checkpoints

## Provisioner Integration

**File:** `src/services/provisioner.ts`

When a tenant is created:
1. Creates schema `tenant_{slug}`
2. Initializes Snipara context
3. Configures scale-to-zero based on plan
4. Sets up default backup schedule

## API Version

Control Plane version: `0.3.0`

## Tests

Test files located in `src/services/*.test.ts`:
- `activity.test.ts`
- `branching.test.ts`
- `backup.test.ts`
- `migration.test.ts`
- `pitr.test.ts`

Run tests: `bun test`

## Files Modified/Created

**Services:**
- `src/services/activity.ts` (created)
- `src/services/branching.ts` (created)
- `src/services/backup.ts` (created)
- `src/services/migration.ts` (created)
- `src/services/pitr.ts` (created)
- `src/services/provisioner.ts` (modified)

**Routes:**
- `src/routes/branches.ts` (created)
- `src/routes/backups.ts` (created)
- `src/routes/migrations.ts` (created)
- `src/routes/recovery.ts` (created)

**Other:**
- `src/index.ts` (modified - route registration)
- `src/scheduler.ts` (created)
- `src/types/competitive-features.ts` (created)
- `src/db/migrations/005_competitive_features.sql` (created)

## Next Steps

1. Apply SQL migration to database
2. Implement real pg_dump/pg_restore for backups
3. Add actual WAL archiving for PITR
4. Implement actual provider connections for migrations
5. Add webhook notifications for migration status
6. Add metrics/monitoring for scheduler jobs
