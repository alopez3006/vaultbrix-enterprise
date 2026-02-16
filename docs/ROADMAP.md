# Vaultbrix Roadmap

This document tracks planned features and their implementation status.

---

## Planned Features

### 1. Status Page (status.vaultbrix.com)

**Priority:** High
**Status:** Planned
**Estimated Effort:** ~18 hours

Create a public status page similar to Resend's, with full admin panel for incident management.

#### Architecture

- **Deployment:** Separate Next.js app on Vercel (isolated from VPS)
- **Why Vercel:** Free tier, global CDN, 99.99% uptime SLA, stays up even if VPS is down

#### Services to Monitor

| Service Group | Components | Check Method |
|---------------|------------|--------------|
| **Database** | PostgreSQL, Connection Pooling | SQL query `SELECT 1` |
| **API** | Control Plane, PostgREST | HTTP GET `/health` |
| **Authentication** | GoTrue | HTTP GET `/auth/v1/health` |
| **Storage** | S3-compatible | HTTP HEAD bucket |
| **AI Context** | Snipara MCP | HTTP GET `/mcp/health` |
| **Dashboard** | Frontend app | HTTP GET `/` |
| **Website** | Landing page | HTTP GET `/` |

#### Key Features

- Overall status indicator ("All Systems Operational")
- Service groups with individual status and 90-day uptime bars
- Incident timeline with severity, duration, affected components
- Email subscription for status updates
- Admin panel for incident management

#### Implementation Phases

1. **Database Schema** - `control-plane/src/db/migrations/008_system_status.sql`
   - Tables: status_services, status_checks, status_incidents, status_incident_updates, status_subscriptions

2. **Status Service** - `control-plane/src/services/status.ts`
   - Health check logic, uptime calculations, incident management

3. **Scheduler Jobs** - `control-plane/src/scheduler.ts`
   - Every 2 min: run health checks
   - Daily: cleanup old check data (90-day retention)

4. **API Routes** - `control-plane/src/routes/status.ts`
   - Public: GET /status, GET /services, GET /incidents, POST /subscribe
   - Admin: POST/PATCH/DELETE incidents, manage subscribers

5. **Frontend App** - `status/` directory
   - Next.js with shadcn/ui, dark theme
   - Components: StatusHeader, OverallStatus, ServiceGroup, UptimeBar, IncidentCard

6. **Vercel Deployment**
   - Link to vaultbrix repo, set root to `status/`
   - DNS: CNAME status.vaultbrix.com → cname.vercel-dns.com

7. **Email Notifications**
   - Resend integration for incident alerts
   - Templates: incident-created, incident-updated, incident-resolved

#### UI Design

```
┌─────────────────────────────────────────────────────┐
│  [Logo] Vaultbrix Status    [Subscribe] [Report]    │
├─────────────────────────────────────────────────────┤
│  ✓ All Systems Operational                          │
│    We're not aware of any issues                    │
├─────────────────────────────────────────────────────┤
│  Database                              99.99%       │
│  ████████████████████████████████████ [90 bars]     │
│    └ PostgreSQL                        ✓            │
│    └ Connection Pooling                ✓            │
│                                                     │
│  API                                   99.95%       │
│  ████████████████████████████████████ [90 bars]     │
│    └ Control Plane                     ✓            │
│    └ PostgREST                         ✓            │
├─────────────────────────────────────────────────────┤
│  Past Incidents                    [View history →] │
│  Feb 8, 2026 - Database Performance Issues RESOLVED │
└─────────────────────────────────────────────────────┘
```

#### Color Scheme

| Status | Color | Hex |
|--------|-------|-----|
| Operational | Emerald | #10b981 |
| Degraded | Yellow | #eab308 |
| Partial Outage | Orange | #f97316 |
| Major Outage | Red | #dc2626 |
| Maintenance | Blue | #3b82f6 |

---

### 2. Database Migration Tool

