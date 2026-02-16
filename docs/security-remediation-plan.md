# Vaultbrix Security Remediation Plan

## Status: ✅ COMPLETED

**Audit Date:** 2026-02-11
**Completion Date:** 2026-02-11
**Deployed to Production:** 2026-02-11 14:54 UTC

## Deployment Summary

| Environment | Status | Migration | Verified |
|-------------|--------|-----------|----------|
| Dev (Docker) | ✅ Complete | 011_security_hardening | RLS, triggers, timeout |
| Production | ✅ Complete | 011_security_hardening | RLS, triggers, timeout |

### Git Commits

- `6e2406a` - feat(security): Comprehensive security hardening across control-plane

### Files Changed

**Modified (10 files, +609/-33 lines):**
- `config/env.ts` - JWT validation config (JWT_ISSUER, JWT_AUDIENCE)
- `middleware/auth.ts` - Token expiry/issuer/audience validation
- `middleware/rateLimit.ts` - Security event logging integration
- `routes/auth.ts` - Secure error responses
- `routes/database.ts` - SQL injection prevention (+255 lines)
- `routes/internal.ts` - INTERNAL_API_KEY protection
- `routes/mcp.ts` - SQL validation, fixed critical injection
- `routes/projects.ts` - Tenant name validation
- `services/audit.ts` - Security event logging system (+117 lines)
- `mcp/tools/database.ts` - Query validation

**Added (8 files):**
- `core/auth/index.ts` - Auth module re-exports
- `core/auth/jwt.ts` - JWT generation/verification
- `core/auth/middleware.ts` - Auth middlewares
- `core/auth/types.ts` - JWT payload types
- `core/tenant/index.ts` - Tenant module re-exports
- `core/tenant/types.ts` - Tenant types
- `db/migrations/011_security_hardening.sql` - RLS + timeout + audit
- `docs/security-remediation-plan.md` - This document

---

## Overview

This document outlines the security remediation plan for Vaultbrix based on the comprehensive audit conducted on 2026-02-11.

## Phase 1: Critical Fixes (24 Hours)

### P0-1: Add Authentication to Projects Router

**File:** `control-plane/src/routes/projects.ts`

**Problem:** No authentication middleware applied - anyone can create/delete projects.

**Solution:**
```typescript
import { jwtMiddleware, requireRole, projectAccessMiddleware } from '../middleware/auth';

// Apply auth to all routes
projectsRouter.use('*', jwtMiddleware);

// Public listing requires user role
projectsRouter.get('/', requireRole('admin', 'user'), async (c) => { ... });

// Creation requires user role
projectsRouter.post('/', requireRole('admin', 'user'), async (c) => { ... });

// Project-specific routes require project access
projectsRouter.use('/:id/*', projectAccessMiddleware);
```

**Verification:**
- Run `bun test src/routes/projects.test.ts`
- Manual test: unauthenticated request returns 401

---

### P0-2: Add Rate Limit to Auth Token Endpoint

**File:** `control-plane/src/routes/auth.ts`

**Problem:** No rate limiting on token exchange - vulnerable to credential stuffing.

**Solution:**
```typescript
import { authRateLimit } from '../middleware/rateLimit';

// Apply strict rate limit (10/min) to token endpoint
authRouter.post('/token', authRateLimit, async (c) => { ... });
authRouter.post('/refresh', authRateLimit, async (c) => { ... });
```

**Verification:**
- Run 15 requests in 1 minute, expect 429 after 10

---

### P0-3: Secure Internal Endpoints

**File:** `control-plane/src/routes/internal.ts`

**Problem:** No authentication - relies on network isolation.

**Solution:**
```typescript
import { env } from '../config/env';

// Add internal API key middleware
const internalKeyMiddleware = async (c: Context, next: Next) => {
  const key = c.req.header('X-Internal-Key');
  if (!env.INTERNAL_API_KEY || key !== env.INTERNAL_API_KEY) {
    return c.text('Unauthorized', 401);
  }
  return next();
};

internalRouter.use('*', internalKeyMiddleware);
```

**Environment update:**
```typescript
// In config/env.ts
INTERNAL_API_KEY: z.string().min(32).optional(),
```

---

## Phase 2: High Priority Fixes (7 Days)

### P1-1: Fix Tenant Isolation

**File:** `control-plane/src/middleware/auth.ts`

**Problem:** `tenantMiddleware` accepts X-Tenant-ID without verifying ownership.

