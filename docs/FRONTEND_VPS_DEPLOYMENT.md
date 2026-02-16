# Frontend VPS Deployment Guide

Complete deployment procedure for the Vaultbrix frontend on VPS (84.234.19.42).

## Prerequisites

- SSH access to `ubuntu@84.234.19.42`
- Frontend directory: `/opt/vaultbrix/frontend`
- Supabase running on the same VPS with network `supabase_default`

## Environment Variables Overview

### Where Environment Variables Are Used

| Variable | Type | Used By | When Applied |
|----------|------|---------|--------------|
| `NEXT_PUBLIC_APP_URL` | Build-time | Client-side JS | Docker build (`--build-arg`) |
| `NEXT_PUBLIC_API_URL` | Build-time | Client-side JS | Docker build (`--build-arg`) |
| `API_URL` | Runtime | Server-side routes | Container start (`.env`) |
| `NEXTAUTH_URL` | Runtime | NextAuth | Container start (`.env`) |
| `NEXTAUTH_SECRET` | Runtime | NextAuth JWT | Container start (`.env`) |
| `AUTH_SECRET` | Runtime | NextAuth | Container start (`.env`) |
| `GITHUB_ID` | Runtime | OAuth provider | Container start (`.env`) |
| `GITHUB_SECRET` | Runtime | OAuth provider | Container start (`.env`) |
| `RESEND_API_KEY` | Runtime | Email provider | Container start (`.env`) |
| `FRONTEND_SECRET` | Runtime | Token exchange | Container start (`.env`) |
| `AUTH_DATABASE_URL` | Runtime | NextAuth adapter | Container start (`.env`) |

### Build-time vs Runtime

**Build-time (`NEXT_PUBLIC_*`):**
- Embedded into JavaScript bundles during `npm run build`
- Must be passed as `--build-arg` to Docker
- Cannot be changed without rebuilding
- Used by client-side code in the browser

**Runtime (all others):**
- Read from `.env` when container starts
- Can be changed by editing `.env` and restarting container
- Used by server-side code (API routes, middleware)

## Critical Environment Variables

The frontend requires these environment variables in `.env`:

```bash
# Public URLs (embedded at BUILD time via --build-arg)
NEXT_PUBLIC_APP_URL=https://app.vaultbrix.com
NEXT_PUBLIC_API_URL=http://84.234.19.42:4100

# NextAuth Configuration (runtime)
NEXTAUTH_URL=https://app.vaultbrix.com
NEXTAUTH_SECRET=<generate with: openssl rand -base64 32>
AUTH_SECRET=<same as NEXTAUTH_SECRET>

# GitHub OAuth
GITHUB_ID=<from GitHub OAuth app>
GITHUB_SECRET=<from GitHub OAuth app>

# Magic Link (Resend)
RESEND_API_KEY=<from Resend dashboard>
EMAIL_FROM=Vaultbrix <noreply@starbox-group.com>

# Database for NextAuth adapter (Magic Link tokens)
AUTH_DATABASE_URL=${DATABASE_URL}
```

## Important: NEXT_PUBLIC_* Variables

**NEXT_PUBLIC_* variables are embedded at BUILD time, not runtime!**

When deploying, you MUST pass them as build arguments:

```bash
docker compose build --no-cache \
  --build-arg NEXT_PUBLIC_APP_URL=https://app.vaultbrix.com \
  --build-arg NEXT_PUBLIC_API_URL=http://84.234.19.42:4100
```

## Deployment Steps

### 1. Sync Code to VPS

```bash
# From local machine
rsync -avz --delete \
  --exclude='node_modules' \
  --exclude='.next' \
  --exclude='.git' \
  /Users/alopez/Devs/Vaultbrix/frontend/ \
  ubuntu@84.234.19.42:/opt/vaultbrix/frontend/
```

**WARNING:** This will overwrite `.env`! Back it up first:
```bash
ssh ubuntu@84.234.19.42 "cp /opt/vaultbrix/frontend/.env /opt/vaultbrix/frontend/.env.backup"
```

### 2. Restore/Create .env File