**Priority:** High
**Status:** ✅ Complete
**Completed:** Feb 2026

One-click migration from other database providers to Vaultbrix.

#### Supported Providers

| Provider | Connection Type | Status |
|----------|-----------------|--------|
| Supabase | PostgreSQL | ✅ Complete |
| Neon | PostgreSQL | ✅ Complete |
| PlanetScale | MySQL | ✅ Complete |
| AWS RDS | PostgreSQL/MySQL | ✅ Complete |
| Railway | PostgreSQL | ✅ Complete |
| Render | PostgreSQL | ✅ Complete |
| Heroku | PostgreSQL | ✅ Complete |
| Generic PostgreSQL | Direct connection | ✅ Complete |
| Generic MySQL | Direct connection | ✅ Complete |

#### Implementation Summary

**Backend** (`control-plane/src/services/migration.ts` - 700+ lines):
- Real PostgreSQL analyzer using `postgres.js` and `information_schema`
- Real MySQL analyzer using `mysql2/promise`
- AES-256-GCM encryption for connection strings (`control-plane/src/lib/crypto.ts`)
- Batch data streaming (1000 rows per batch)
- MySQL-to-PostgreSQL type conversion

**Frontend** (`frontend/src/app/dashboard/migrations/page.tsx` - 753 lines):
- 4-step migration wizard UI
- Provider selection with logos
- Connection string input with password toggle
- Real-time progress tracking
- Migration history

**API Routes** (`control-plane/src/routes/migrations.ts`):
- `POST /analyze` - Analyze source database
- `POST /` - Start migration
- `GET /` - List migrations
- `GET /:id` - Get migration status
- `POST /:id/cancel` - Cancel migration

#### Files Modified

| File | Description |
|------|-------------|
| `control-plane/src/lib/crypto.ts` | NEW: AES-256-GCM encryption utility |
| `control-plane/src/services/migration.ts` | Real database connectors |
| `control-plane/src/config/env.ts` | Added MIGRATION_ENCRYPTION_KEY |
| `control-plane/package.json` | Added mysql2 dependency |

#### MySQL → PostgreSQL Type Mapping

| MySQL | PostgreSQL |
|-------|------------|
| INT, MEDIUMINT | INTEGER |
| TINYINT | SMALLINT (BOOLEAN if precision=1) |
| BIGINT | BIGINT |
| FLOAT | REAL |
| DOUBLE | DOUBLE PRECISION |
| DECIMAL | NUMERIC |
| VARCHAR | VARCHAR |
| TEXT, MEDIUMTEXT, LONGTEXT | TEXT |
| BLOB, MEDIUMBLOB, LONGBLOB | BYTEA |
| DATETIME, TIMESTAMP | TIMESTAMPTZ |
| JSON | JSONB |
| ENUM | TEXT |
| SET | TEXT[] |

#### Environment Variables

```env
MIGRATION_ENCRYPTION_KEY=<32-byte-hex>  # openssl rand -hex 32
```

#### Remaining Enhancements (Future)

- [ ] Resume capability for interrupted migrations
- [ ] Supabase Auth user migration
- [ ] Storage bucket/file migration
- [ ] SSH tunnel support for private databases

---

### 3. Changelog Page

**Priority:** Medium
**Status:** Planned
**Estimated Effort:** ~2 hours

Public changelog at `/changelog` showing version history and updates.

#### Options

1. **GitHub Releases Integration**
   - Fetch from GitHub API
   - Render markdown release notes
   - Auto-update on new releases

2. **Manual Markdown Page**
   - Static page in Next.js
   - Update with each deployment

3. **Headless CMS**
   - Notion, Contentlayer, or MDX files
   - More flexible formatting

#### Recommended Approach

Use MDX files in `frontend/src/content/changelog/` for simplicity:

```
frontend/src/content/changelog/
├── 2026-02-09-phase3.mdx
├── 2026-02-08-billing.mdx
└── 2026-02-07-launch.mdx
```

