# Vaultbrix Tenant Schema Guide

This document explains how Vaultbrix handles multi-tenant database isolation and the common issues that arise during migrations.

## Architecture

Vaultbrix uses **schema-based tenant isolation**:

```
PostgreSQL Instance (postgres database)
│
├── public              ← Supabase system tables (auth, storage, realtime)
├── _vaultbrix          ← Vaultbrix internal (tenants, usage_logs, etc.)
├── tenant_<slug>       ← Customer application data
│   ├── User
│   ├── Account
│   ├── Session
│   └── ... (all migrated tables)
└── extensions          ← PostgreSQL extensions (pgvector, etc.)
```

## Connection String Format

Tenant applications MUST include the schema parameter:

```bash
# ✅ CORRECT - includes schema parameter
DATABASE_URL="postgresql://tenant_myapp:PASSWORD@db.vaultbrix.com:5433/postgres?sslmode=disable&schema=tenant_myapp"

# ❌ WRONG - missing schema, will connect to empty 'public' schema
DATABASE_URL="postgresql://tenant_myapp:PASSWORD@db.vaultbrix.com:5433/postgres?sslmode=disable"
```

## Port Reference

| Port | Service | Purpose |
|------|---------|---------|
| 5432 | supabase-pooler | PgBouncer connection pooling |
| 5433 | pg-direct-proxy | Direct PostgreSQL (socat proxy) |
| 6543 | supabase-pooler | Transaction mode pooling |

**Recommendation:** Use port **5433** for Prisma and direct connections.

## Migration Checklist

When migrating a customer to Vaultbrix:

### 1. Create Tenant
```bash
# Via API
curl -X POST https://api.vaultbrix.com/api/v1/projects \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name": "Customer App", "slug": "myapp"}'
```

### 2. Migrate Data
```bash
# Export from source
pg_dump -Fc source_db > backup.dump

# Import to tenant schema
pg_restore -d postgres --schema=tenant_myapp backup.dump
```

### 3. Verify Schema Location
```sql
-- Check data is in tenant schema, NOT public
SELECT schemaname, tablename
FROM pg_tables
WHERE tablename = 'User';

-- Should return:
-- tenant_myapp | User
```

### 4. Update Customer Connection String
```bash
# OLD (Supabase)
DATABASE_URL="postgresql://postgres.ref:pass@supabase.com:6543/postgres"

# NEW (Vaultbrix) - NOTE: schema parameter is REQUIRED
DATABASE_URL="postgresql://tenant_myapp:pass@db.vaultbrix.com:5433/postgres?sslmode=disable&schema=tenant_myapp"
```

### 5. Reset Tenant Password (if needed)
```sql
-- Connect to supabase-db container
docker exec supabase-db psql -U postgres -c \
  "ALTER ROLE tenant_myapp WITH PASSWORD 'new_password';"
```

## Troubleshooting

### "Authentication failed"

1. **Check password:** `ALTER ROLE tenant_<slug> WITH PASSWORD 'xxx';`
2. **Check role exists:** `SELECT rolname FROM pg_roles WHERE rolname = 'tenant_<slug>';`
3. **Check port:** Must be 5433 for direct access

### "0 rows returned" / "Table not found"

1. **Add schema parameter:** `&schema=tenant_<slug>`
2. **Verify data location:**
   ```sql
   SELECT schemaname, COUNT(*)
   FROM pg_tables
   WHERE schemaname LIKE 'tenant_%'
   GROUP BY schemaname;
   ```

### "Connection refused"

1. **Check VPS ports:** `ss -tlnp | grep 5433`
2. **Check DNS:** `dig db.vaultbrix.com`
3. **Check container:** `docker ps | grep pg-direct-proxy`

## Prisma Configuration

For Prisma projects, update `schema.prisma`:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

Both URLs should include `&schema=tenant_<slug>`.

## Security Notes

- Each tenant has a dedicated PostgreSQL role
- Roles are restricted to their own schema
- Cross-tenant queries are blocked at the role level
- Passwords are stored encrypted in `_vaultbrix.tenants.db_password_encrypted`
