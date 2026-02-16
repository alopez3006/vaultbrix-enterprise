# Swaploom Migration Plan

**Source:** Supabase (hosted)
**Target:** Vaultbrix tenant schema
**Date:** 2026-02-12

## Overview

Swaploom uses a **hybrid architecture**:
- **Database:** Supabase PostgreSQL → Migrate to Vaultbrix
- **Storage:** Cloudflare R2 (S3-compatible) → Keep as-is

This migration is **database-only**. File storage remains in Cloudflare R2.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BEFORE MIGRATION                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────┐         ┌──────────────────┐             │
│  │    Supabase      │         │  Cloudflare R2   │             │
│  │    PostgreSQL    │         │  (Images/Files)  │             │
│  │                  │         │                  │             │
│  │  - public.*      │         │  - bucket: xyz   │             │
│  │  - auth.users    │         │  - images/       │             │
│  │  - storage.*     │  ────── │  - uploads/      │             │
│  └──────────────────┘   refs  └──────────────────┘             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                        AFTER MIGRATION                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────┐         ┌──────────────────┐             │
│  │    Vaultbrix     │         │  Cloudflare R2   │             │
│  │    PostgreSQL    │         │  (Images/Files)  │             │
│  │                  │         │                  │             │
│  │  tenant_swaploom │         │  - bucket: xyz   │             │
│  │  - public.*      │         │  - images/       │             │
│  │  - auth.users    │  ────── │  - uploads/      │             │
│  └──────────────────┘   refs  └──────────────────┘             │
│                                                                 │
│  Storage URLs remain unchanged (R2 public URLs)                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Migration Checklist

### Pre-Migration

- [ ] Export Supabase connection string
- [ ] Verify R2 bucket access credentials
- [ ] Document all tables referencing R2 URLs (image columns)
- [ ] Create Vaultbrix tenant: `swaploom`
- [ ] Test R2 connectivity from new environment

### Migration Settings

| Setting | Value | Notes |
|---------|-------|-------|
| Provider | `supabase` | Auto-detected |
| Migrate Storage | ❌ **Unchecked** | Files stay in R2 |
| Migrate Auth Users | ✅ Checked | Migrate user accounts |
| Migrate RLS Policies | ✅ Checked | Preserve security |
| Target Schema | `tenant_swaploom` | Auto-created |

### Post-Migration

- [ ] Verify all tables migrated
- [ ] Test image URLs still resolve (R2 public URLs)
- [ ] Update application connection strings
- [ ] Test authentication flow
- [ ] Switch DNS/traffic to Vaultbrix

---

## R2 Configuration (Keep As-Is)

Swaploom's R2 configuration should remain unchanged. The application connects directly to R2.

### Environment Variables (Application)

```bash
# Cloudflare R2 (keep existing values)
R2_ACCOUNT_ID=<cloudflare-account-id>
R2_ACCESS_KEY_ID=<r2-access-key>
R2_SECRET_ACCESS_KEY=<r2-secret>
R2_BUCKET_NAME=swaploom-storage
R2_PUBLIC_URL=https://pub-xxx.r2.dev

# Vaultbrix Database (update these)
DATABASE_URL=postgresql://postgres.[tenant]:[password]@db.vaultbrix.com:5432/postgres
SUPABASE_URL=https://db.vaultbrix.com
SUPABASE_ANON_KEY=<vaultbrix-anon-key>
```

### Image URL Format

R2 URLs in the database remain unchanged:
```
https://pub-xxx.r2.dev/images/product-123.jpg
```

No migration of actual files required.

---

## Database Tables with R2 References

Identify columns storing R2 URLs (typically `TEXT` or `VARCHAR`):

```sql
-- Find columns likely containing image URLs
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (column_name LIKE '%image%'
       OR column_name LIKE '%url%'
       OR column_name LIKE '%photo%'
       OR column_name LIKE '%avatar%'
       OR column_name LIKE '%file%');
```

Common patterns:
- `products.image_url` → R2 URL
- `users.avatar_url` → R2 URL
- `uploads.file_path` → R2 URL

**These values migrate as-is** (plain text URLs).

---

## Migration Steps

### 1. Analyze Source (Vaultbrix Dashboard)

```
Dashboard → Migrations → New Migration
Provider: Supabase
Connection String: postgresql://postgres:[password]@db.xxx.supabase.co:5432/postgres
```

Click **Analyze** to see:
- Tables to migrate
- Row counts
- Excluded internal schemas (realtime, supabase_migrations, etc.)

### 2. Configure Migration

**Important Settings:**

| Option | Setting | Reason |
|--------|---------|--------|
| Migrate Storage | ❌ OFF | Files are in R2, not Supabase Storage |
| Migrate Auth | ✅ ON | Migrate user accounts |
| Migrate RLS | ✅ ON | Keep security policies |

### 3. Execute Migration

Click **Start Migration**. Monitor progress:
- Schema creation
- Type migration (enums)
- Table creation
- Data copy
- Index recreation
- RLS policy migration

### 4. Verify

```sql
-- Check tables exist in tenant schema
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'tenant_swaploom';

-- Verify row counts match
SELECT
  (SELECT COUNT(*) FROM tenant_swaploom.products) as new_count,
  -- Compare with source count from analysis
```

### 5. Update Application

Update connection strings in swaploom application:

```diff
- DATABASE_URL=postgresql://postgres:[pwd]@db.xxx.supabase.co:5432/postgres
+ DATABASE_URL=postgresql://postgres.[tenant]:[pwd]@db.vaultbrix.com:5432/postgres

- SUPABASE_URL=https://xxx.supabase.co
+ SUPABASE_URL=https://db.vaultbrix.com

# R2 stays the same
R2_PUBLIC_URL=https://pub-xxx.r2.dev
```

---

## Rollback Plan

If migration fails:

1. **Database:** Original Supabase instance is untouched (read-only during migration)
2. **Storage:** R2 was never modified
3. **Action:** Revert application connection strings to Supabase

---

## Future: Optional R2 → Swiss Storage Migration

If data sovereignty requires moving files to Swiss infrastructure:

### Option A: Infomaniak Synology (Swiss NAS)
- S3-compatible via MinIO
- ~€10-15/month base
- WebDAV/SMB access

### Option B: Exoscale SOS (Swiss Object Storage)
- Native S3 API
- CH-GVA-2 region (Geneva)
- ~€0.02/GB/month

### Migration Tool
```bash
# Using rclone to copy R2 → Swiss storage
rclone config
# Configure: r2 (source), exoscale (destination)

rclone sync r2:swaploom-storage exoscale:swaploom-storage --progress
```

**Note:** This would require updating all R2 URLs in the database to new Swiss storage URLs.

---

## Timeline

| Phase | Duration | Description |
|-------|----------|-------------|
| Analysis | 5 min | Analyze source database |
| Migration | ~10-30 min | Depends on data size |
| Verification | 15 min | Test queries and counts |
| App Update | 30 min | Update connection strings |
| DNS Switch | 5 min | Point traffic to Vaultbrix |
| **Total** | ~1-2 hours | Full migration |

---

## Support

If issues occur during migration:
- Check [DEBUG_LOG_2026-02-12.md](../DEBUG_LOG_2026-02-12.md) for common errors
- Internal schemas are automatically excluded
- Contact support for tenant-specific issues
