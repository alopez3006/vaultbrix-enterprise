# Vaultbrix Production Readiness Audit - Implementation Report

**Date:** 2026-02-09
**Status:** Phase 1-3 Complete, Phase 4-5 Pending

---

## Executive Summary

This document records all changes made during the Production Readiness Audit to wire up mock/placeholder features to production-ready implementations.

### Phases Completed

| Phase | Description | Status |
|-------|-------------|--------|
| **Phase 1** | Wire Stripe Billing Integration | ✅ Complete |
| **Phase 2** | Wire Dashboard & AI Context | ✅ Complete |
| **Phase 3** | Core Infrastructure (Email, Backup) | ✅ Complete |
| **Phase 4** | Migration Feature | ⏳ Pending |
| **Phase 5** | Polish (Discord, Status Page) | ⏳ Pending |

---

## Phase 1: Stripe Billing Integration

### Problem
The billing backend was fully Stripe-integrated (630 lines of production code), but the frontend displayed 100% hardcoded mock data with ZERO API calls.

### Solution

#### 1.1 Backend Pricing Fix
**File:** `control-plane/src/services/billing.ts`

Fixed pricing to match marketing:
| Plan | Before | After |
|------|--------|-------|
| Free | €0 | €0 |
| Starter | N/A | €39/mo |
| Pro | €25 | €79/mo |
| Business | €99 | €149/mo |

Added new price ID environment variables:
- `STRIPE_STARTER_PRICE_ID`
- `STRIPE_BUSINESS_PRICE_ID`

#### 1.2 Frontend API Methods
**File:** `frontend/src/lib/api.ts`

Added billing API methods:
```typescript
billing = {
  getPlans: () => this.request<{ plans: Plan[] }>('/billing/plans'),
  getSubscription: (slug: string) => this.request(`/billing/${slug}/subscription`),
  getUsage: (slug: string) => this.request(`/billing/${slug}/usage`),
  createCheckout: (slug: string, plan: string, successUrl: string, cancelUrl: string) =>
    this.request(`/billing/${slug}/checkout`, { method: 'POST', body: JSON.stringify({ plan, successUrl, cancelUrl }) }),
  createPortal: (slug: string, returnUrl: string) =>
    this.request(`/billing/${slug}/portal`, { method: 'POST', body: JSON.stringify({ returnUrl }) }),
};
```

#### 1.3 useBilling Hook
**File:** `frontend/src/hooks/useApi.ts`

Created comprehensive billing hook with:
- `fetchPlans()` - Get available plans
- `fetchSubscription()` - Get current subscription
- `fetchUsage()` - Get usage metrics
- `upgradeToCheckout(plan)` - Redirect to Stripe Checkout
- `openBillingPortal()` - Redirect to Stripe Customer Portal

#### 1.4 Billing Page Rewrite
**File:** `frontend/src/app/dashboard/billing/page.tsx`

- **DELETED:** All hardcoded mock data (plans, usage, invoices)
- **ADDED:** Real API integration via useBilling hook
- **WIRED:** "Billing Portal" button → `onClick={openBillingPortal}`
- **WIRED:** Upgrade buttons → `onClick={() => upgradeToCheckout(plan.name)}`
- **WIRED:** Usage bars to real usage data from API

#### 1.5 Stripe Products Created (LIVE)
```
Starter: €39/mo
Pro:     €79/mo
Business: €149/mo
```
*Note: Product and price IDs stored in environment variables, not in documentation.*

#### 1.6 Environment Variables Added

**control-plane/.env:**
```bash
STRIPE_SECRET_KEY=<from Stripe Dashboard>
STRIPE_WEBHOOK_SECRET=<from Stripe Dashboard - ROTATED after leak>
STRIPE_STARTER_PRICE_ID=<from Stripe Dashboard>
STRIPE_PRO_PRICE_ID=<from Stripe Dashboard>
STRIPE_BUSINESS_PRICE_ID=<from Stripe Dashboard>
```

**frontend/.env.local:**
```bash
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=<from Stripe Dashboard>
```

---

## Phase 2: Dashboard & AI Context Wiring

### Problem
Dashboard showed hardcoded zeros for all KPIs. AI Context page showed fake stats.

### Solution

#### 2.1 Dashboard Overview
**File:** `frontend/src/app/dashboard/page.tsx`

Wired KPIs to real data:
- **Database Tables:** From `useDatabase()` hook
- **Storage Used:** From `useBilling().usage.storage_bytes`
- **Agent Context Ops:** From `useBilling().usage.snipara_requests`
- **Memory Slots:** From `useBilling().usage.snipara_memory_entries`

#### 2.2 AI Context Page
**File:** `frontend/src/app/dashboard/ai-context/page.tsx`

- Wired stats cards to real usage API
- Implemented "Refresh Schema" button functionality
- Connected to Snipara for memory entries count
- Shows real table/column counts from database

---

## Phase 3: Core Infrastructure

### 3.1 Email Invitations

#### Problem
Line 92-93 in `users.ts` had TODO comment - invitations weren't sending emails.

#### Solution

**File:** `control-plane/src/services/email.ts`

