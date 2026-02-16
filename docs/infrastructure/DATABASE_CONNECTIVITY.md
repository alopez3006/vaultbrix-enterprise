# Database Connectivity Guide

## Overview

Vaultbrix provides external database access via **Supavisor** (connection pooler), allowing external applications like Prisma, ORMs, and database tools to connect directly to tenant databases.

## Connection Endpoints

| Port | Mode | Use Case | Connection String |
|------|------|----------|-------------------|
| **5432** | Session | Direct connections, migrations, pg_dump | `postgresql://user:pass@db.vaultbrix.com:5432/postgres` |
| **6543** | Transaction (Pooled) | Serverless, Prisma, high-concurrency | `postgresql://user:pass@db.vaultbrix.com:6543/postgres` |

### When to Use Each Port

**Port 5432 (Session Mode):**
- Database migrations
- `pg_dump` / `pg_restore`
- Long-running transactions
- Interactive `psql` sessions
- Applications that manage their own connection pooling

**Port 6543 (Transaction Mode - Recommended):**
- Serverless functions (Vercel, AWS Lambda)
- Prisma with `pgbouncer=true`
- High-concurrency web applications
- Short-lived connections

## Architecture

```
External Connections (Prisma, psql, etc.)
         │
         ├─── Port 5432 (Session) ───┐
         │                           │
         └─── Port 6543 (Pooled) ────┼──► SUPAVISOR (supabase-pooler)
                                     │         │
                                     │         ▼
                                     │    supabase-db (PostgreSQL 17)
                                     │    (internal only, not exposed)
```

## DNS Configuration

| Record | Type | Value |
|--------|------|-------|
| `db.vaultbrix.com` | A | `84.234.19.42` |

## Firewall Rules (Infomaniak)

The following ports must be open in Infomaniak's Security Groups:

| Port | Protocol | Service |
|------|----------|---------|
| 22 | TCP | SSH |
| 80 | TCP | HTTP (redirect to HTTPS) |
| 443 | TCP | HTTPS |
| 3001 | TCP | Vaultbrix Frontend |
| 4100 | TCP | Vaultbrix Control Plane API |
| 5432 | TCP | PostgreSQL via Supavisor |
| 6543 | TCP | PostgreSQL Pooler |
| 8000 | TCP | Supabase REST API (Kong) |
| 8443 | TCP | Supabase REST API (HTTPS) |

## Environment Variables

### Control Plane (.env)

```bash
# External database hostname (shown in connection strings)
DATABASE_EXTERNAL_HOST=db.vaultbrix.com

# Ports
DATABASE_EXTERNAL_PORT=5432
DATABASE_POOLER_PORT=6543
```

### Supabase Stack (.env)

```bash
# Supavisor ports
POSTGRES_PORT=5432
POOLER_PROXY_PORT_TRANSACTION=6543

# Encryption key (MUST be exactly 32 bytes)
VAULT_ENC_KEY=<32-character-key>
```

## Supavisor Configuration

Supavisor is configured in `/opt/vaultbrix/supabase/docker/volumes/pooler/pooler.exs`.

### Key Settings

| Setting | Value | Description |
|---------|-------|-------------|
| `default_pool_size` | 15 | Connections per tenant |
| `default_max_clients` | 200 | Max client connections |
| `mode_type` | transaction | Default pooling mode |

## Troubleshooting

### Connection Timeout

**Symptoms:**
- `nc -zv db.vaultbrix.com 5432` times out
- Prisma shows "Can't reach database server"

**Solutions:**
1. Check Infomaniak Security Groups for ports 5432/6543
2. Verify Supavisor is running: `docker ps | grep pooler`
3. Check UFW: `sudo ufw status` (should be inactive or allow ports)

### Supavisor Not Starting

**Check logs:**
```bash
docker logs supabase-pooler
```

**Common issues:**
- `Unknown cipher or invalid key size` → VAULT_ENC_KEY must be exactly 32 characters
- `ECONNREFUSED` → supabase-db not healthy

### Authentication Failed

**Verify tenant credentials:**
```bash
# On VPS
docker exec supabase-db psql -U postgres -c "\du tenant_*"
```

## Prisma Configuration

For Prisma with Vaultbrix, use the pooler port with `pgbouncer=true`:

```prisma
// schema.prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

```bash
# .env
DATABASE_URL="postgresql://tenant_myapp:PASSWORD@db.vaultbrix.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://tenant_myapp:PASSWORD@db.vaultbrix.com:5432/postgres"
```

## Health Monitoring

The control plane monitors Supavisor health at:
- **Endpoint:** `GET /health/ready`
- **Supavisor check:** `http://supabase-pooler:4000/api/health`

If Supavisor is unhealthy, the readiness probe will fail.

## Related Documentation

- [Migration Troubleshooting](../migrations/TROUBLESHOOTING.md)
- [Health Monitoring](./HEALTH_MONITORING.md)
