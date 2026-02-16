# Vaultbrix Changelog

## [Unreleased]

### 2026-02-15 - IP Restrictions System

**Summary:** Implemented multi-layer IP restriction system for enhanced security - platform-wide blacklist and per-tenant whitelist.

**SOC 2 Controls:** CC6.1 (Logical Access), CC7.2 (System Monitoring)

#### Features

**Platform-wide Blacklist (Super Admin):**
- Block malicious IPs/CIDR ranges globally
- Support for expiring entries and threat classification
- Source tracking (manual, automated, threat_intel, abuse_report)

**Per-tenant Whitelist (Business+ Plan):**
- Restrict API access to specific IP ranges
- Enable/disable toggle per project
- Support for labeled entries (Office, CI/CD, etc.)

**Audit Logging:**
- All blocked attempts logged with full context
- IP, path, method, user agent, timestamp
- 90-day retention by default

#### Files Created

| File | Purpose |
|------|---------|
| `control-plane/src/db/migrations/022_ip_restrictions.sql` | Database schema (tables, functions, indexes) |
| `control-plane/src/services/ip-restrictions.ts` | Service layer (CRUD, validation, CIDR matching) |
| `control-plane/src/middleware/ipRestrictions.ts` | Request middleware (blacklist/whitelist checks) |
| `control-plane/src/routes/ip-restrictions.ts` | API routes (tenant + admin endpoints) |
| `docs/security/IP_RESTRICTIONS.md` | Feature documentation |

#### Files Modified

| File | Changes |
|------|---------|
| `control-plane/src/index.ts` | Added blacklist middleware, mounted routes |

#### API Endpoints

**Tenant Whitelist:**
- `GET /api/v1/projects/:projectId/ip-restrictions` - List whitelist
- `POST /api/v1/projects/:projectId/ip-restrictions` - Add IP
- `DELETE /api/v1/projects/:projectId/ip-restrictions/:id` - Remove IP
- `PATCH /api/v1/projects/:projectId/ip-restrictions/settings` - Enable/disable
- `GET /api/v1/projects/:projectId/ip-restrictions/logs` - Access logs

**Admin Blacklist:**
- `GET /api/v1/admin/ip-blacklist` - List blacklist
- `POST /api/v1/admin/ip-blacklist` - Add IP
- `DELETE /api/v1/admin/ip-blacklist/:id` - Remove IP

#### Database Schema

```sql
_vaultbrix.ip_blacklist    -- Platform-wide blocked IPs
_vaultbrix.ip_whitelist    -- Per-tenant allowed IPs
_vaultbrix.ip_access_log   -- Audit trail
```

#### Security Design