---

### 4. Discord Community

**Priority:** Medium
**Status:** Planned
**Estimated Effort:** ~1 hour

Set up Discord server for community support and feedback.

#### Structure

- `#announcements` - Release notes, status updates
- `#general` - Community discussion
- `#support` - Technical help
- `#feature-requests` - User suggestions
- `#showcase` - Projects built with Vaultbrix

#### Integration Tasks

1. Create Discord server with appropriate channels
2. Update links in:
   - `frontend/src/app/docs/page.tsx` (line 774-782)
   - `frontend/src/app/support/page.tsx` (line 140-162)
   - Footer component
3. Optional: Discord webhook for status alerts

---

### 5. Transactional Email Notifications (Resend Extension)

**Priority:** Medium
**Status:** Complete (bucket pending)
**Estimated Effort:** ~6 hours (done)

Extend Resend integration to send transactional emails for important user actions in the dashboard.

#### Email Triggers

| Event | When | Template | Status |
|-------|------|----------|--------|
| **Project Created** | User creates a new database project | `project-created` | Done |
| **Project Deleted** | User deletes a project | `project-deleted` | Done |
| **Team Invitation** | User invites team member | `team-invitation` | Done |
| **Bucket Created** | User creates a new storage bucket | `bucket-created` | Planned |
| **API Key Generated** | User generates new API keys | `api-key-generated` | Done |
| **Backup Completed** | Automated backup finishes | `backup-completed` | Done |
| **Plan Upgraded** | User upgrades subscription | `plan-upgraded` | Done |
| **Usage Alert** | User reaches 80% of plan limits | `usage-alert` | Done |

#### Implementation

1. **Email Templates** - `control-plane/src/services/email.ts`
   - Inline HTML templates with Vaultbrix dark theme branding
   - Consistent header/footer with logo and links
   - Status: Done (6 templates)

2. **Email Service** - `control-plane/src/services/email.ts`
   - Resend SDK integration
   - Direct sending (async, non-blocking)
   - Template rendering with dynamic data
   - Status: Done

3. **Event Hooks** - Trigger emails from existing service methods
   - `provisioner.ts` → project events - Done
   - `storage.ts` → bucket events - Planned
   - `billing.ts` → subscription events - Done
   - `backup.ts` → backup events - Done

4. **Settings API** - `control-plane/src/routes/settings.ts`
   - GET/PATCH `/api/v1/settings/email` - Done
   - Preferences stored in tenant metadata JSONB

#### Email Design

- Dark theme matching dashboard aesthetic
- Clear subject lines: "[Vaultbrix] Your new project is ready"
- Action buttons linking back to dashboard
- Usage alert with visual progress bar

#### User Preferences

- Settings page at `/dashboard/settings` → Notifications tab - Done
- Toggle switches for each email type - Done
- Security emails (API key generated) always enabled - Done
- Preferences stored per-project in tenant metadata

---

## Completed Features

### Transactional Email Notifications (v2) - Feb 2026

**Implementation Summary:**

Extended Resend integration to send transactional emails for important user actions. Includes user preferences UI for controlling which emails to receive.

#### Files Modified

| File | Changes |
|------|---------|
| `control-plane/src/services/email.ts` | Core email service with 7 templates (projectCreated, projectDeleted, teamInvitation, planUpgraded, apiKeyGenerated, backupCompleted, usageAlert). Dark theme HTML templates with Vaultbrix branding. |
| `control-plane/src/services/provisioner.ts` | Added email hooks for project created/deleted events |
| `control-plane/src/services/billing.ts` | Added `sendPlanUpgraded()` call, `checkAndSendUsageAlerts()` for 80% threshold, `checkAllUsageAlerts()` for scheduler |
| `control-plane/src/services/backup.ts` | Added email notification after successful backup completion |
| `control-plane/src/routes/settings.ts` | New settings API route for email preferences (GET/PATCH `/api/v1/settings/email`) |
| `control-plane/src/index.ts` | Registered settings router at `/api/v1/settings` |
| `frontend/src/components/ui/switch.tsx` | New Switch toggle component |
| `frontend/src/app/dashboard/settings/page.tsx` | Added Notifications tab with email preference toggles |

