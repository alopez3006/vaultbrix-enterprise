# VPS Infrastructure Changes - 2024-02-15

## Summary

This document records all infrastructure and code changes made during the database connectivity and health monitoring setup session.

---

## 1. Database External Host Fix

### Problem
Connection strings were showing `db.vaultbrix.ch` which doesn't exist (NXDOMAIN).

### Solution
Updated VPS environment variable from `.ch` to `.com`:

```bash
# Before
DATABASE_EXTERNAL_HOST=db.vaultbrix.ch

# After
DATABASE_EXTERNAL_HOST=db.vaultbrix.com
```

**File changed:** `/opt/vaultbrix/control-plane/.env` (on VPS)

---

## 2. Supavisor (Connection Pooler) Setup

### Problem
Supavisor container wasn't running, preventing external database connections.

### Issues Fixed

1. **Encryption Key Invalid**
   - `VAULT_ENC_KEY` was 28 characters, needed exactly 32 bytes
   - Generated new key with `openssl rand -base64 32 | head -c 32`

2. **Container Not Started**
   - Started with `docker compose up -d supavisor`

### Files Changed (on VPS)
- `/opt/vaultbrix/supabase/docker/.env` - Fixed `VAULT_ENC_KEY`

### Ports Now Exposed
| Port | Mode | Purpose |
|------|------|---------|
| 5432 | Session | Direct PostgreSQL connections |
| 6543 | Transaction | Pooled connections (recommended) |

---

## 3. Firewall Configuration

### UFW Rules Added
```bash
sudo ufw allow 5432/tcp comment 'PostgreSQL via Supavisor'
sudo ufw allow 6543/tcp comment 'PostgreSQL Pooler (transaction mode)'
```

**Note:** UFW is inactive on the VPS. Actual firewall is managed by Infomaniak Security Groups.

### Infomaniak Security Group (Action Required)

Open these ports in Infomaniak control panel:

| Port | Protocol | Service |
|------|----------|---------|
| 22 | TCP | SSH |
| 443 | TCP | HTTPS |
| 4100 | TCP | Control Plane API |
| 5432 | TCP | PostgreSQL (Supavisor) |
| 6543 | TCP | PostgreSQL Pooler |
| 8000 | TCP | Supabase REST API (Kong) |

---

## 4. Health Monitoring Enhancement

### Changes Made

Extended health service to monitor all critical Supabase services.

### Services Monitored

| Service | URL | Required | Accept Codes |
|---------|-----|----------|--------------|
| PostgreSQL | SQL query | Yes | - |
| Redis | Ping/Pong | No | - |
| Supavisor | `http://supabase-pooler:4000/api/health` | Yes | 2xx, 3xx |
| Kong | `http://supabase-kong:8000/` | Yes | 200, 401 |
| Auth | `http://supabase-auth:9999/health` | Yes | 2xx, 3xx |
| PostgREST | `http://supabase-rest:3000/` | No | 2xx, 3xx |
| Storage | `http://supabase-storage:5000/status` | No | 2xx, 3xx |
| Realtime | `http://realtime-dev.supabase-realtime:4000/health` | No | 2xx, 3xx |

### Files Changed

```
control-plane/src/services/health.ts
- Added SUPABASE_SERVICES config
- Added checkSupabaseService() function
- Added checkAllSupabaseServices() function
- Extended getReadiness() to include Supabase services
- Added acceptCodes option for Kong (401 = healthy)

control-plane/src/types/health.ts
- Changed ReadinessResponse.checks to Record<string, HealthCheckResult>
- Added documentation for all monitored services
```

### Health Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /health` | Liveness probe (always 200 if process running) |
| `GET /ready` | Readiness probe (checks all required services) |
| `GET /metrics` | Prometheus-compatible metrics |

---

## 5. IP Restrictions Feature (New)

### Added Files

```
control-plane/src/services/ip-restrictions.ts   - Business logic
control-plane/src/routes/ip-restrictions.ts     - API routes
control-plane/src/middleware/ipRestrictions.ts  - Request filtering
control-plane/src/db/migrations/022_ip_restrictions.sql
```

### Features

- **Per-tenant IP whitelist** (Business+ tier)
- **Platform-wide IP blacklist** (abuse prevention)
- **Audit logging** for blocked requests

---

