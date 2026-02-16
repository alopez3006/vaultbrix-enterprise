# Custom Domain Feature Documentation

## Overview

The Custom Domain feature allows Pro and Enterprise Vaultbrix customers to use their own domain names (e.g., `api.yourdomain.com`) instead of the default `*.vaultbrix.com` subdomains. The feature includes automatic DNS verification and SSL certificate provisioning via Let's Encrypt.

## Architecture

```
User Request → Caddy (TLS) → Control Plane → PostgreSQL
                   ↓
              On-Demand TLS
                   ↓
         /internal/domains/validate
                   ↓
         custom_domains table check
```

## Database Schema

### Tables

#### `_vaultbrix.custom_domains`

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `tenant_id` | UUID | Foreign key to tenants |
| `domain` | VARCHAR(253) | The custom domain (e.g., api.example.com) |
| `target_subdomain` | VARCHAR(100) | The vaultbrix.com subdomain it replaces |
| `verification_token` | VARCHAR(64) | Token for TXT record verification |
| `verification_type` | VARCHAR(20) | Type: cname, txt, http |
| `status` | VARCHAR(30) | Domain lifecycle status |
| `ssl_status` | VARCHAR(30) | SSL certificate status |
| `ssl_expires_at` | TIMESTAMPTZ | Certificate expiration |
| `verification_attempts` | INTEGER | Number of verification attempts |
| `last_verification_at` | TIMESTAMPTZ | Last verification timestamp |
| `verification_error` | TEXT | Error message if verification failed |
| `activated_at` | TIMESTAMPTZ | When domain became active |
| `created_at` | TIMESTAMPTZ | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | Last update timestamp |

#### `_vaultbrix.domain_verification_log`

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `domain_id` | UUID | Foreign key to custom_domains |
| `verification_type` | VARCHAR(20) | Type of verification |
| `result` | VARCHAR(20) | success, failure, pending |
| `dns_records_found` | JSONB | DNS records discovered |
| `expected_record` | JSONB | Expected DNS configuration |
| `error_code` | VARCHAR(50) | Error code if failed |
| `error_message` | TEXT | Error details |
| `started_at` | TIMESTAMPTZ | Start time |
| `completed_at` | TIMESTAMPTZ | Completion time |
| `duration_ms` | INTEGER | Duration in milliseconds |

### Status Flow

```
pending_verification
        ↓
verification_in_progress
        ↓
    ┌───┴───┐
    ↓       ↓
pending_ssl  verification_failed
    ↓
ssl_provisioning
    ↓
┌───┴───┐
↓       ↓
active   ssl_failed
```

## Environment Variables

```bash
# control-plane/.env
VAULTBRIX_DOMAIN=vaultbrix.com          # Base domain for tenant subdomains
CADDY_ADMIN_URL=http://vaultbrix-caddy:2019  # Caddy admin API endpoint

# infrastructure/caddy/.env (production only)
EXOSCALE_API_KEY=xxx                   # For DNS challenge (wildcard certs)
EXOSCALE_API_SECRET=xxx                # For DNS challenge (wildcard certs)
```

## API Endpoints

### Add Custom Domain

```http
POST /api/v1/projects/:projectId/domains
Content-Type: application/json

{
  "domain": "api.yourdomain.com"
}
```

**Response:**
```json
{
  "success": true,
  "domain": {
    "id": "ca14108d-238e-4439-b6bc-a103c92d86b7",
    "tenantId": "b7b4a657-c913-419c-ab19-871e5d143406",
    "domain": "api.test-example.com",
    "targetSubdomain": "globex",
    "status": "pending_verification",
    "sslStatus": "pending",
    "verificationInstructions": {
      "domain": "api.test-example.com",
      "verificationType": "cname",
      "instructions": {
        "recordType": "CNAME",
        "recordName": "api.test-example.com",
        "recordValue": "globex.vaultbrix.com",
        "targetHost": "globex.vaultbrix.com",
        "txtRecordName": "_vaultbrix-verify.api.test-example.com",
        "txtRecordValue": "g3k6p0iw6xyjyq1172w6ce71jpj2evp9"
      },
      "estimatedPropagationTime": "5-30 minutes"
    },
    "createdAt": "2026-02-08T22:25:17.691Z",
    "activatedAt": null
  },
  "message": "Domain added. Please configure DNS records and verify."
}
```

### List Domains

```http
GET /api/v1/projects/:projectId/domains
```

**Response:**
```json
{
  "success": true,
  "domains": [...],
  "count": 1
}
```

### Verify Domain

```http
POST /api/v1/projects/:projectId/domains/:domainId/verify
```

**Response (success):**
```json
{
  "success": true,
  "verification": {
    "success": true,
    "status": "active",
    "dnsRecordsFound": [...],
    "expectedRecord": {...}
  },
  "message": "Domain verified and SSL certificate provisioned."
}
```