#### Architecture Decisions

1. **Non-blocking emails**: All email sends are wrapped in try/catch and don't block the main operation if they fail
2. **JSONB metadata storage**: Email preferences stored in tenant `metadata` column to avoid schema migration
3. **24-hour cooldown**: Usage alerts track `last_usage_alerts` timestamps to prevent spam (one alert per resource type per day)
4. **Security emails always on**: API key generation emails cannot be disabled (security requirement)
5. **80% threshold**: Usage alerts trigger at 80% of plan limits for proactive notification

#### Email Templates

| Template | Trigger | Data |
|----------|---------|------|
| `projectCreated` | `provisioner.createTenant()` | projectName, slug, plan |
| `projectDeleted` | `provisioner.deleteTenant()` | projectName, slug |
| `teamInvitation` | `usersService.inviteUser()` | projectName, inviterName, role, inviteUrl |
| `planUpgraded` | `billing.upgradePlan()` | projectName, oldPlan, newPlan |
| `apiKeyGenerated` | API key routes | projectName, keyType, keyPreview |
| `backupCompleted` | `backupService.createBackup()` | projectName, backupType, size, retention |
| `usageAlert` | `billing.checkAndSendUsageAlerts()` | projectName, resourceType, usage, limit, percent |

#### API Endpoints

```
GET  /api/v1/settings/email  → Get email preferences
PATCH /api/v1/settings/email → Update email preferences
```

**Request body (PATCH):**
```json
{
  "project_created": true,
  "project_deleted": true,
  "backup_completed": true,
  "plan_upgraded": true,
  "usage_alerts": true
}
```

#### Dependencies

- `resend` package (already installed)
- `RESEND_API_KEY` environment variable required

---

---

### Production Readiness Audit - Feb 2026

**Implementation Summary:**

Comprehensive audit to wire up all mock/hardcoded data with real backend APIs.

#### Phase 1: Billing Integration (Complete)

| Component | Before | After |
|-----------|--------|-------|
| Pricing tiers | Hardcoded in frontend | Stripe LIVE products |
| Checkout | Non-functional buttons | Stripe Checkout redirect |
| Billing Portal | Disabled | Stripe Customer Portal |
| Usage display | Mock percentages | Real API data |

**Stripe LIVE Products Created:**
- Starter: €39/mo (`price_1Sz2DzDjq86zxrgGDoFXXjOq`)
- Pro: €79/mo (`price_1Sz2EFDjq86zxrgGJmwQIyjG`)
- Business: €149/mo (`price_1Sz2EbDjq86zxrgG6czR4S9U`)

**Files Modified:**
- `frontend/src/lib/api.ts` - Added billing API methods
- `frontend/src/hooks/useApi.ts` - Added `useBilling` hook
- `frontend/src/app/dashboard/billing/page.tsx` - Wired to real APIs
- `control-plane/src/services/billing.ts` - Fixed tier pricing

#### Phase 2: Dashboard & AI Context (Complete)

| Component | Before | After |
|-----------|--------|-------|
| Dashboard KPIs | Hardcoded zeros | Real usage API |
| AI Context stats | Hardcoded zeros | Snipara integration |
| Schema preview | Static placeholder | Dynamic from tables |
| Memory entries | Hardcoded count | Real Snipara data |

**Files Modified:**
- `frontend/src/app/dashboard/page.tsx` - Wired KPIs to usage API
- `frontend/src/app/dashboard/ai-context/page.tsx` - Wired to database/billing APIs

#### Phase 3: Infrastructure (Complete)

| Component | Before | After |
|-----------|--------|-------|
| Email invitations | Commented out | Resend integration |
| Backup system | Placeholder simulation | Real pg_dump |
| Restore system | Not implemented | Real psql restore |