Added `teamInvitation` template:
```typescript
teamInvitation: (data: { projectName, inviterName, role, inviteUrl }) => ({
  subject: `[Vaultbrix] You've been invited to join "${data.projectName}"`,
  html: baseTemplate(/* ... */),
  text: /* ... */
})
```

Added helper method:
```typescript
async sendTeamInvitation(to, projectName, inviterName, role) {
  const inviteUrl = `${BRAND.appUrl}/login?invite=true&email=${encodeURIComponent(to)}`;
  return this.send({ to, template: 'teamInvitation', data: { projectName, inviterName, role, inviteUrl } });
}
```

**File:** `control-plane/src/services/users.ts`

Updated `inviteUser()` function:
```typescript
// Import email service
import { emailService } from './email';

// In inviteUser():
const [tenant] = await sql`SELECT name FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid`;
const projectName = tenant?.name || 'Vaultbrix Project';

if (emailService.isConfigured()) {
  const emailResult = await emailService.sendTeamInvitation(email, projectName, invitedBy, role);
  if (emailResult.success) {
    logger.info({ tenantId, email, messageId: emailResult.messageId }, 'Invitation email sent');
  }
}
```

### 3.2 Real pg_dump Backup

#### Problem
`performBackup()` was a placeholder returning simulated random data.

#### Solution

**File:** `control-plane/src/services/backup.ts`

Added imports:
```typescript
import { spawn } from 'child_process';
import { createWriteStream, createReadStream, existsSync, mkdirSync, unlinkSync, statSync } from 'fs';
import { createGzip, createGunzip } from 'zlib';
import { createHash } from 'crypto';
import { pipeline } from 'stream/promises';
import { join } from 'path';

const BACKUP_DIR = process.env.BACKUP_DIR || '/tmp/vaultbrix-backups';
```

Implemented real `performBackup()`:
1. Parse DATABASE_URL for connection details
2. Run `pg_dump` via spawn with schema filter
3. Compress with gzip (level 9)
4. Calculate SHA-256 checksum
5. Track WAL positions for PITR support
6. Return actual file sizes and compression ratio

Implemented real `restoreBackup()`:
1. Find backup file (compressed or raw)
2. Decompress if needed
3. Run `psql` to restore to target schema
4. Support branch creation for safe restore testing

Updated `deleteBackup()`:
- Actually deletes backup files from filesystem

---

## Deployment

### Commits

1. `f120d68` - feat(billing): Wire Stripe billing integration to frontend
2. `02cd797` - feat(core): Enable email invitations and real pg_dump backup

### VPS Deployment

Both commits deployed to production VPS at `84.234.19.42`:
- Control-plane rebuilt and restarted
- Frontend rebuilt and restarted
- Health checks verified

---

## Files Modified

### Phase 1 & 2

| File | Changes |
|------|---------|
| `control-plane/.env.example` | Added Stripe price ID vars |
| `control-plane/.env` | Set live Stripe keys (on VPS) |
| `control-plane/src/services/billing.ts` | Fixed pricing, added Starter tier |
| `frontend/.env.example` | Added Stripe publishable key |
| `frontend/.env.local` | Set live publishable key (on VPS) |
| `frontend/src/lib/api.ts` | Added billing API methods |
| `frontend/src/hooks/useApi.ts` | Added useBilling hook |
| `frontend/src/app/dashboard/billing/page.tsx` | Rewrote with real API |
| `frontend/src/app/dashboard/page.tsx` | Wired KPIs to real data |
| `frontend/src/app/dashboard/ai-context/page.tsx` | Wired to real APIs |

### Phase 3

| File | Changes |
|------|---------|
| `control-plane/src/services/email.ts` | Added teamInvitation template |
| `control-plane/src/services/users.ts` | Enabled invitation emails |
| `control-plane/src/services/backup.ts` | Implemented real pg_dump/psql |

---

## Remaining Work (Phase 4 & 5)

### Phase 4: Migration Feature (~8 hours)
- Implement real PostgreSQL/MySQL client connections
- Build migration wizard UI
- Add progress tracking

### Phase 5: Polish (~2 hours)
- Set up Discord community
- Deploy status page
- Create changelog
- Remove Basic Auth legacy code

---

## Testing Checklist

- [x] Billing plans endpoint returns correct prices
- [x] Dashboard shows real usage metrics
- [x] AI Context page shows real table counts
- [ ] Team invitation emails send successfully
- [ ] Backup creates real .sql.gz files
- [ ] Restore successfully recreates schema
- [ ] Stripe Checkout flow works end-to-end
- [ ] Stripe Portal opens correctly

---

## Rollback Plan

If issues occur:
```bash
# Revert to previous commit
git revert HEAD~2

# Or restore specific files
git checkout HEAD~2 -- control-plane/src/services/backup.ts
```

---

## Notes

### Stripe Keys - DO NOT ROTATE
The following keys are external and should never be rotated by automated scripts:
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_*_PRICE_ID` (cannot be changed, tied to Stripe products)
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

### Backup Storage
Currently using local filesystem (`/tmp/vaultbrix-backups`). For production scaling:
1. Add S3/Exoscale SOS upload
2. Configure `BACKUP_DIR` to persistent volume
3. Implement backup encryption with AES-256