- Fail-open middleware (don't block on errors)
- Generic error messages (don't leak rule details)
- GIST indexes for fast CIDR containment queries
- RLS policies for tenant isolation

---

### 2026-02-12 - Password Rotation Fix

**Summary:** Fixed 500 error when rotating database password due to ambiguous column reference in PostgreSQL function.

#### Problem

Password rotation was failing with error:
```
PostgresError: column reference "schema_name" is ambiguous
detail: "It could refer to either a PL/pgSQL variable or a table column."
```

The `_vaultbrix.create_tenant_db_role` function used a local variable named `schema_name` which conflicted with the `schema_name` column in `information_schema.schemata`.

#### Solution

**Migration Fix (`control-plane/src/db/migrations/014_tenant_db_passwords.sql`):**
- Renamed local variables to use `v_` prefix: `v_role_name`, `v_schema_name`
- Added table alias `s` for `information_schema.schemata` query
- No functional changes, just disambiguation

| File | Changes |
|------|---------|
| `control-plane/src/db/migrations/014_tenant_db_passwords.sql` | Rename variables to avoid column name collision |

#### Deployment

Fix applied directly to VPS database via `CREATE OR REPLACE FUNCTION`.

---

### 2026-02-12 - Password Reveal Fix

**Summary:** Fixed the password reveal (eye icon) functionality in Settings page that wasn't working for projects created before password storage was implemented.

#### Problem

Clicking the eye icon to reveal the database password did nothing for older projects. This was because:
1. The backend returned the masked password (`••••••••`) even when reveal was requested
2. The frontend set `showPassword=true` regardless of whether the password was available
3. No user feedback was provided when reveal failed

#### Solution

**Backend Changes (`control-plane/src/routes/projects.ts`):**
- Added `passwordAvailable` field to database config response
- Returns `true` only when password was successfully decrypted from storage
- Old projects without stored passwords now correctly return `false`

**Frontend Changes (`frontend/src/app/dashboard/settings/page.tsx`):**
- Added `passwordNotAvailable` state to track unavailable passwords
- Show amber warning banner when password cannot be revealed
- Prompt user to click "Rotate Password" to generate a new one
- Clear warning after successful password rotation

**TypeScript Fix (`control-plane/src/routes/functions.ts`):**
- Changed `actorIp` fallback from `null` to `undefined` (4 occurrences)
- Fixes type compatibility with `AuditLogEntry` interface

| File | Changes |
|------|---------|
| `control-plane/src/routes/projects.ts` | Add `passwordAvailable` field to response |
| `frontend/src/app/dashboard/settings/page.tsx` | Handle unavailable password with warning UI |
| `control-plane/src/routes/functions.ts` | Fix TypeScript null vs undefined |

#### User Experience

**Before:**
- User clicks eye icon → Nothing visible happens
- User confused about whether feature is broken

**After:**
- User clicks eye icon → Warning banner appears
- Message: "Password not stored for this project. Click 'Rotate Password' to generate a new one."
- User rotates password → Warning clears, password is revealed

---

### 2026-02-12 - Wire All Unwired Features Sprint

**Summary:** Complete sprint to wire 14 previously non-functional UI elements to their backend implementations. Added SOC 2 compliance for edge functions, user management system, community waitlist, and multiple UX improvements.

#### Phase 1: Quick Wins

**1.1 Fix updateProject Hook**

Wired the project update functionality that was showing a TODO error.

| File | Changes |
|------|---------|
| `frontend/src/lib/api.ts` | Added `projects.update()` method |
| `frontend/src/hooks/useApi.ts` | Fixed `updateProject()` to call actual API |
| `control-plane/src/routes/projects.ts` | Added `PATCH /:id` endpoint with Zod validation |
| `control-plane/src/services/provisioner.ts` | Added `updateTenant()` method |
| `control-plane/src/db/queries.ts` | Fixed `tenantQueries.update()` SQL |

**1.2 Fix Changelog Link**

Changed "Coming Soon" badge to actual link.

| File | Changes |
|------|---------|
| `frontend/src/app/docs/page.tsx` | Changed Changelog card href from `#` to `/changelog` |

**1.3 Add Tooltip to Security Notification Toggle**

Added SOC 2 compliance explanation tooltip.

| File | Changes |
|------|---------|
| `frontend/src/app/dashboard/settings/page.tsx` | Added hover tooltip explaining "Required for SOC 2 compliance (CC7.2)" |

**1.4 Add Transaction Wrapper to Ownership Transfer**

Fixed potential data inconsistency in ownership transfer.

| File | Changes |
|------|---------|
| `control-plane/src/services/users.ts` | Wrapped ownership transfer in `sql.begin()` transaction block |

---

#### Phase 2: Feature Completions

**2.1 Enable Add Memory Entry Button**

Wired the AI Context page's "Add Entry" button to create memory entries via MCP.

| File | Changes |
|------|---------|
| `frontend/src/app/dashboard/ai-context/page.tsx` | Added Dialog modal with form for memory type/content, wired to POST `/mcp/{slug}/memory` endpoint |

**2.2 Implement Index Diff Tracking**

Fixed branching service to properly track index changes between branches.

| File | Changes |
|------|---------|
| `control-plane/src/services/branching.ts` | Added `pg_indexes` comparison logic to detect added/removed/modified indexes |

**2.3 Create Community Waitlist**

Full implementation of community Discord waitlist feature.

| File | Changes |
|------|---------|
| `control-plane/src/db/migrations/012_waitlist.sql` | **NEW** - Waitlist table with unique email constraint |
| `control-plane/src/routes/waitlist.ts` | **NEW** - POST endpoint with duplicate detection |
| `control-plane/src/index.ts` | Registered waitlist router |
| `frontend/src/app/community-waitlist/page.tsx` | **NEW** - Full signup page with success states |
| `frontend/src/app/support/page.tsx` | Updated Community card to link to waitlist |
| `frontend/src/app/docs/page.tsx` | Updated Discord card to link to waitlist |

**2.4 Wire Status Page Link**

Connected status page link to existing Vercel deployment.

| File | Changes |
|------|---------|
| `frontend/src/app/docs/page.tsx` | Changed Status card href to `https://status.vaultbrix.com` with external link icon |

**2.5 Fix Token Endpoint Documentation**

Token refresh endpoint already existed - fixed documentation.

| File | Changes |
|------|---------|
| `control-plane/src/index.ts` | Fixed API info JSON to correctly document existing `/auth/refresh` endpoint |

---

#### Phase 3: Complex Features

**3.1 User Management System**

Complete team management implementation.

| File | Changes |
|------|---------|
| `control-plane/src/routes/admin.ts` | Implemented `PATCH /users/:userId` endpoint (was stub) |
| `frontend/src/app/dashboard/team/page.tsx` | **NEW** - Full team management UI with invite/edit/remove dialogs |

**3.2 Edge Function SOC 2 Compliance**

Added comprehensive audit logging for SOC 2 CC7.2 (Security Event Logging).

| File | Changes |
|------|---------|
| `control-plane/src/db/migrations/013_edge_function_audit.sql` | **NEW** - Audit log table with indexes |
| `control-plane/src/services/functions.ts` | Added `logAudit()` function and `AuditLogEntry` type |
| `control-plane/src/routes/functions.ts` | Added audit logging to POST (deploy), PATCH (update), DELETE, and rollback endpoints |

**Audit Log Schema:**
```sql
CREATE TABLE _vaultbrix.edge_function_audit_log (
  id UUID PRIMARY KEY,
  function_id UUID REFERENCES edge_functions(id),
  tenant_id UUID NOT NULL,
  action VARCHAR(50) CHECK (action IN ('deploy', 'invoke', 'rollback', 'delete', 'update', 'env_update')),
  actor_id VARCHAR(255) NOT NULL,
  actor_ip INET,
  function_name VARCHAR(255),
  function_version INTEGER,
  status VARCHAR(50),
  error_message TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

**SOC 2 Controls Addressed:**
| Control | Requirement | Implementation |
|---------|-------------|----------------|
| CC6.1 | Access Control | JWT + tenant isolation (existing) |
| CC7.2 | Security Event Logging | Audit log table with all operations |
| CC8.1 | Change Management | Version tracking (existing) |

**3.3 Make Edge Function Templates Functional**

Replaced placeholder TODO templates with working implementations.

| File | Changes |
|------|---------|
| `frontend/src/app/dashboard/functions/page.tsx` | Updated all 3 templates with real code |

**Template Updates:**

| Template | Before | After |
|----------|--------|-------|
| Email Handler | `console.log()` + TODO | Full Resend API integration with validation |
| Webhook Processor | `console.log()` + TODO | HMAC signature verification, event routing |
| Image Resizer | `console.log()` + TODO | Supabase Storage transform URL generator |

**3.4 Stripe Placeholder Validation**

Added startup validation to prevent placeholder Stripe values in production.

| File | Changes |
|------|---------|
| `control-plane/src/services/billing.ts` | Added `validateStripeConfig()` that throws on startup if placeholder values detected in production |

---

#### Files Summary

**New Files Created:**
| File | Purpose |
|------|---------|
| `control-plane/src/db/migrations/012_waitlist.sql` | Community waitlist table |
| `control-plane/src/db/migrations/013_edge_function_audit.sql` | SOC 2 audit log table |
| `control-plane/src/routes/waitlist.ts` | Waitlist API endpoint |
| `frontend/src/app/community-waitlist/page.tsx` | Waitlist signup page |
| `frontend/src/app/dashboard/team/page.tsx` | Team management page |

**Files Modified:**
| File | Changes |
|------|---------|
| `frontend/src/lib/api.ts` | Added `projects.update()` |
| `frontend/src/hooks/useApi.ts` | Fixed `updateProject()` hook |
| `frontend/src/app/docs/page.tsx` | Fixed Changelog, Status, Community links |
| `frontend/src/app/support/page.tsx` | Updated Community card |
| `frontend/src/app/dashboard/settings/page.tsx` | Added SOC 2 tooltip |
| `frontend/src/app/dashboard/ai-context/page.tsx` | Added memory entry modal |
| `frontend/src/app/dashboard/functions/page.tsx` | Updated templates |
| `control-plane/src/index.ts` | Registered waitlist, fixed docs |
| `control-plane/src/routes/projects.ts` | Added PATCH endpoint |
| `control-plane/src/routes/admin.ts` | Implemented user PATCH |
| `control-plane/src/routes/functions.ts` | Added audit logging |
| `control-plane/src/services/users.ts` | Added transaction wrapper |
| `control-plane/src/services/branching.ts` | Added index diff tracking |
| `control-plane/src/services/functions.ts` | Added `logAudit()` |
| `control-plane/src/services/billing.ts` | Added Stripe validation |
| `control-plane/src/services/provisioner.ts` | Added `updateTenant()` |
| `control-plane/src/db/queries.ts` | Fixed tenant update query |

---

#### Testing Checklist

**Phase 1:**
```bash
# Test project update
curl -X PATCH http://localhost:4100/api/v1/projects/{id} \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name": "New Name"}'
```

**Phase 2:**
```bash
# Test waitlist signup
curl -X POST http://localhost:4100/api/v1/waitlist \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "feature": "discord"}'

# Test memory entry (requires valid MCP auth)
curl -X POST http://localhost:4100/mcp/{slug}/memory \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"type": "context", "content": "Test memory"}'
```

**Phase 3:**
```bash
# Test edge function audit log
# Deploy a function, then check:
SELECT * FROM _vaultbrix.edge_function_audit_log
ORDER BY created_at DESC LIMIT 10;

# Test Stripe validation (should fail with placeholders in production)
NODE_ENV=production bun run dev
```

---

### 2026-02-09 - UI Theme Consistency Fix

**Summary:** Complete audit and fix of hardcoded dark-mode colors across all frontend pages. All pages now use Tailwind CSS theme variables for proper light/dark mode support.

#### Problem

Multiple pages had hardcoded dark-mode colors (e.g., `bg-zinc-950`, `bg-slate-900`) that broke light mode appearance and created visual inconsistencies.

#### Color Mapping Applied

| Hardcoded Value | Theme Variable | Purpose |
|-----------------|----------------|---------|
| `bg-zinc-950`, `bg-slate-950` | `bg-background` | Page backgrounds |
| `bg-zinc-900`, `bg-slate-900` | `bg-muted` | Cards, containers |
| `bg-zinc-800`, `bg-slate-800` | `bg-card` | Elevated elements |
| `bg-slate-800/50` | `bg-muted/50` | Semi-transparent cards |
| `text-white` | `text-foreground` | Primary text |
| `text-zinc-400`, `text-slate-400` | `text-muted-foreground` | Secondary text |
| `text-zinc-500`, `text-slate-500` | `text-muted-foreground/70` | Tertiary text |
| `border-zinc-800`, `border-slate-800` | `border-border` | Borders |
| `text-indigo-400` | `text-emerald-500` | Brand color alignment |

#### Files Modified

| File | Changes |
|------|---------|
| `frontend/src/app/login/page.tsx` | Full theme migration (~20 color changes) |
| `frontend/src/app/verify-email/page.tsx` | Full theme migration |
| `frontend/src/app/docs/page.tsx` | Full theme migration (~50+ color changes) |
| `frontend/src/app/docs/q-and-a/page.tsx` | Full theme migration (~200 lines) |
| `frontend/src/app/privacy/page.tsx` | Full theme migration |
| `frontend/src/app/terms/page.tsx` | Full theme migration |
| `frontend/src/app/page.tsx` | Logo wrapper `bg-slate-900` → `bg-muted` |
| `frontend/src/app/dashboard/layout.tsx` | Logo wrapper, tier badge defaults |
| `frontend/src/app/dashboard/auth/page.tsx` | Role badge fallback color |
| `frontend/src/app/dashboard/functions/page.tsx` | Status badge fallback color |

#### Theme Variables Reference

CSS variables defined in `frontend/src/app/globals.css`:

```css
/* Light mode */
:root {
  --background: 0 0% 100%;        /* white */
  --foreground: 240 10% 3.9%;     /* near black */
  --muted: 240 4.8% 95.9%;        /* light gray */
  --muted-foreground: 240 3.8% 46.1%;
  --card: 0 0% 100%;
  --border: 240 5.9% 90%;
}

/* Dark mode */
.dark {
  --background: 240 10% 3.9%;     /* near black */
  --foreground: 0 0% 98%;         /* near white */
  --muted: 240 3.7% 15.9%;        /* dark gray */
  --muted-foreground: 240 5% 64.9%;
  --card: 240 10% 3.9%;
  --border: 240 3.7% 15.9%;
}
```

#### Testing

Verify theme consistency:
1. Toggle light/dark mode using the theme button
2. Check all pages render correctly in both modes
3. Confirm no white-on-white or dark-on-dark text issues

---

### 2026-02-09 - Security Hardening (Critical Fixes)

**Summary:** Comprehensive security audit and implementation of critical fixes for SQL injection, rate limiting persistence, and query validation. Addresses OWASP Top 10 vulnerabilities specific to Supabase-like architectures.

#### Security Vulnerabilities Fixed

| Priority | Vulnerability | Risk Score | Status |
|----------|--------------|------------|--------|
| CRITICAL | SQL injection via `orderBy` parameter | 20/25 | **FIXED** |
| CRITICAL | Raw SQL execution without validation | 20/25 | **FIXED** |
| HIGH | In-memory rate limiting (resets on deploy) | 12/25 | **FIXED** |

#### Added

- **SQL Validator Library** (`control-plane/src/lib/sqlValidator.ts`)
  - `validateQuery()` - General SQL validation against blocked patterns
  - `validateQueryStrict()` - Strict validation with statement type checking
  - `validateIdentifier()` - Safe identifier pattern validation
  - `detectsSystemSchemaAccess()` - Blocks access to system schemas
  - 25+ blocked patterns: `DROP`, `TRUNCATE`, `GRANT`, `REVOKE`, `SET ROLE`, `SET search_path`, `UNION SELECT`, `pg_sleep`, `lo_import`, etc.

- **Redis Rate Limiting** (`control-plane/src/lib/redis.ts`)
  - `RateLimitStore` interface for Redis/in-memory abstraction
  - `InMemoryStore` class with automatic expiry cleanup
  - `RedisStore` class using ioredis with connection retry
  - `HybridStore` class with automatic Redis → in-memory fallback
  - `getRateLimitStore()` singleton accessor
  - `isUsingRedis()` helper for monitoring

- **Security Audit Documentation** (`docs/SECURITY_AUDIT.md`)
  - Complete threat model (assets, attackers, entry points)
  - Top 20 attacks ranked by likelihood × impact
  - Supabase-style hardening checklist
  - Priority action plan (24h / 7d / 30d)
  - Configuration examples for PostgreSQL, Kong, Caddy

#### Changed

- **Database Routes** (`control-plane/src/routes/database.ts`)
  - `GET /tables/:tableName/data` - Added `validateIdentifier()` check for orderBy
  - `GET /tables/:tableName/data` - Added column existence validation against schema
  - `GET /tables/:tableName/data` - Changed from `sql.unsafe()` to parameterized queries
  - `POST /query` - Added `validateQueryStrict()` validation
  - `POST /query` - Added `detectsSystemSchemaAccess()` blocking
  - `POST /query` - Changed to transaction-based execution with `set_config()`

- **Rate Limit Middleware** (`control-plane/src/middleware/rateLimit.ts`)
  - `rateLimit()` - Now uses Redis store via `getRateLimitStore()`
  - `planBasedRateLimit()` - Now uses Redis store with automatic fallback
  - Added `X-RateLimit-Backend` header (`redis` or `memory`)
  - Graceful error handling (allows request on store failure)

- **Environment Configuration** (`control-plane/src/config/env.ts`)
  - Added `REDIS_URL` optional configuration for Redis connection

#### Dependencies Added

- `ioredis@^5.x` - Redis client for rate limiting persistence

#### Configuration Required

```bash
# Add to .env for Redis rate limiting (optional - falls back to in-memory)
REDIS_URL=redis://localhost:6379
```

#### Security Testing

```bash
# Test orderBy injection (should return 400)
curl -H "Authorization: Bearer $JWT" \
  "https://api.vaultbrix.com/api/v1/database/tables/users/data?orderBy=id%22;DROP%20TABLE%20users--"

# Test SQL query validation (should return 400)
curl -X POST -H "Authorization: Bearer $JWT" \
  -d '{"query": "DROP TABLE users"}' \
  "https://api.vaultbrix.com/api/v1/database/query"

# Verify rate limit backend
curl -I https://api.vaultbrix.com/api/v1/health
# Look for: X-RateLimit-Backend: redis
```

#### Files Modified

| File | Changes |
|------|---------|
| `control-plane/src/lib/sqlValidator.ts` | **NEW** - SQL validation library |
| `control-plane/src/lib/redis.ts` | **NEW** - Redis client with fallback |
| `control-plane/src/routes/database.ts` | Fixed SQL injection vulnerabilities |
| `control-plane/src/middleware/rateLimit.ts` | Redis-backed rate limiting |
| `control-plane/src/config/env.ts` | Added REDIS_URL config |
| `docs/SECURITY_AUDIT.md` | **NEW** - Complete security audit |

---

### 2026-02-08 - Frontend API Integration

**Summary:** Complete frontend dashboard wiring to real backend API. All pages now use live API calls instead of mock data.

#### Added

- **React Hooks** (`frontend/src/hooks/useApi.ts`)
  - `useUsers()` - User management (invite, update, remove)
  - `useStorage()` - Bucket CRUD operations
  - `useFunctions()` - Edge function deployment and logs
  - `useDatabase()` - Table CRUD, SQL execution, row operations
  - `useAuthSettings()` - OAuth providers and security settings
  - `useProject(projectId)` - Project settings and operations
  - `useDomains(projectId)` - Custom domain management

- **Documentation**
  - `docs/FRONTEND_API_INTEGRATION.md` - Complete frontend integration guide

#### Changed

- **Database Page** (`frontend/src/app/dashboard/database/page.tsx`)
  - Added SQL Editor dialog for executing raw queries
  - Added View Data dialog with pagination
  - Added Create Table dialog with column definitions
  - Added Add Row dialog for inserting data
  - Stats now calculated from real API data

- **Storage Page** (`frontend/src/app/dashboard/storage/page.tsx`)
  - Added Create Bucket dialog (name, public, file limit, MIME types)
  - Added Edit Bucket dialog
  - Added Delete Bucket with confirmation

- **Functions Page** (`frontend/src/app/dashboard/functions/page.tsx`)
  - Added Deploy Function dialog with code editor
  - Added template deployment (hello-world, webhook, CORS proxy)
  - Added Logs viewer dialog
  - Added Edit Function dialog (JWT verification)
  - Added Delete Function with confirmation

- **Auth Page** (`frontend/src/app/dashboard/auth/page.tsx`)
  - Added Invite User dialog
  - Added Edit User dialog (role, status)
  - Added Remove User with confirmation
  - Added Provider configuration dialogs (OAuth credentials, scopes)
  - Added Security Settings card (password rules, MFA, session)

- **Settings Page** (`frontend/src/app/dashboard/settings/page.tsx`)
  - Project details now editable (display name)
  - API keys fetched from API with copy functionality
  - Database connection string with show/hide password
  - Pause Project with confirmation dialog
  - Reset Database with confirmation dialog
  - Delete Project with type-to-confirm

#### Technical Details

- All pages follow consistent patterns:
  - `useEffect` for initial data fetch on mount
  - Loading states with spinner
  - Error states with red alert
  - Dialog-based CRUD operations
  - Optimistic UI updates

- API client (`frontend/src/lib/api.ts`) already complete with:
  - JWT authentication support
  - Tenant ID header injection
  - Type-safe request/response handling
  - Error handling with `APIError` class

---

## Earlier Phases

### Phase 4 - Production Hardening (2026-02-08)
- JWT authentication middleware
- CORS configuration
- Rate limiting
- Security headers
- Structured logging (Pino)
- RLS policies
- Graceful shutdown

### Phase 3 - Advanced Features (2026-02-08)
- Custom domains with SSL
- Database branching
- Point-in-time recovery
- Provider migrations
- Scale-to-zero

### Phase 2 - Multi-tenant Control Plane (2026-02-08)
- Tenant provisioning (schema-per-tenant)
- Control Plane API (Hono/Bun)
- Storage, Functions, Database, Auth APIs
- Billing service integration

### Phase 1 - Supabase Self-Hosted (2026-02-08)
- Docker deployment
- PostgreSQL 17 with pgvector
- GoTrue authentication
- PostgREST API
- Storage API
- Realtime subscriptions
- Edge Functions runtime