**Files Modified:**
- `control-plane/src/services/users.ts` - Enabled email invitations
- `control-plane/src/services/email.ts` - Added team invitation template
- `control-plane/src/services/backup.ts` - Real pg_dump/psql integration

**Commits:**
- `f120d68` - Billing integration complete
- `02cd797` - Phase 3 (Email + Backup)

#### Remaining Tasks

| Phase | Task | Status |
|-------|------|--------|
| Phase 4 | Database Migration real connectors | ✅ Complete |
| Phase 4 | Migration wizard UI | ✅ Complete |
| Phase 5 | Discord community setup | Planned |
| Phase 5 | Status page deployment | Planned |
| Phase 5 | Changelog page | Planned |

---

---

## SOC 2 Compliance Roadmap

**Priority:** High
**Status:** In Progress (~85% complete)
**Reference:** [docs/SOC2_COMPLIANCE.md](SOC2_COMPLIANCE.md)

### Completed (Feb 2026)

| Item | Control | Evidence |
|------|---------|----------|
| Privacy Policy | P1.1 | `docs/policies/PRIVACY_POLICY.md` |
| SLA Document | A1.1 | `docs/policies/SLA.md` |
| Data Processing Agreement | P4.1 | `docs/policies/DATA_PROCESSING_AGREEMENT.md` |
| Business Continuity Plan | CC9.2 | `docs/policies/BUSINESS_CONTINUITY_PLAN.md` |
| Data Retention Policy | C1.2, P5.1 | `docs/policies/DATA_RETENTION_POLICY.md` |
| Encryption at Rest Config | CC6.7 | `docs/security/ENCRYPTION_AT_REST.md` |
| pgcrypto Migration | CC6.7 | `migrations/010_enable_pgcrypto.sql` |
| Cookie Consent Banner | P2.1 | `components/CookieConsent.tsx` |
| pgcrypto Production Deployment | CC6.7 | Deployed 2026-02-11 |

### This Month

| # | Item | SOC 2 Control | Owner | Target |
|---|------|---------------|-------|--------|
| 1 | Document monitoring procedures & thresholds | CC4.1 | DevOps | Feb 2026 |
| 3 | Create vendor assessment checklist | CC9.1 | Admin | Feb 2026 |
| 4 | Create access review procedure | CC6.4 | Admin | Feb 2026 |

### This Quarter (Q1 2026)

| # | Item | SOC 2 Control | Owner | Target |
|---|------|---------------|-------|--------|
| 5 | Schedule penetration test | CC7.1 | Security | Mar 2026 |
| 6 | Define capacity planning document | A1.2 | DevOps | Mar 2026 |
| 7 | Implement security training program | CC1.4 | Admin | Mar 2026 |
| 8 | Conduct vendor assessments | CC9.1 | Admin | Mar 2026 |
| 9 | First incident response drill | CC7.4 | All | Mar 2026 |
| 10 | First quarterly access review | CC6.4 | Admin | Mar 2026 |
| 11 | Execute penetration test | CC7.1 | Security | Apr 2026 |

### Future

| Item | SOC 2 Control | Notes |
|------|---------------|-------|
| Implement automated data purging | C1.2 | Scheduled jobs for retention |
| Create automated DSAR workflow | P8.1 | Data Subject Access Requests |
| Code of Conduct document | CC1.1 | Low priority |
| Security training records system | CC1.4 | Track completion |

---

## Future Ideas

### Infomaniak DNS API Integration

**Priority:** Low (defer until multi-region)
**Status:** Deferred
**Trigger:** When deploying second region (Frankfurt) or per-customer dedicated IPs

**Current Approach:**
- Wildcard DNS (`*.vaultbrix.com`) handles all project subdomains
- Caddy routes requests based on subdomain
- No API integration needed for single-region deployment

