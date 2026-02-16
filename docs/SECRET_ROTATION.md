# Secret Rotation Guide

This guide covers the automated secret rotation system for Vaultbrix.

## Overview

The rotation script (`scripts/rotate-secrets.sh`) manages internal secrets that can be safely regenerated. It **does not touch** external API keys from third-party services.

## Quick Start

```bash
# Check current status
./scripts/rotate-secrets.sh --check

# Preview changes (dry run)
./scripts/rotate-secrets.sh

# Apply rotation locally
./scripts/rotate-secrets.sh --apply

# Apply and add missing variables
./scripts/rotate-secrets.sh --apply --add-missing

# Apply and deploy to VPS
./scripts/rotate-secrets.sh --apply --deploy
```

## What Gets Rotated

### Rotatable Secrets (Internal)

These are generated locally with `openssl` and can be rotated anytime:

| Secret | Location | Generation | Purpose |
|--------|----------|------------|---------|
| `NEXTAUTH_SECRET` | frontend | `openssl rand -base64 32` | NextAuth v4 signing |
| `AUTH_SECRET` | frontend | `openssl rand -base64 32` | NextAuth v5 signing |
| `FRONTEND_SECRET` | frontend + control-plane | `openssl rand -hex 32` | Token exchange between services |
| `JWT_SECRET` | control-plane | `openssl rand -base64 64` | API JWT signing |
| `SERVICE_API_KEYS` | control-plane | `openssl rand -hex 32` | Service-to-service auth |

### NOT Rotated (External Dependencies)

These come from external services and require manual rotation through their dashboards:

| Secret | Service | Dashboard |
|--------|---------|-----------|
| `GITHUB_ID`, `GITHUB_SECRET` | GitHub OAuth | [github.com/settings/developers](https://github.com/settings/developers) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth | [console.cloud.google.com](https://console.cloud.google.com/apis/credentials) |
| `RESEND_API_KEY` | Resend Email | [resend.com/api-keys](https://resend.com/api-keys) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe | [dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys) |
| `SNIPARA_API_KEY` | Snipara | [snipara.com/settings](https://snipara.com/settings) |
| `SENTRY_DSN` | Sentry | [sentry.io](https://sentry.io) |
| `REDIS_URL` | Upstash Redis | [console.upstash.com](https://console.upstash.com) |

**Note**: `REDIS_URL` is checked for presence but NOT auto-rotated. To rotate, get a new token from Upstash and update manually.

## Command Reference

### `--check`

Check for missing variables without making changes.

```bash
./scripts/rotate-secrets.sh --check
```

Output shows which required variables are present (✓) or missing (✗):

```
Checking: frontend/.env.local
  ✓ NEXTAUTH_SECRET
  ✓ AUTH_SECRET
  ✗ FRONTEND_SECRET (missing)
```

### `--apply`

Apply changes (without this flag, script runs in dry-run mode).

```bash
# Dry run (preview only)
./scripts/rotate-secrets.sh

# Actually apply changes
./scripts/rotate-secrets.sh --apply
```

### `--add-missing`

Add missing variables to .env files. Use with `--apply`.

```bash
./scripts/rotate-secrets.sh --apply --add-missing
```

This will:
1. Add any missing rotatable variables
2. Generate secure random values
3. Include helpful comments

### `--deploy`

Deploy updated .env files to VPS and restart containers.

```bash
./scripts/rotate-secrets.sh --apply --deploy
```

This will:
1. Rotate secrets locally
2. SSH to VPS (84.234.19.42)
3. Copy .env files to `/opt/vaultbrix/`
4. Restart Docker containers

### `--help`

Show usage information.

```bash
./scripts/rotate-secrets.sh --help
```

## Files Modified

| File | Variables |
|------|-----------|
| `frontend/.env.local` | `NEXTAUTH_SECRET`, `AUTH_SECRET`, `FRONTEND_SECRET` |
| `frontend/.env` | `NEXTAUTH_SECRET`, `AUTH_SECRET`, `FRONTEND_SECRET` |
| `control-plane/.env` | `JWT_SECRET`, `SERVICE_API_KEYS`, `FRONTEND_SECRET`, `REDIS_URL` |

## Redis Configuration

`REDIS_URL` is required for production rate limiting. The control-plane uses Upstash Redis via the native Redis protocol (ioredis).

### Format

```
REDIS_URL=rediss://default:<UPSTASH_TOKEN>@<HOST>.upstash.io:6379
```

Note: Use `rediss://` (with double 's') for TLS connections.

### Getting Upstash Credentials

1. Sign up at [console.upstash.com](https://console.upstash.com)
2. Create a new Redis database
3. Copy the "Redis Connect" URL (not the REST API URL)
4. Add to `control-plane/.env`

### Fallback

If `REDIS_URL` is not configured, the control-plane falls back to in-memory rate limiting:
```
[INFO] Rate limiting using in-memory store (REDIS_URL not configured)
```

This is acceptable for development but NOT recommended for production.

## Backups

Before any changes, the script creates timestamped backups in `.env-backups/`:

```
.env-backups/
├── .env.local-20260209-143022.backup
├── .env-20260209-143022.backup
├── rotation-20260209-143022.log
└── .new-secrets-20260209-143022  # Delete after verification!
```

The `.env-backups/` directory is gitignored.

## Workflow Examples

### Regular Rotation (Recommended: Monthly)

```bash
# 1. Check current state
./scripts/rotate-secrets.sh --check

# 2. Preview changes
./scripts/rotate-secrets.sh

# 3. Apply locally and test
./scripts/rotate-secrets.sh --apply
cd frontend && pnpm dev  # Test auth works

# 4. Deploy to production
./scripts/rotate-secrets.sh --apply --deploy

# 5. Clean up secrets file
rm .env-backups/.new-secrets-*
```

### Initial Setup (New Environment)

```bash
# Copy example files
cp frontend/.env.example frontend/.env.local
cp control-plane/.env.example control-plane/.env

# Add missing secrets with generated values
./scripts/rotate-secrets.sh --apply --add-missing

# Add external API keys manually
# Edit frontend/.env.local and control-plane/.env
```

### Recovery from Backup

```bash
# List available backups
ls -la .env-backups/

# Restore from backup
cp .env-backups/.env.local-20260209-143022.backup frontend/.env.local
cp .env-backups/.env-20260209-143022.backup control-plane/.env
```

## Security Notes

1. **Never commit .env files** - They're gitignored by default
2. **Delete secrets files** - Remove `.new-secrets-*` files after deployment
3. **Rotate regularly** - Monthly rotation recommended for internal secrets
4. **Test before deploying** - Always verify auth works locally first
5. **Keep backups** - The script creates backups automatically

## Shared Secrets

`FRONTEND_SECRET` must be identical in both:
- `frontend/.env.local` (or `frontend/.env`)
- `control-plane/.env`

The rotation script ensures this by using the same generated value for both files.

## VPS Configuration

The script uses these settings for deployment:

```bash
VPS_HOST="84.234.19.42"
VPS_USER="ubuntu"
VPS_KEY="$HOME/.ssh/id_rsa_infomaniak"
VPS_PATH="/opt/vaultbrix"
```

To modify, edit `scripts/rotate-secrets.sh` lines 27-30.

## Troubleshooting

### SSH Connection Failed

```
Cannot connect to VPS. Check SSH key and host.
```

Verify:
1. SSH key exists: `ls ~/.ssh/id_rsa_infomaniak`
2. VPS is reachable: `ping 84.234.19.42`
3. SSH works manually: `ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42`

### Variable Not Found

```
Key FRONTEND_SECRET not found in .env.local - use --add-missing to add it
```

Run with `--add-missing` to add the variable:
```bash
./scripts/rotate-secrets.sh --apply --add-missing
```

### Auth Broken After Rotation

1. Check `FRONTEND_SECRET` matches in both frontend and control-plane
2. Verify containers were restarted: `docker compose ps`
3. Clear browser cookies/session storage
4. Restore from backup if needed

## Logs

Each rotation creates a log file:

```bash
# View latest log
cat .env-backups/rotation-*.log | tail -50

# List all logs
ls -la .env-backups/*.log
```