**Solution:**
```typescript
export async function tenantMiddleware(c: Context, next: Next) {
  let tenantSlug = c.req.header('X-Tenant-ID');
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload | undefined;

  // ... existing logic to extract tenantSlug ...

  // SECURITY FIX: Verify user has access to the requested tenant
  if (jwtPayload && tenantSlug) {
    // Super admins can access any tenant
    if (jwtPayload.is_super_admin) {
      // Allow access
    }
    // Service accounts can access any tenant
    else if (jwtPayload.role === 'service') {
      // Allow access
    }
    // Regular users must own the tenant
    else {
      const [hasAccess] = await sql`
        SELECT 1 FROM _vaultbrix.tenants
        WHERE slug = ${tenantSlug}
          AND owner_email = ${jwtPayload.email}
          AND status != 'deleted'
      `;
      if (!hasAccess) {
        return c.json({ error: 'Access denied to tenant' }, 403);
      }
    }
  }

  // ... rest of existing logic ...
}
```

---

### P1-2: Add RLS to admin_users Table

**File:** New migration `011_admin_users_rls.sql`

```sql
-- Enable RLS on admin_users
ALTER TABLE _vaultbrix.admin_users ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "admin_users_service_role_all" ON _vaultbrix.admin_users
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Super admins can view other admins
CREATE POLICY "admin_users_admin_select" ON _vaultbrix.admin_users
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM _vaultbrix.admin_users au
      WHERE au.email = current_setting('request.jwt.claims', true)::json->>'email'
        AND au.status = 'active'
    )
  );

-- Add audit trigger
CREATE OR REPLACE FUNCTION _vaultbrix.audit_admin_changes()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO _vaultbrix.activity_log (tenant_id, event_type, event_data, user_id)
  VALUES (
    NULL,
    'admin_user_' || lower(TG_OP),
    jsonb_build_object(
      'target_email', COALESCE(NEW.email, OLD.email),
      'action', TG_OP,
      'changed_by', current_setting('request.jwt.claims', true)::json->>'email',
      'timestamp', now()
    ),
    current_setting('request.jwt.claims', true)::json->>'sub'
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER audit_admin_users_changes
  AFTER INSERT OR UPDATE OR DELETE ON _vaultbrix.admin_users
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.audit_admin_changes();
```

---

### P1-3: Add Query Timeout

**File:** New migration `012_query_timeout.sql`

```sql
-- Set default statement timeout to 30 seconds
ALTER DATABASE postgres SET statement_timeout = '30s';

-- Set for current session
SET statement_timeout = '30s';
```

---

## Phase 3: Code Organization (30 Days)

### P2-1: Split auth.ts into Modules

**Target structure:**
```
control-plane/src/
├── core/
│   ├── auth/
│   │   ├── index.ts           # Re-exports
│   │   ├── jwt.ts             # generateToken, verifyToken
│   │   ├── middleware.ts      # jwtMiddleware, requireRole, requireSuperAdmin
│   │   └── types.ts           # VaultbrixJWTPayload
│   └── tenant/
│       ├── index.ts           # Re-exports
│       ├── middleware.ts      # tenantMiddleware
│       ├── access.ts          # projectAccessMiddleware
│       └── types.ts           # TenantInfo
```

**Migration steps:**
1. Create new files with copied code
2. Update exports in index.ts
3. Update imports in consuming files (one at a time)
4. Run tests after each file
5. Delete old code when all migrations complete

---

### P2-2: Audit sql.unsafe() Usages

**Files to audit:**
- `routes/database.ts` - 8 usages
- `routes/admin.ts` - 2 usages
- `services/provisioner.ts` - Schema creation
- `db/queries.ts` - Multiple usages

**For each usage:**
1. Identify if user input flows into the query
2. If yes, ensure proper validation via sqlValidator.ts
3. If column/table names are dynamic, validate against schema
4. Consider replacing with parameterized queries where possible

---

## Verification Checklist

### After Each Fix

- [ ] TypeScript compiles: `bun run tsc --noEmit`
- [ ] Tests pass: `bun test`
- [ ] Manual smoke test of affected endpoints
- [ ] No console errors in logs

### End-to-End Security Tests

- [ ] Unauthenticated request to /api/v1/projects returns 401
- [ ] Rate limit works on /auth/token (11th request returns 429)
- [ ] Internal endpoints require X-Internal-Key
- [ ] User A cannot access User B's tenant via X-Tenant-ID header
- [ ] SQL injection attempts are blocked
- [ ] Admin actions are logged in activity_log

---

## Rollback Plan

Each fix should be a separate commit with clear description.

If issues arise:
1. Identify the problematic commit
2. `git revert <commit-hash>`
3. Deploy reverted version
4. Investigate root cause
5. Create fixed version with additional tests

---

## Contact

Security issues: security@starbox-group.com
