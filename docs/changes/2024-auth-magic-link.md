# Authentication & Security Improvements

**Date:** 2024-02-09
**Scope:** Magic Link Authentication + Project Access Middleware
**Breaking Changes:** None

---

## Summary

This change implements a complete authentication system for Vaultbrix frontend using NextAuth v5 with dual providers (GitHub OAuth + Magic Link via Resend), and adds missing authentication middleware to all project-scoped API routes in the control plane.

---

## Changes Overview

### 1. Control Plane Security Fix

**Problem:** Project feature routes (migrations, branches, backups, recovery, domains) were missing authentication middleware, creating a security gap.

**Solution:** Created `projectAccessMiddleware` and applied it to all project-scoped routes.

#### Files Modified

| File | Change |
|------|--------|
| `control-plane/src/middleware/auth.ts` | Added `projectAccessMiddleware` (~100 lines) |
| `control-plane/src/routes/migrations.ts` | Added auth middleware |
| `control-plane/src/routes/branches.ts` | Added auth middleware |
| `control-plane/src/routes/backups.ts` | Added auth middleware |
| `control-plane/src/routes/recovery.ts` | Added auth middleware |
| `control-plane/src/routes/domains.ts` | Added auth middleware |
| `control-plane/.env.example` | Added OAuth environment variables |

#### `projectAccessMiddleware` Logic

```typescript
export async function projectAccessMiddleware(c: Context, next: Next) {
  // 1. Check for API key (service-to-service)
  // 2. Validate JWT token
  // 3. Admin/service roles can access any project
  // 4. Regular users need ownership or team membership:
  //    - Check _vaultbrix.tenants.owner_id matches user
  //    - OR check _vaultbrix.team_members for access
}
```

### 2. Frontend Authentication (NextAuth v5)

**Features:**
- GitHub OAuth login
- Magic Link (passwordless email) via Resend
- JWT-based sessions
- Route protection middleware
- Custom branded email templates

#### New Files Created

| File | Purpose | Lines |
|------|---------|-------|
| `frontend/src/lib/auth/config.ts` | NextAuth configuration with providers | 240 |
| `frontend/src/lib/auth/session-provider.tsx` | React session context wrapper | 12 |
| `frontend/src/lib/auth/index.ts` | Auth exports | 8 |
| `frontend/src/app/api/auth/[...nextauth]/route.ts` | NextAuth API handler | 9 |
| `frontend/src/app/login/page.tsx` | Login page with email + GitHub | 198 |
| `frontend/src/app/verify-email/page.tsx` | Magic link confirmation page | 118 |
| `frontend/src/middleware.ts` | Route protection | 43 |

#### Authentication Flow

```
User visits /dashboard
       │
       ▼
Middleware checks auth
       │
  ┌────┴────┐
  │ Logged  │
  │   in?   │
  └────┬────┘
       │
   No  │  Yes
   ▼   │   ▼
/login │  Continue
       │
  ┌────┴────┐
  │ Choose  │
  │ method  │
  └────┬────┘
       │
┌──────┴──────┐
│             │
▼             ▼
GitHub     Email
OAuth      Magic Link
   │          │
   │          ▼
   │    Enter email
   │          │
   │          ▼
   │    Resend sends
   │    branded email
   │          │
   │          ▼
   │    /verify-email
   │    (check inbox)
   │          │
   │          ▼
   │    Click link
   │          │
   └────┬─────┘
        │
        ▼
   Session created
   (JWT strategy)
        │
        ▼
   Redirect to
   /dashboard
```

### 3. Dependencies Added

```json
{
  "next-auth": "5.0.0-beta.25",
  "resend": "^4.0.0"
}
```

---

## Configuration

### Environment Variables Required

#### Frontend (`frontend/.env.local`)

```bash
# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<generate with: openssl rand -base64 32>

# GitHub OAuth
GITHUB_ID=<from github.com/settings/developers>
GITHUB_SECRET=<from github.com/settings/developers>

# Resend Magic Link
RESEND_API_KEY=re_xxxxx
EMAIL_FROM=Vaultbrix <noreply@starbox-group.com>
```

#### GitHub OAuth App Setup

| Setting | Development | Production |
|---------|-------------|------------|
| Homepage URL | http://localhost:3000 | https://app.vaultbrix.com |
| Callback URL | http://localhost:3000/api/auth/callback/github | https://app.vaultbrix.com/api/auth/callback/github |

#### Resend Domain Setup

1. Add `vaultbrix.com` domain at resend.com/domains
2. Add DNS records (MX, TXT for SPF/DKIM)
3. Verify domain ownership

---

## Security Architecture

### Session Strategy: JWT

- No database adapter required
- Tokens contain user ID and provider info
- Configurable expiration (default: 30 days)

### Protected Routes

| Path Pattern | Protection |
|--------------|------------|
| `/dashboard/*` | Requires authentication |
| `/login` | Redirects to dashboard if logged in |
| `/verify-email` | Public (shows "check email" message) |

### Project Access Control (Control Plane)

| Role | Access Level |
|------|-------------|
| `admin` | All projects |
| `service` | All projects |
| `user` | Own projects + team membership |

---

## Email Template

The magic link email uses Vaultbrix branding:

- **Theme:** Dark zinc/indigo (matches app)
- **CTA Button:** Indigo (#6366f1)
- **Footer:** Swiss hosting compliance badge
- **Expiration:** 24 hours
- **Includes:** Plain text fallback

---

## Testing Checklist

### GitHub OAuth
- [ ] Click "GitHub" button on /login
- [ ] Authorize on GitHub
- [ ] Redirected to /dashboard
- [ ] Session persists on refresh

### Magic Link
- [ ] Enter email on /login
- [ ] See "Check your email" message
- [ ] Receive branded email
- [ ] Click link in email
- [ ] Redirected to /dashboard
- [ ] Session persists on refresh

### Route Protection
- [ ] Unauthenticated user visiting /dashboard redirects to /login
- [ ] Login page shows callbackUrl parameter
- [ ] After login, redirected to original destination

### Control Plane Auth
- [ ] Migrations API requires auth token
- [ ] Branches API requires auth token
- [ ] Backups API requires auth token
- [ ] Users can only access their own projects
- [ ] Admins can access any project

---

## Rollback Plan

If issues occur:

1. **Frontend auth issues:**
   ```bash
   git checkout HEAD -- frontend/src/lib/auth/
   git checkout HEAD -- frontend/src/app/login/
   git checkout HEAD -- frontend/src/app/verify-email/
   git checkout HEAD -- frontend/src/middleware.ts
   ```

2. **Control plane auth issues:**
   ```bash
   git checkout HEAD -- control-plane/src/middleware/auth.ts
   git checkout HEAD -- control-plane/src/routes/migrations.ts
   # ... (repeat for other route files)
   ```

---

## Related Issues

- Security: Project routes were unprotected (fixed)
- Feature: Magic link authentication (implemented)
- Feature: GitHub OAuth (implemented)

---

## Architecture Decisions

### Why NextAuth v5 (Beta)?

- Native App Router support
- Built-in middleware integration
- Simplified configuration
- TypeScript-first design
- Beta is stable enough for production

### Why JWT over Database Sessions?

- No additional database setup required
- Works with existing Supabase auth for tenant databases
- Dashboard auth is separate from tenant database auth
- Simpler infrastructure

### Why Magic Link over Password?

- More secure (no password to steal/guess)
- Better UX (no password to remember)
- No password reset flow needed
- Compliance-friendly (no password storage)

### Why Resend?

- Already used for Snipara project
- Simple API, great deliverability
- Custom templates supported
- Cost-effective