If `.env` was overwritten, restore from backup or `.env.local`:

```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && cp .env.local .env"
```

Then verify and update production values:
```bash
# Update URLs to production values
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && \
  sed -i 's|NEXTAUTH_URL=.*|NEXTAUTH_URL=https://app.vaultbrix.com|' .env && \
  sed -i 's|NEXT_PUBLIC_APP_URL=.*|NEXT_PUBLIC_APP_URL=https://app.vaultbrix.com|' .env && \
  sed -i 's|NEXT_PUBLIC_API_URL=.*|NEXT_PUBLIC_API_URL=http://84.234.19.42:4100|' .env"

# Add AUTH_DATABASE_URL if missing (use same value as DATABASE_URL from supabase .env)
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && \
  grep -q AUTH_DATABASE_URL .env || \
  echo 'AUTH_DATABASE_URL=\$DATABASE_URL' >> .env"
```

### 3. Build with Correct Build Args

```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && \
  docker compose build --no-cache \
    --build-arg NEXT_PUBLIC_APP_URL=https://app.vaultbrix.com \
    --build-arg NEXT_PUBLIC_API_URL=http://84.234.19.42:4100"
```

### 4. Start Frontend

```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && docker compose up -d"
```

### 5. Verify Deployment

```bash
# Check container status
ssh ubuntu@84.234.19.42 "docker ps | grep frontend"

# Check logs for provider loading
ssh ubuntu@84.234.19.42 "docker logs vaultbrix-frontend 2>&1 | head -20"

# Should see:
# [Auth] PostgreSQL adapter configured for Magic Link support

# Verify environment
ssh ubuntu@84.234.19.42 "docker exec vaultbrix-frontend env | grep -E '^(NEXT|GITHUB_ID|AUTH)'"

# Test auth providers endpoint
ssh ubuntu@84.234.19.42 "curl -s 'https://app.vaultbrix.com/api/auth/providers' | jq ."
```

## GitHub OAuth Configuration

**Callback URL must be HTTPS**: `https://app.vaultbrix.com/api/auth/callback/github`

To verify the callback URL being generated:
```bash
ssh ubuntu@84.234.19.42 'CSRF=$(curl -s -c /tmp/auth.txt "https://app.vaultbrix.com/api/auth/csrf" | jq -r .csrfToken) && \
  curl -s -D - -o /dev/null -b /tmp/auth.txt -X POST "https://app.vaultbrix.com/api/auth/signin/github" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "csrfToken=$CSRF&callbackUrl=/dashboard" 2>&1 | grep -i location'
```

This should show: `redirect_uri=https%3A%2F%2Fapp.vaultbrix.com%2Fapi%2Fauth%2Fcallback%2Fgithub`

## Troubleshooting

### "Configuration" Error on Login

**Cause:** Environment variables not loaded properly.

**Check:**
```bash
ssh ubuntu@84.234.19.42 "docker exec vaultbrix-frontend env | grep -E '^GITHUB'"
```

If empty, the `.env` file wasn't read. Ensure `.env` exists and restart:
```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && docker compose up -d"
```

### OAuth redirect_uri Mismatch

**Cause:** GitHub OAuth app callback URL doesn't match what NextAuth generates.

**Solution:**
1. The callback URL MUST use HTTPS: `https://app.vaultbrix.com/api/auth/callback/github`
2. Update in GitHub Developer Settings > OAuth Apps > Your App > Authorization callback URL

### Magic Link Not Working

**Cause:** `AUTH_DATABASE_URL` not set or database connection failing.

**Check:**
```bash
# Verify connectivity
ssh ubuntu@84.234.19.42 "docker exec vaultbrix-frontend sh -c 'nc -z -v supabase-db 5432'"

# Verify NextAuth tables exist
ssh ubuntu@84.234.19.42 "docker exec supabase-db psql -U postgres -c '\\dt verification_token'"
```

### Network Connectivity Issues

The frontend must be on the `supabase_default` network to reach `supabase-db`:

```bash
# Check if connected
ssh ubuntu@84.234.19.42 "docker network inspect supabase_default | grep vaultbrix-frontend"

# Connect if needed
ssh ubuntu@84.234.19.42 "docker network connect supabase_default vaultbrix-frontend"
```

## Complete Rebuild Command

One-liner for full rebuild after code changes:

```bash
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix/frontend && \
  docker compose build --no-cache \
    --build-arg NEXT_PUBLIC_APP_URL=https://app.vaultbrix.com \
    --build-arg NEXT_PUBLIC_API_URL=http://84.234.19.42:4100 && \
  docker compose up -d && \
  sleep 3 && \
  docker logs vaultbrix-frontend 2>&1 | head -15"
```

## Important Files

| File | Purpose |
|------|---------|
| `.env` | Runtime environment (copied to container) |
| `.env.local` | Local development / backup of production secrets |
| `docker-compose.yml` | Container config with env var mapping |
| `Dockerfile` | Multi-stage build with NEXT_PUBLIC_* args |
| `src/lib/auth/auth.config.ts` | Base auth config (Edge-compatible) |
| `src/lib/auth/auth.ts` | Full auth config with PostgreSQL adapter |
| `src/middleware.ts` | Route protection (dashboard only) |

## Environment Variable Usage in Codebase

### `NEXT_PUBLIC_API_URL` (Build-time)
- **File**: `src/lib/api.ts`
- **Purpose**: Base URL for client-side API calls to Control Plane
- **Production**: `https://api.vaultbrix.com`
- **Note**: Must be HTTPS (browser blocks mixed content)

### `API_URL` (Runtime)
- **File**: `src/app/api/auth/token/route.ts`
- **Purpose**: Server-side token exchange with Control Plane
- **Production**: `http://84.234.19.42:4100` (internal, can be HTTP)

### `NEXTAUTH_URL` (Runtime)
- **Files**: NextAuth internal
- **Purpose**: Base URL for OAuth callbacks
- **Production**: `https://app.vaultbrix.com`

### `NEXTAUTH_SECRET` / `AUTH_SECRET` (Runtime)
- **Files**: `src/lib/auth/auth.config.ts`, `src/lib/auth/auth.ts`
- **Purpose**: JWT signing and session encryption
- **Generate**: `openssl rand -base64 32`

### `GITHUB_ID` / `GITHUB_SECRET` (Runtime)
- **File**: `src/lib/auth/auth.config.ts`
- **Purpose**: GitHub OAuth provider configuration
- **Source**: GitHub Developer Settings > OAuth Apps

### `RESEND_API_KEY` (Runtime)
- **File**: `src/lib/auth/auth.ts`
- **Purpose**: Magic Link email sending
- **Source**: Resend dashboard

### `FRONTEND_SECRET` (Runtime)
- **File**: `src/app/api/auth/token/route.ts`
- **Purpose**: Authenticate token exchange requests to Control Plane
- **Must match**: Control Plane's `FRONTEND_SECRET` in `/opt/vaultbrix/control-plane/.env`

### `AUTH_DATABASE_URL` (Runtime)
- **File**: `src/lib/auth/auth.ts`
- **Purpose**: PostgreSQL connection for NextAuth adapter (Magic Link tokens)
- **Format**: `postgresql://postgres:YOUR_PASSWORD@supabase-db:5432/postgres`

## Architecture: Auth Flow

```
Browser → app.vaultbrix.com (Caddy HTTPS)
    │
    ▼
Frontend (Next.js :3001)
    │
    ├─► NextAuth Session (JWT in cookie)
    │   └─► GitHub OAuth / Magic Link
    │
    └─► Client API calls
        │
        ▼
        api.vaultbrix.com (Caddy HTTPS)
            │
            ▼
        Control Plane (:4100)
            │
            ▼
        Supabase (Kong :8000)
```

## Token Exchange Flow

```
1. User logs in via GitHub OAuth
2. NextAuth creates session (JWT cookie)
3. Frontend calls /api/auth/token (server-side)
4. Server route reads session, calls Control Plane
5. Control Plane returns Vaultbrix JWT
6. Frontend stores token for API calls
```