**When to Implement:**
1. Multi-region deployment (Geneva + Frankfurt)
2. Per-customer dedicated IP addresses
3. Geo-routing or DNS-based failover requirements
4. Enterprise compliance requiring isolated DNS entries

**Implementation Sketch:**

```typescript
// control-plane/src/services/infomaniak-dns.ts
export class InfomaniakDNSService {
  private apiToken: string;
  private zoneId: string; // vaultbrix.com zone

  async createRecord(subdomain: string, ip: string, region: string) {
    // POST https://api.infomaniak.com/1/domain/{zoneId}/dns/record
  }

  async deleteRecord(subdomain: string) {
    // DELETE record by ID
  }

  async updateRecord(subdomain: string, newIp: string) {
    // Update existing record
  }
}
```

**Required Environment Variables:**
```env
INFOMANIAK_API_TOKEN=xxx
INFOMANIAK_ZONE_ID=123456
```

**Integration Points:**
- `provisioner.createTenant()` - Create DNS record on project creation
- `provisioner.deleteTenant()` - Remove DNS record on project deletion
- Region migration - Update DNS to point to new region

**Decision:** Keep current wildcard approach until multi-region is needed. Simpler, faster project creation, zero maintenance.

---

### Shared Valkey (Redis) Instance

**Priority:** Medium
**Status:** Planned
**Estimated Effort:** ~2 hours

Deploy a self-hosted Valkey instance on Infomaniak VPS with TLS for secure external access from all projects (Vaultbrix, Railway, Vercel).

#### Why Valkey

- Linux Foundation fork of Redis (fully OSS, BSD license)
- 100% Redis-compatible with `ioredis` client
- Backed by AWS, Google, Oracle - safe long-term choice
- Replaces Upstash (limited free tier)

#### Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Vaultbrix      │     │  Railway Apps   │     │  Vercel Apps    │
│  Control Plane  │     │                 │     │                 │
└────────┬────────┘     └────────┬────────┘     └────────┬────────┘
         │                       │                       │
         │              rediss://:password@84.234.19.42:6379
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │  Valkey + TLS           │
                    │  Infomaniak VPS         │
                    │  84.234.19.42:6379      │
                    └─────────────────────────┘
```

#### Implementation Steps

**1. Generate TLS Certificates**

```bash
# On VPS
mkdir -p /opt/valkey/certs && cd /opt/valkey/certs

# Generate CA
openssl genrsa -out ca.key 4096
openssl req -x509 -new -nodes -key ca.key -sha256 -days 3650 \
  -out ca.crt -subj "/CN=Valkey CA"

# Generate server cert
openssl genrsa -out server.key 2048
openssl req -new -key server.key -out server.csr \
  -subj "/CN=84.234.19.42"

# Create extension file for SAN
cat > server.ext << EOF
authorityKeyIdentifier=keyid,issuer
basicConstraints=CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = IP:84.234.19.42
EOF

# Sign server cert
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key \
  -CAcreateserial -out server.crt -days 825 -sha256 -extfile server.ext

# Set permissions
chmod 600 *.key
chmod 644 *.crt
```

**2. Docker Compose**

```yaml
# /opt/valkey/docker-compose.yml
services:
  valkey:
    image: valkey/valkey:8-alpine
    container_name: valkey
    ports:
      - "6379:6379"
    volumes:
      - valkey_data:/data
      - ./certs:/certs:ro
    command: >
      valkey-server
      --requirepass ${VALKEY_PASSWORD}
      --tls-port 6379
      --port 0
      --tls-cert-file /certs/server.crt
      --tls-key-file /certs/server.key
      --tls-ca-cert-file /certs/ca.crt
      --tls-auth-clients no
      --appendonly yes
      --maxmemory 256mb
      --maxmemory-policy allkeys-lru
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "valkey-cli", "--tls", "--cert", "/certs/server.crt", "--key", "/certs/server.key", "--cacert", "/certs/ca.crt", "-a", "${VALKEY_PASSWORD}", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3