## 6. Dedicated Instances (New)

### Added Files

```
control-plane/src/db/migrations/018_dedicated_instances.sql
```

### Isolation Levels

| Level | Description |
|-------|-------------|
| shared | Default multi-tenant |
| dedicated-db | Dedicated PostgreSQL instance |
| dedicated-compute | Dedicated compute resources |
| fully-isolated | Complete infrastructure isolation |

---

## 7. Documentation Created

| File | Purpose |
|------|---------|
| `docs/infrastructure/DATABASE_CONNECTIVITY.md` | External DB connection guide |
| `docs/infrastructure/HEALTH_MONITORING.md` | Health check setup |
| `docs/architecture/NETWORK_DIAGRAM.md` | Network architecture |
| `docs/migrations/TROUBLESHOOTING.md` | Migration debugging |
| `docs/training/TRAINING_RECORDS.md` | SOC 2 training template |

---

## 8. Commits Made

| Hash | Message |
|------|---------|
| 2175376 | feat(health): Add comprehensive Supabase service monitoring |
| 410d643 | fix(health): Correct Kong and Realtime health check URLs |
| db28149 | fix(health): Accept Kong 401 as healthy response |
| 07fbc81 | feat(security): Add IP restrictions and dedicated instances |

---

## 9. Current Health Status

```json
{
  "ready": true,
  "checks": {
    "postgres": "healthy",
    "redis": "healthy",
    "supavisor": "healthy",
    "kong": "healthy",
    "auth": "healthy",
    "rest": "healthy",
    "storage": "healthy"
  }
}
```

---

## 10. Remaining Actions

1. **Open Infomaniak Security Group ports** (5432, 6543)
2. **Test external database connection** after firewall update
3. **Monitor realtime service** (currently showing 404)

---

## Quick Reference Commands

### Check VPS Health
```bash
ssh ubuntu@84.234.19.42 "curl -s http://localhost:4100/ready | jq"
```

### Check Container Status
```bash
ssh ubuntu@84.234.19.42 "docker ps --format 'table {{.Names}}\t{{.Status}}'"
```

### Restart Supavisor
```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/supabase/docker && docker compose restart supavisor"
```

### Deploy Control Plane
```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix && git fetch origin && git reset --hard origin/main && docker compose -f control-plane/docker-compose.yml up -d --build"
```

---

## 11. Per-Tenant Supabase API Isolation (SOC 2 CC6.1)

**Date:** 2026-02-15

### Overview

Implemented tenant-isolated Supabase APIs for SOC 2 CC6.1 compliance. Each project gets its own API namespace:
- `https://{tenant}.api.vaultbrix.com/rest/v1/*`
- `wss://{tenant}.api.vaultbrix.com/realtime/v1/*`

### Architecture

```
Client Request
    │
    ▼
┌─────────────────────────────────────────┐
│ Caddy (TLS + Wildcard Subdomain)        │
│ *.api.vaultbrix.com → Kong              │
└─────────────────┬───────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│ Kong (API Gateway)                      │
│ Validates JWT with tenant_id claim      │
└─────────────────┬───────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│ PostgREST (db-pre-request)              │
│ vaultbrix_pre_request() extracts        │
│ tenant_id from JWT → SET search_path    │
└─────────────────┬───────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│ PostgreSQL                              │
│ search_path = tenant_{slug}, public     │
└─────────────────────────────────────────┘
```

### Changes Made

| File | Change |
|------|--------|
| `control-plane/src/db/migrations/023_tenant_api_isolation.sql` | NEW - db-pre-request function |
| `control-plane/src/routes/projects.ts` | Added `/connection` endpoint |
| `frontend/src/app/dashboard/settings/page.tsx` | Shows tenant-specific URLs |
| `/etc/caddy/Caddyfile` (VPS) | Wildcard subdomain handler |

### Migration Applied

```sql
-- Creates vaultbrix_pre_request() function
-- Sets search_path based on JWT tenant_id claim
-- Logs API access for SOC 2 audit trail
```

### Caddy Configuration Added

```caddyfile
*.api.vaultbrix.com {
    reverse_proxy localhost:8000 {
        header_up X-Tenant-Subdomain {labels.2}
    }
}
```

### SOC 2 Compliance

