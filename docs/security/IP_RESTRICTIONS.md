# IP Restrictions System

## Overview

Vaultbrix implements a multi-layer IP restriction system for enhanced security:

1. **Platform-wide Blacklist** - Blocks known malicious IPs globally (super admin managed)
2. **Per-tenant Whitelist** - Allows Business+ tenants to restrict access to specific IPs

**SOC 2 Controls:** CC6.1 (Logical Access), CC7.2 (System Monitoring)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      REQUEST FLOW                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   Request → [Blacklist Check] → [Rate Limit] → [Auth] →        │
│                    ↓                                            │
│              Block 403                                          │
│                    ↓                                            │
│              [Whitelist Check] → API Handler                    │
│                    ↓                                            │
│              Block 403                                          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Enforcement Points

| Layer | Type | When Applied |
|-------|------|--------------|
| Control Plane Middleware | Blacklist | Early in request chain (step 6) |
| Control Plane Middleware | Whitelist | After tenant context established |
| Database Functions | Both | Can be called for direct DB connections |

### Fail-Open Design

The middleware is designed to **fail open** - if the IP restriction service encounters an error, requests are allowed through rather than blocking legitimate traffic. This prevents bugs from causing outages.

---

## Database Schema

### Tables

Located in `_vaultbrix` schema:

```sql
-- Platform-wide blocked IPs (super admin managed)
_vaultbrix.ip_blacklist
├── id (UUID, PK)
├── cidr (CIDR, NOT NULL)         -- e.g., "1.2.3.4/32" or "10.0.0.0/8"
├── reason (TEXT, NOT NULL)
├── source (TEXT)                  -- manual, automated, threat_intel, abuse_report
├── threat_type (TEXT)             -- brute_force, scraping, ddos, spam
├── status (TEXT)                  -- active, disabled, expired
├── expires_at (TIMESTAMPTZ)
├── created_by (TEXT)
├── created_at (TIMESTAMPTZ)
├── disabled_by (TEXT)
└── disabled_at (TIMESTAMPTZ)

-- Per-tenant allowed IPs (Business+ feature)
_vaultbrix.ip_whitelist
├── id (UUID, PK)
├── tenant_id (UUID, FK)
├── cidr (CIDR, NOT NULL)
├── label (TEXT)                   -- "Office Network", "CI/CD Pipeline"
├── description (TEXT)
├── status (TEXT)                  -- active, disabled
├── created_by (TEXT)
├── created_at (TIMESTAMPTZ)
├── disabled_by (TEXT)
└── disabled_at (TIMESTAMPTZ)

-- Audit log for blocked attempts
_vaultbrix.ip_access_log
├── id (UUID, PK)
├── tenant_id (UUID)               -- NULL for platform-level blocks
├── ip_address (INET)
├── action (TEXT)                  -- blocked_blacklist, blocked_no_whitelist, allowed
├── rule_id (UUID)                 -- Reference to blacklist/whitelist entry
├── connection_type (TEXT)         -- api, database, realtime
├── request_path (TEXT)
├── request_method (TEXT)
├── user_agent (TEXT)
├── timestamp (TIMESTAMPTZ)
└── metadata (JSONB)
```

### Helper Functions

```sql
-- Check if IP is in platform blacklist
_vaultbrix.is_ip_blacklisted(ip INET) RETURNS TABLE(blocked BOOLEAN, rule_id UUID, reason TEXT)

-- Check if IP is in tenant whitelist
_vaultbrix.is_ip_whitelisted(tenant_id UUID, ip INET) RETURNS TABLE(allowed BOOLEAN, rule_id UUID)

-- Check whitelist enforcement setting
_vaultbrix.is_whitelist_enabled(tenant_id UUID) RETURNS BOOLEAN

-- Maintenance functions
_vaultbrix.cleanup_expired_blacklist() RETURNS INTEGER
_vaultbrix.cleanup_old_access_logs(days INTEGER) RETURNS INTEGER
```

### Indexes

| Table | Index | Purpose |
|-------|-------|---------|
| ip_blacklist | `idx_ip_blacklist_cidr` (GIST) | Fast CIDR containment queries |
| ip_blacklist | `idx_ip_blacklist_status` | Filter by status |
| ip_whitelist | `idx_ip_whitelist_tenant_cidr` (GIST) | Fast per-tenant CIDR queries |
| ip_access_log | `idx_ip_access_log_tenant_ts` | Per-tenant log queries |
| ip_access_log | `idx_ip_access_log_ip` | IP-based log queries |