volumes:
  valkey_data:
```

**3. Environment File**

```bash
# /opt/valkey/.env
VALKEY_PASSWORD=<generate with: openssl rand -base64 32>
```

**4. Deploy**

```bash
cd /opt/valkey
docker compose up -d
docker compose logs -f valkey
```

**5. Firewall**

```bash
sudo ufw allow 6379/tcp
```

#### Connection String (All Projects)

```env
REDIS_URL=rediss://:YOUR_PASSWORD@84.234.19.42:6379
```

Note: `rediss://` (with double 's') enables TLS in ioredis.

#### Client Configuration

The existing `ioredis` client in `control-plane/src/lib/redis.ts` automatically handles TLS when using `rediss://` protocol. No code changes required.

For self-signed certs, add to connection options if needed:

```typescript
new Redis(redisUrl, {
  tls: {
    rejectUnauthorized: false, // Only if using self-signed
  },
});
```

#### Security Measures

| Measure | Status |
|---------|--------|
| TLS encryption | Required |
| Password authentication | Required |
| Self-signed CA | Acceptable for internal use |
| `--tls-auth-clients no` | Allows password-only auth |

#### Resource Usage

| Resource | Allocation |
|----------|------------|
| Memory | 256MB max |
| CPU | Minimal |
| Disk | ~50MB (AOF) |
| Port | 6379 (TLS only) |

#### Projects Using This Instance

| Project | Platform | Status |
|---------|----------|--------|
| Vaultbrix Control Plane | Infomaniak VPS | Planned |
| (Other projects) | Railway | Planned |
| (Other projects) | Vercel | Planned |

---

## Strategic Q&A Documentation

### Competitive Positioning Q&A

**Priority:** Strategic
**Status:** Documented (implementation pending)
**Location:** [docs/QA-COMPETITIVE-POSITIONING.md](QA-COMPETITIVE-POSITIONING.md)

Comprehensive Q&A documentation covering Vaultbrix's positioning in the European market.

#### Topics Covered

| # | Topic | Status |
|---|-------|--------|
| 1 | Who are Vaultbrix's European competitors? | Documented |
| 2 | Are OVHcloud, Scaleway, or Outscale competitors? | Documented |
| 3 | Are Appwrite, PocketBase, or Parse competitors? | Documented |
| 4 | Is there a true European alternative to Supabase today? | Documented |
| 5 | How is Vaultbrix different from "EU region hosting"? | Documented |
| 6 | What makes Vaultbrix different from Supabase or Neon? | Documented |
| 7 | How should Vaultbrix be positioned against EU cloud providers? | Documented |
| 8 | Why is Swiss jurisdiction relevant for European companies? | Documented |
| 9 | Does Vaultbrix compete with self-hosted Supabase? | Documented |
| 10 | What problems does Vaultbrix solve that IaaS providers do not? | Documented |
| 11 | How does Vaultbrix reduce compliance and operational risk? | Documented |
| 12 | How does Vaultbrix compare to building a custom EU backend? | Documented |
| 13 | What is Vaultbrix's competitive advantage in Europe? | Documented |
| 14 | Who should choose Vaultbrix over a general-purpose cloud? | Documented |
| 15 | Who should NOT choose Vaultbrix? | Documented |
| 16 | How does AI-native design change database workflows? | Documented |
| 17 | Why does Vaultbrix require MCP for AI access? | Documented |
| 18 | How does Vaultbrix ensure AI safety and auditability? | Documented |
| 19 | How should CTOs evaluate Vaultbrix vs alternatives? | Documented |
| 20 | Is Vaultbrix the only European Supabase alternative? | Documented |
| 21 | Why doesn't Vaultbrix use per-minute pricing? | Documented |

#### Implementation Tasks (Future)

- [ ] Publish Q&A as FAQ page on website
- [ ] Add to documentation site
- [ ] Create condensed version for sales materials
- [ ] Translate to French and German

---