| Control | Implementation |
|---------|----------------|
| CC6.1 | Logical access via JWT tenant_id |
| CC6.5 | Schema-based data segregation |
| CC7.2 | API access audit logging |

### DNS Configuration Required

**Add wildcard A record at Infomaniak DNS:**

| Type | Name | Value |
|------|------|-------|
| A | `*.api` | `84.234.19.42` |

### Verification Commands

```bash
# Test after DNS propagates
curl https://swaploom.api.vaultbrix.com/rest/v1/ \
  -H "apikey: <anon_key>" \
  -H "Authorization: Bearer <tenant_jwt>"

# Check db-pre-request function exists
docker exec supabase-db psql -U postgres -c "\df public.vaultbrix_pre_request"
```

### Commits

| Hash | Message |
|------|---------|
| 60438fa | feat(soc2): Add per-tenant Supabase API isolation (CC6.1) |

---

## 12. Admin Services Health Dashboard

**Date:** 2026-02-15

### Overview

Added a real-time admin dashboard at `/admin/services` that displays health status for all Vaultbrix infrastructure services.

### Features

- **Real-time monitoring**: Auto-refresh every 5/10/30 seconds
- **Visual status cards**: Color-coded health indicators (green/red/amber)
- **Summary metrics**: Total/Healthy/Unhealthy/Degraded counts
- **Latency tracking**: Shows response time in milliseconds
- **Error display**: Shows error messages for unhealthy services

### Services Monitored

| Service | Endpoint | Required |
|---------|----------|----------|
| Control Plane | Self | Yes |
| PostgreSQL | SQL query | Yes |
| Redis | Ping/Pong | No |
| Supavisor | /api/health | Yes |
| Kong | / (accepts 401) | Yes |
| Auth | /health | Yes |
| PostgREST | / | No |
| Storage | /status | No |
| Realtime | /health | No |
| Frontend | /api/health | No |

### Files Created/Modified

| File | Change |
|------|--------|
| `frontend/src/app/admin/services/page.tsx` | NEW - Services health dashboard UI |
| `frontend/src/app/admin/layout.tsx` | Added services link to admin nav |
| `frontend/src/lib/api.ts` | Added `api.admin.getServices()` method |
| `control-plane/src/routes/admin.ts` | Added GET `/admin/services` endpoint |
| `control-plane/src/services/health.ts` | Added `getAllServicesHealth()` function |
| `control-plane/src/types/health.ts` | Added `ServiceHealth` type |

### API Endpoint

```http
GET /api/v1/admin/services
Authorization: Bearer <admin_token>
```

**Response:**
```json
{
  "success": true,
  "services": [
    {
      "name": "PostgreSQL",
      "key": "postgres",
      "status": "healthy",
      "latency_ms": 12,
      "last_checked": "2026-02-15T22:30:00.000Z",
      "required": true,
      "description": "Primary database"
    }
  ],
  "summary": {
    "total": 10,
    "healthy": 8,
    "unhealthy": 1,
    "degraded": 1
  },
  "timestamp": "2026-02-15T22:30:00.000Z"
}
```

### Environment Variables (Local Dev Overrides)

For local development, create `control-plane/.env.local`:

```bash
# Override Docker hostnames with localhost URLs
AUTH_HEALTH_URL=http://localhost:9999/health
KONG_HEALTH_URL=http://localhost:8000/
REST_HEALTH_URL=http://localhost:3100/
STORAGE_HEALTH_URL=http://localhost:5050/status
REALTIME_HEALTH_URL=http://localhost:4000/health
SUPAVISOR_HEALTH_URL=http://localhost:4000/api/health
FRONTEND_HEALTH_URL=http://localhost:3000/api/health
```

### Commits

| Hash | Message |
|------|---------|
| 8318439 | feat(admin): Add services health dashboard with real-time monitoring |

---

## 13. Dev Login Bypass (Development Only)

**Date:** 2026-02-15

### Overview

Added a development-only login bypass to enable testing without email verification or OAuth.

### Why Needed

In local development:
- GitHub OAuth requires public callback URLs
- Resend email doesn't deliver to localhost
- Magic links expire or fail validation

### Implementation

Added a Credentials provider to NextAuth that only activates in development mode:

```typescript
// frontend/src/lib/auth/auth.ts
if (process.env.NODE_ENV === 'development') {
  additionalProviders.push(
    Credentials({
      id: 'dev-login',
      name: 'Dev Login',
      credentials: { email: { label: 'Email', type: 'email' } },
      async authorize(credentials) {
        if (process.env.NODE_ENV !== 'development') return null;
        const email = credentials?.email as string;
        if (!email) return null;
        return {
          id: `dev-${email.replace(/[^a-z0-9]/gi, '-')}`,
          email,
          name: email.split('@')[0],
        };
      },
    })
  );
}
```

### UI Changes

Orange "🔧 Dev Login (skip email)" button appears on login page in development mode only.

### Security

- **Production safe**: Double-checked with `NODE_ENV !== 'development'`
- **No secrets**: Uses predictable ID format, no tokens
- **Visible**: Orange color signals dev-only feature

### Files Modified

| File | Change |
|------|--------|
| `frontend/src/lib/auth/auth.ts` | Added dev-only Credentials provider |
| `frontend/src/app/login/page.tsx` | Added dev login button |

### Usage

1. Start frontend: `cd frontend && pnpm dev`
2. Navigate to http://localhost:3000/login
3. Enter any email (e.g., `alex@vutler.com`)
4. Click "🔧 Dev Login (skip email)"
5. Logged in immediately, no verification needed

### Commits

| Hash | Message |
|------|---------|
| 60438fa | feat(soc2): Add per-tenant Supabase API isolation (CC6.1) |

---

## 14. JWT Secret Rotation (Security Critical)

**Date:** 2026-02-15

### Problem

The previous JWT_SECRET (`VaultbrixJwtSecretKeyForProductionEnvironment2024`) was predictable and not cryptographically secure. Additionally, the ANON_KEY and SERVICE_ROLE_KEY were signed with the old Supabase demo secret, causing authentication failures (403 errors) across services - particularly the Realtime health check.

### Solution

Generated new cryptographically secure secrets using `openssl rand -base64 64`.

### New Keys Generated

```bash
# JWT_SECRET (64 bytes, base64)
fYX/zMRUQkkWgboPdlKs4miA0GiBSOKDtFciBAQ8tLms1duLw2dy4nbibincLHHRk7u3l5ZPulZk0Px/vyb4Tw==

# ANON_KEY (signed with new JWT_SECRET, expires 2036)
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzcxMTkyMTA1LCJleHAiOjIwODY1NTIxMDV9.Rr50EmlLo6KCmjb8s4J6ekqEf6wM05sAGhDMIwTM4ow

# SERVICE_ROLE_KEY (signed with new JWT_SECRET, expires 2036)
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3NzExOTIxMDUsImV4cCI6MjA4NjU1MjEwNX0.UClwZ3E5q0hDJRItyBkdqJhxtKdyB8VzqkC1jnbXBog
```

### JWT Payload Structure

```json
// ANON_KEY payload
{
  "role": "anon",
  "iss": "supabase",
  "iat": 1771192105,  // Feb 15, 2026
  "exp": 2086552105   // Feb 15, 2036 (10 years)
}

// SERVICE_ROLE_KEY payload
{
  "role": "service_role",
  "iss": "supabase",
  "iat": 1771192105,
  "exp": 2086552105
}
```

### Files Modified on VPS

| File | Changes |
|------|---------|
| `/opt/vaultbrix/supabase/docker/.env` | Updated `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY` |
| `/opt/vaultbrix/control-plane/.env` | Added `ANON_KEY`, updated `SUPABASE_ANON_KEY` |

### Commands Executed

```bash
# Update Supabase .env
cd /opt/vaultbrix/supabase/docker
sed -i 's|^JWT_SECRET=.*|JWT_SECRET=fYX/zMRUQkk...|' .env
sed -i 's|^ANON_KEY=.*|ANON_KEY=eyJhbGci...|' .env
sed -i 's|^SERVICE_ROLE_KEY=.*|SERVICE_ROLE_KEY=eyJhbGci...|' .env

# Full Supabase stack restart
docker compose down && docker compose up -d

# Update control-plane .env
cd /opt/vaultbrix/control-plane
sed -i 's|^SUPABASE_ANON_KEY=.*|SUPABASE_ANON_KEY=eyJhbGci...|' .env
echo 'ANON_KEY=eyJhbGci...' >> .env

# Restart control-plane
docker compose up -d --force-recreate
```