**Response (failure):**
```json
{
  "success": false,
  "verification": {
    "success": false,
    "status": "verification_failed",
    "dnsRecordsFound": [],
    "expectedRecord": {
      "type": "CNAME",
      "name": "api.test-example.com",
      "value": "globex.vaultbrix.com"
    },
    "errorCode": "DNS_VERIFICATION_FAILED",
    "errorMessage": "No CNAME record found for api.test-example.com"
  },
  "message": "Domain verification failed. Please check your DNS configuration."
}
```

### Delete Domain

```http
DELETE /api/v1/projects/:projectId/domains/:domainId
```

**Response:**
```json
{
  "success": true,
  "message": "Domain removed successfully"
}
```

### Internal Validation (Caddy On-Demand TLS)

```http
GET /internal/domains/validate?domain=api.example.com
```

Returns `200 OK` if domain is active, `404` otherwise.

### Internal Health Check

```http
GET /internal/health
```

**Response:**
```json
{
  "status": "healthy",
  "service": "vaultbrix-internal",
  "timestamp": "2026-02-08T22:24:51.517Z"
}
```

## DNS Requirements

Users must configure TWO DNS records:

### 1. CNAME Record
```
api.yourdomain.com → {project-slug}.vaultbrix.com
```

### 2. TXT Record (Verification)
```
_vaultbrix-verify.api.yourdomain.com → {verification-token}
```

## Plan Limits

| Plan | Custom Domains Allowed |
|------|----------------------|
| Free | 0 (not available) |
| Pro | 1 |
| Enterprise | 5 |

**Plan enforcement response (Free plan):**
```json
{
  "error": "Custom domains are not available on the free plan. Please upgrade to Pro or Enterprise."
}
```

## Service Layer

### Domain Service (`services/domains.ts`)

Key methods:

| Method | Description |
|--------|-------------|
| `addDomain(tenantId, input)` | Register new domain, check plan limits |
| `getDomain(tenantId, domainId)` | Get domain details |
| `listDomains(tenantId)` | List all domains for project |
| `verifyDomain(tenantId, domainId)` | Check DNS records, trigger SSL |
| `deleteDomain(tenantId, domainId)` | Remove domain |
| `getActiveDomainByName(domain)` | Get active domain by name (for Caddy validation) |
| `checkCNAME(domain, target)` | Verify CNAME record via DNS lookup |
| `checkTXTRecord(domain, token)` | Verify TXT record via DNS lookup |
| `provisionSSL(domainId)` | Call Caddy API for certificate |
| `refreshExpiringSSL()` | Scheduler: check expiring certs |
| `retryPendingVerifications()` | Scheduler: retry pending domains |

## Scheduler Jobs

Two background jobs handle domain maintenance (defined in `scheduler.ts`):

1. **refreshExpiringSSL** (every 24 hours)
   - Checks for SSL certificates expiring within 14 days
   - Caddy handles actual renewal via on-demand TLS

2. **retryPendingVerifications** (every 1 hour)
   - Retries verification for pending domains
   - Max 10 attempts per domain
   - Expires after 7 days

## Caddy Configuration

### Development Configuration

For local development with self-signed certificates:

```caddyfile
# infrastructure/caddy/Caddyfile (development)
{
  admin :2019
  on_demand_tls {
    ask http://host.docker.internal:4100/internal/domains/validate
  }
  local_certs
}

:80 {
  handle /health {
    respond "OK" 200
  }
  reverse_proxy host.docker.internal:4100 {
    header_up Host {host}
    header_up X-Real-IP {remote_host}
  }
}

:443 {
  tls internal

  @custom_domain {
    not host *.vaultbrix.com
    not host *.vaultbrix.com
    not host localhost
  }

  handle @custom_domain {
    reverse_proxy host.docker.internal:4100 {
      header_up Host {host}
      header_up X-Original-Host {host}
      header_up X-Custom-Domain "true"
    }
  }
}
```

### Production Configuration

For production with Let's Encrypt and Exoscale DNS:

```caddyfile
# infrastructure/caddy/Caddyfile (production)
{
  admin :2019
  on_demand_tls {
    ask http://control-plane:4100/internal/domains/validate
  }
  email admin@starbox-group.com
}

# Wildcard for vaultbrix.com tenants
*.vaultbrix.com {
  tls {
    dns exoscale {
      api_key {env.EXOSCALE_API_KEY}
      api_secret {env.EXOSCALE_API_SECRET}
    }
  }

  @subdomain {
    header_regexp subdomain Host ^([^.]+)\.vaultbrix\.io$
  }

  handle @subdomain {
    reverse_proxy control-plane:4100 {
      header_up X-Tenant-Subdomain {re.subdomain.1}
    }
  }
}

# Custom domains with on-demand TLS
:443 {
  tls {
    on_demand
  }

  @custom_domain {
    not host *.vaultbrix.com
    not host *.vaultbrix.com
  }

  handle @custom_domain {
    reverse_proxy control-plane:4100 {
      header_up X-Custom-Domain "true"
      header_up X-Original-Host {host}
    }
  }
}
```