---

## API Endpoints

### Tenant Whitelist (Business+ Plan)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/projects/:projectId/ip-restrictions` | List whitelist entries and settings |
| POST | `/api/v1/projects/:projectId/ip-restrictions` | Add IP to whitelist |
| DELETE | `/api/v1/projects/:projectId/ip-restrictions/:id` | Remove from whitelist |
| PATCH | `/api/v1/projects/:projectId/ip-restrictions/settings` | Enable/disable whitelist |
| GET | `/api/v1/projects/:projectId/ip-restrictions/logs` | View access logs |
| GET | `/api/v1/projects/:projectId/ip-restrictions/my-ip` | Get client's current IP |

### Admin Blacklist (Super Admin Only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/admin/ip-blacklist` | List blacklist entries |
| POST | `/api/v1/admin/ip-blacklist` | Add to blacklist |
| GET | `/api/v1/admin/ip-blacklist/:id` | Get blacklist entry |
| DELETE | `/api/v1/admin/ip-blacklist/:id` | Remove from blacklist |
| GET | `/api/v1/admin/ip-blacklist/logs` | View global access logs |

### Request/Response Examples

**Add to Whitelist:**
```bash
curl -X POST https://api.vaultbrix.com/api/v1/projects/$PROJECT_ID/ip-restrictions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cidr": "192.168.1.0/24",
    "label": "Office Network",
    "description": "Main office IP range"
  }'
```

**Response:**
```json
{
  "success": true,
  "entry": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "cidr": "192.168.1.0/24",
    "label": "Office Network",
    "status": "active",
    "created_at": "2026-02-15T20:30:00Z"
  }
}
```

**Enable Whitelist:**
```bash
curl -X PATCH https://api.vaultbrix.com/api/v1/projects/$PROJECT_ID/ip-restrictions/settings \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"enabled": true}'
```

**Add to Blacklist (Admin):**
```bash
curl -X POST https://api.vaultbrix.com/api/v1/admin/ip-blacklist \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cidr": "1.2.3.4/32",
    "reason": "Repeated brute force attempts",
    "source": "automated",
    "threatType": "brute_force",
    "expiresAt": "2026-03-15T00:00:00Z"
  }'
```

---

## Feature Gating

IP whitelisting is a Business+ tier feature:

| Plan | Platform Blacklist | Per-tenant Whitelist |
|------|-------------------|---------------------|
| Free | Protected by | Not available |
| Starter | Protected by | Not available |
| Pro | Protected by | Not available |
| **Business** | Protected by | **Available** |
| **Enterprise** | Protected by | **Available** |

Configuration in `control-plane/src/config/enterprise.ts`:

```typescript
const PLAN_FEATURES = {
  free: { ip_allowlisting: false },
  starter: { ip_allowlisting: false },
  pro: { ip_allowlisting: false },
  business: { ip_allowlisting: true },
  enterprise: { ip_allowlisting: true },
};
```

---

## Implementation Files

| File | Purpose |
|------|---------|
| `control-plane/src/db/migrations/022_ip_restrictions.sql` | Database schema |
| `control-plane/src/services/ip-restrictions.ts` | Service layer (CRUD, validation) |
| `control-plane/src/middleware/ipRestrictions.ts` | Request middleware |
| `control-plane/src/routes/ip-restrictions.ts` | API routes |
| `control-plane/src/index.ts` | Route mounting, middleware registration |

---

## Middleware Configuration

The blacklist middleware is applied globally in `control-plane/src/index.ts`:

```typescript
// Middleware order (matters!)
app.use('*', securityHeadersMiddleware);    // 1. Security headers
app.use('*', sentryMiddleware());           // 2. Error tracking
app.use('*', requestLoggingMiddleware);     // 3. Request logging
app.use('*', corsMiddleware);               // 4. CORS
app.use('*', apiRateLimit);                 // 5. Rate limiting
app.use('*', blacklistMiddleware());        // 6. IP blacklist check
```

The whitelist middleware is applied per-route after tenant context is established.

---

## CIDR Support

Both IPv4 and IPv6 are supported using CIDR notation:

| Example | Description |
|---------|-------------|
| `192.168.1.1/32` | Single IPv4 address |
| `192.168.1.0/24` | IPv4 /24 subnet (256 addresses) |
| `10.0.0.0/8` | Large IPv4 range |
| `2001:db8::1/128` | Single IPv6 address |
| `2001:db8::/32` | IPv6 /32 subnet |

### Validation

- CIDR notation is validated before insertion
- Invalid formats return 400 error with helpful hint
- Single IPs are normalized to /32 (IPv4) or /128 (IPv6)

---

## Audit Logging

All blocked attempts are logged to `_vaultbrix.ip_access_log`:

```sql
-- View recent blocks
SELECT
  timestamp,
  ip_address,
  action,
  request_path,
  user_agent
FROM _vaultbrix.ip_access_log
WHERE action LIKE 'blocked%'
ORDER BY timestamp DESC
LIMIT 100;
```

**Logged Actions:**
- `blocked_blacklist` - IP matched platform blacklist
- `blocked_no_whitelist` - IP not in tenant's whitelist (when enabled)
- `allowed` - IP passed all checks (logged for key access events)

**Retention:**
- Access logs are retained for 90 days by default
- Use `_vaultbrix.cleanup_old_access_logs(days)` for cleanup

---

## Testing

### Manual Testing

```bash
# 1. Test blacklist API (as super admin)
curl -X POST http://localhost:4100/api/v1/admin/ip-blacklist \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"cidr": "1.2.3.4/32", "reason": "Test block"}'

# 2. Test whitelist API (as tenant owner)
curl -X POST http://localhost:4100/api/v1/projects/$PROJECT_ID/ip-restrictions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"cidr": "10.0.0.0/8", "label": "Office"}'

# 3. Enable whitelist
curl -X PATCH http://localhost:4100/api/v1/projects/$PROJECT_ID/ip-restrictions/settings \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"enabled": true}'

# 4. Get your current IP
curl http://localhost:4100/api/v1/projects/$PROJECT_ID/ip-restrictions/my-ip \
  -H "Authorization: Bearer $TOKEN"
```

### Database Testing

```sql
-- Test CIDR matching
SELECT _vaultbrix.is_ip_blacklisted('1.2.3.4'::inet);

-- Test whitelist check
SELECT _vaultbrix.is_ip_whitelisted(
  '550e8400-e29b-41d4-a716-446655440000'::uuid,
  '10.1.2.3'::inet
);

-- Verify GIST index usage
EXPLAIN ANALYZE
SELECT * FROM _vaultbrix.ip_blacklist
WHERE cidr >>= '192.168.1.100'::inet;
```

---

## Security Considerations

1. **Generic Error Messages** - Blocked IPs receive generic "Access denied" messages that don't reveal specific rules
2. **Audit Trail** - All blocked attempts logged with timestamp, path, and user agent
3. **Rate Limiting** - IP checks are fast (indexed) but are still rate-limited at the API layer
4. **Super Admin Only** - Blacklist management requires super admin role
5. **Feature Gating** - Whitelist requires Business+ plan to prevent abuse

---

## SOC 2 Compliance Mapping

| Control | Implementation |
|---------|---------------|
| CC6.1 (Logical Access) | IP whitelisting restricts access to authorized networks |
| CC6.3 (Role-based Access) | Blacklist managed by super admins only |
| CC7.2 (Monitoring) | All blocked attempts logged with full context |
| CC7.4 (Incident Response) | Blacklist enables rapid blocking of threats |

---

## Migration

**Migration file:** `022_ip_restrictions.sql`

Apply with:
```bash
# Local dev
docker exec -i supabase-db psql -U postgres -d postgres \
  < control-plane/src/db/migrations/022_ip_restrictions.sql

# Production
ssh ubuntu@84.234.19.42 "docker exec -i supabase-db psql -U postgres -d postgres \
  < /opt/vaultbrix/control-plane/src/db/migrations/022_ip_restrictions.sql"
```

---

## Related Documentation

- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md) - Full SOC 2 controls
- [ACCESS_REVIEWS.md](ACCESS_REVIEWS.md) - Access review procedures
- [ENTERPRISE.md](../ENTERPRISE.md) - Enterprise features overview

---

## Changelog

| Date | Change |
|------|--------|
| 2026-02-15 | Initial implementation - blacklist, whitelist, middleware, audit logging |