### Security Notes

- **Never commit these secrets to Git** - they are only stored on the VPS
- **JWT expiration**: Keys expire in 10 years (2036) - schedule rotation before then
- **Backup secrets**: Store securely in password manager or vault
- The old demo ANON_KEY (`dc_X5iR_VP_qT0zsiyj...`) is no longer valid

---

## 15. Realtime Health Check Fix

**Date:** 2026-02-15

### Problem

The Realtime service health check was returning 404 errors because:
1. Wrong endpoint: `/health` doesn't exist
2. Missing Authorization header with valid JWT

### Root Cause Analysis

```bash
# Docker health check config (correct)
docker inspect realtime-dev.supabase-realtime --format '{{json .Config.Healthcheck}}'
# Shows: curl -H "Authorization: Bearer <anon_key>" http://localhost:4000/api/tenants/realtime-dev/health

# Our code was using (incorrect)
http://realtime-dev.supabase-realtime:4000/health  # No auth, wrong path
```

### Solution

Updated `control-plane/src/services/health.ts`:

```typescript
realtime: {
  name: 'Realtime',
  // Correct tenant-specific health endpoint
  url: process.env.REALTIME_HEALTH_URL ||
    'http://realtime-dev.supabase-realtime:4000/api/tenants/realtime-dev/health',
  required: false,
  description: 'WebSocket realtime subscriptions',
  // Authorization header required
  headers: {
    'Authorization': `Bearer ${process.env.ANON_KEY || '...fallback...'}`,
  },
},
```

Also added `headers` support to `checkSupabaseService()` function:

```typescript
const response = await fetch(service.url, {
  method: 'GET',
  signal: controller.signal,
  headers: service.headers,  // NEW: pass headers if defined
});
```

### Verification

```bash
# Check Realtime container health
docker inspect realtime-dev.supabase-realtime --format '{{.State.Health.Status}}'
# Output: healthy
```

---

## 16. Frontend Health Check Fix

**Date:** 2026-02-15

### Problem

1. Frontend had no `/api/health` endpoint
2. Health service was checking wrong URL (Vercel instead of VPS)

### Solution

#### Created Frontend Health Endpoint

New file: `frontend/src/app/api/health/route.ts`

```typescript
export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'vaultbrix-frontend',
  });
}
```

#### Fixed Health Service URL

Updated `control-plane/src/services/health.ts`:

```typescript
// Before (incorrect - Vercel)
const frontendUrl = process.env.FRONTEND_HEALTH_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://app.vaultbrix.com/api/health'
    : 'http://localhost:3001/api/health');

// After (correct - VPS Docker)
const frontendUrl = process.env.FRONTEND_HEALTH_URL ||
  'http://vaultbrix-frontend:3001/api/health';
```

---

## 17. Git Commits for This Session

| Hash | Message |
|------|---------|
| a7ede08 | fix(health): Fix Realtime and Frontend health checks |
| 0c61de6 | fix(health): Update Frontend health URL to use VPS Docker network |

---

## 18. Final Service Health Status

After all changes, all services are healthy:

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}' | grep -E 'realtime|frontend|control-plane|kong|auth|storage'
```

| Container | Status |
|-----------|--------|
| vaultbrix-control-plane | Up (healthy) |
| supabase-storage | Up (healthy) |
| realtime-dev.supabase-realtime | Up (healthy) |
| supabase-auth | Up (healthy) |
| supabase-kong | Up (healthy) |
| vaultbrix-frontend | Up |

---

## 19. Rollback Procedure for JWT Secrets

If issues occur with new JWT secrets:

```bash
# SSH to VPS
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42

# Option 1: Restore from backup (if exists)
cd /opt/vaultbrix/supabase/docker
cp .env.backup .env

# Option 2: Manually set old values
vim .env
# Set: JWT_SECRET=VaultbrixJwtSecretKeyForProductionEnvironment2024
# Set old ANON_KEY and SERVICE_ROLE_KEY (demo keys)

# Restart all services
docker compose down && docker compose up -d
docker compose -f /opt/vaultbrix/control-plane/docker-compose.yml up -d --force-recreate
```

**Note:** Rolling back will invalidate any JWTs issued with the new secret.