**Note:** Production requires a custom Caddy build with the Exoscale DNS module:
```dockerfile
FROM caddy:2-builder AS builder
RUN xcaddy build --with github.com/caddy-dns/exoscale

FROM caddy:2-alpine
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
```

## Frontend Component

### CustomDomainCard

Located at: `frontend/src/components/domains/CustomDomainCard.tsx`

Features:
- Add domain form with validation
- DNS instruction display with copy buttons
- Verification button with loading state
- Status badges (pending, active, failed)
- Delete functionality with confirmation
- Plan-gating for free tier

Props:
```typescript
interface CustomDomainCardProps {
  projectId: string;
  projectSlug: string;
  planAllowsDomains?: boolean;
}
```

Usage in settings page:
```tsx
<CustomDomainCard
  projectId="acme-project-id"
  projectSlug={projectSettings.name}
  planAllowsDomains={true}
/>
```

## Error Handling

| Error | HTTP Status | Cause |
|-------|-------------|-------|
| Domain already registered | 409 | Domain exists in another project |
| Plan doesn't allow domains | 403 | Free plan user |
| Domain limit reached | 403 | Exceeded plan quota |
| Invalid domain format | 400 | Not a valid subdomain |
| Domain not found | 404 | Invalid domain ID |
| DNS verification failed | 200 | CNAME/TXT not found (returns in body) |

## Security Considerations

1. **Domain Ownership Verification**: TXT record with random 32-char token proves ownership
2. **Plan Enforcement**: Server-side check prevents bypass
3. **Soft Deletes**: Domains are marked deleted, not removed (audit trail)
4. **Audit Logging**: All domain operations logged in usage_logs
5. **Rate Limiting**: On-demand TLS has built-in rate limiting

## Verified Test Results

Tested on 2026-02-08:

| Test | Result |
|------|--------|
| Add domain (Pro plan) | ✅ Domain created with verification instructions |
| Add domain (Free plan) | ✅ Blocked with upgrade message |
| List domains | ✅ Returns domains with full details |
| Verify domain (no DNS) | ✅ Returns detailed error with expected records |
| Delete domain | ✅ Domain removed successfully |
| Internal validation (not active) | ✅ Returns 404 |
| Internal health check | ✅ Returns healthy status |

## Files Modified/Created

### Created
- `control-plane/src/db/migrations/007_custom_domains.sql`
- `control-plane/src/types/custom-domains.ts`
- `control-plane/src/services/domains.ts`
- `control-plane/src/routes/domains.ts`
- `control-plane/src/routes/internal.ts`
- `control-plane/.env`
- `frontend/src/components/domains/CustomDomainCard.tsx`
- `infrastructure/caddy/Caddyfile`
- `infrastructure/caddy/docker-compose.yml`
- `docs/features/custom-domains.md`

### Modified
- `control-plane/src/index.ts` - Route registration for domains and internal
- `control-plane/src/scheduler.ts` - Added 2 background jobs (SSL refresh, verification retry)
- `frontend/src/app/dashboard/settings/page.tsx` - Added CustomDomainCard component

## Deployment

### Local Development

1. Run database migration:
   ```bash
   docker exec supabase-db psql -U postgres -f /path/to/007_custom_domains.sql
   ```

2. Rebuild and restart control plane:
   ```bash
   cd control-plane
   docker compose build --no-cache
   docker compose up -d
   ```

3. Start Caddy:
   ```bash
   docker network create vaultbrix  # if not exists
   cd infrastructure/caddy && docker compose up -d
   ```

4. Test the endpoints:
   ```bash
   curl http://localhost:4100/internal/health
   curl http://localhost:4100/api/v1/projects/{id}/domains
   ```

### Production

1. Build custom Caddy image with Exoscale DNS module
2. Configure Exoscale API credentials
3. Run database migration
4. Deploy control-plane with new code
5. Deploy Caddy with production Caddyfile
6. Configure DNS for `acme.vaultbrix.com` to point to Caddy

## Rollback Plan

If issues occur:

1. Stop Caddy custom domain handling
2. Revert migration:
   ```sql
   DROP TABLE IF EXISTS _vaultbrix.domain_verification_log;
   DROP TABLE IF EXISTS _vaultbrix.custom_domains;
   DROP FUNCTION IF EXISTS _vaultbrix.get_domain_target;
   ```
3. Remove route registration from index.ts
4. Remove scheduler jobs from scheduler.ts
5. Deploy previous version

## Future Enhancements

1. **Apex domain support**: Currently only subdomains supported
2. **HTTP validation**: Alternative to DNS for simpler verification
3. **Domain analytics**: Track requests per custom domain
4. **Custom SSL certificates**: Allow BYO certificates
5. **Multi-region routing**: Route based on geographic location
