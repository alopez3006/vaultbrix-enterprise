# Vaultbrix Control Plane Configuration

## Environment Variables

All configuration is done via environment variables. Copy `.env.example` to `.env` and configure.

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | Secret for JWT signing (min 64 chars) | `openssl rand -base64 64` |

### Authentication

| Variable | Default | Description |
|----------|---------|-------------|
| `JWT_SECRET` | **Required** | Secret key for JWT signing |
| `JWT_ISSUER` | `vaultbrix` | Token issuer claim |
| `JWT_AUDIENCE` | `vaultbrix-api` | Token audience claim |
| `JWT_EXPIRY` | `24h` | Token expiration time |
| `SERVICE_API_KEYS` | - | Comma-separated API keys for service accounts |

### Server

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4100` | HTTP server port |
| `NODE_ENV` | `development` | Environment (`development`, `production`) |
| `LOG_LEVEL` | `info` | Pino log level |

### CORS

| Variable | Default | Description |
|----------|---------|-------------|
| `CORS_ORIGINS` | - | Comma-separated allowed origins |
| `CORS_CREDENTIALS` | `true` | Allow credentials |

### Stripe Billing

| Variable | Description |
|----------|-------------|
| `STRIPE_SECRET_KEY` | Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `STRIPE_PRICE_FREE` | Price ID for Free plan |
| `STRIPE_PRICE_PRO` | Price ID for Pro plan |
| `STRIPE_PRICE_ENTERPRISE` | Price ID for Enterprise plan |

### Sentry Error Tracking

| Variable | Description |
|----------|-------------|
| `SENTRY_DSN` | Sentry Data Source Name |
| `SENTRY_ENVIRONMENT` | Environment name for Sentry |
| `SENTRY_RELEASE` | Release version for Sentry |

### Edge Functions

| Variable | Default | Description |
|----------|---------|-------------|
| `FUNCTIONS_BASE_URL` | `https://functions.vaultbrix.com` | Base URL for function invocation |

### Snipara Integration

| Variable | Description |
|----------|-------------|
| `SNIPARA_API_KEY` | Snipara API key |
| `SNIPARA_PROJECT_SLUG` | Snipara project slug |

---

## Example `.env` File

```bash
# =============================================================================
# VAULTBRIX CONTROL PLANE CONFIGURATION
# =============================================================================

# Database (Required)
DATABASE_URL=postgresql://postgres:your-password@localhost:5432/vaultbrix

# JWT Authentication (Required)
JWT_SECRET=your-64-character-minimum-secret-key-here-for-jwt-signing-security
JWT_ISSUER=vaultbrix
JWT_AUDIENCE=vaultbrix-api
JWT_EXPIRY=24h

# Service API Keys (comma-separated for service-to-service auth)
SERVICE_API_KEYS=svc-key-1-for-ci-cd,svc-key-2-for-monitoring

# Server
PORT=4100
NODE_ENV=development
LOG_LEVEL=info

# CORS (comma-separated origins)
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,https://app.vaultbrix.com

# Stripe Billing
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx
STRIPE_PRICE_FREE=price_free_xxx
STRIPE_PRICE_PRO=price_pro_xxx
STRIPE_PRICE_ENTERPRISE=price_enterprise_xxx

# Sentry Error Tracking (optional)
SENTRY_DSN=https://xxx@sentry.io/xxx
SENTRY_ENVIRONMENT=development
SENTRY_RELEASE=0.4.0

# Edge Functions
FUNCTIONS_BASE_URL=https://functions.vaultbrix.com

# Snipara Context Engine
SNIPARA_API_KEY=rlm_xxxx
SNIPARA_PROJECT_SLUG=vaultbrix
```

---

## Plan Features Configuration

Plan features are configured in `src/config/enterprise.ts`:

```typescript
export const ENTERPRISE_FEATURES: EnterprisePlanFeatures = {
  // Core limits
  databases: 10,
  storage_gb: 100,
  bandwidth_gb: 500,

  // Snipara AI Context Engine
  snipara_requests: -1, // Unlimited
  snipara_memory_entries: -1,
  snipara_mcp: true,
  snipara_custom_embeddings: true,

  // Backup & Recovery
  backup_retention_days: 30,
  max_backups: -1, // Unlimited
  continuous_backup: true,
  pitr_enabled: true,
  pitr_retention_hours: 168, // 7 days
  cross_region_backup: true,

  // Database Branching
  max_branches: -1, // Unlimited
  branch_ttl_days: 30,
  branch_snapshots: true,

  // Security & Compliance
  sso_saml: true,
  sso_oidc: true,
  custom_domains: true,
  ip_allowlisting: true,
  audit_logging: true,
  audit_log_retention_days: 90,
  byok_encryption: true,

  // Rate Limits
  rate_limits: {
    api: 1000,
    auth: 50,
    backup: 100,
    migration: 50,
    snipara: -1,
  },
};
```

---

## Rate Limit Configuration

Rate limits are configured in `src/middleware/rateLimit.ts`:

```typescript
export const PLAN_RATE_LIMITS = {
  free: {
    api: 100,      // requests per minute
    auth: 10,      // auth requests per minute
    backup: 5,     // backup operations per minute
    migration: 5,  // migration operations per minute
    snipara: 10,   // Snipara requests per minute
  },
  pro: {
    api: 200,
    auth: 15,
    backup: 20,
    migration: 10,
    snipara: 100,
  },
  enterprise: {
    api: 1000,
    auth: 50,
    backup: 100,
    migration: 50,
    snipara: -1, // Unlimited
  },
};
```

---

## CORS Configuration

CORS is configured in `src/config/cors.ts`:

```typescript
export const corsConfig = cors({
  origin: (origin) => {
    const ALLOWED = [
      'https://app.vaultbrix.com',
      'https://dashboard.vaultbrix.com',
    ];

    // Add from environment
    if (process.env.CORS_ORIGINS) {
      ALLOWED.push(...process.env.CORS_ORIGINS.split(','));
    }

    // Development origins
    if (process.env.NODE_ENV === 'development') {
      ALLOWED.push('http://localhost:3000', 'http://localhost:3001');
    }

    // Check wildcard subdomain
    if (origin?.match(/\.vaultbrix\.(com|ch)$/)) {
      return origin;
    }

    return ALLOWED.includes(origin) ? origin : null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID', 'X-API-Key'],
  credentials: true,
});
```

---

## Security Headers Configuration

Security headers are configured in `src/middleware/securityHeaders.ts`:

```typescript
export const securityHeadersMiddleware = secureHeaders({
  strictTransportSecurity: 'max-age=31536000; includeSubDomains',
  xContentTypeOptions: 'nosniff',
  xFrameOptions: 'DENY',
  xXssProtection: '1; mode=block',
  contentSecurityPolicy: process.env.NODE_ENV === 'production'
    ? "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'"
    : undefined,
  referrerPolicy: 'strict-origin-when-cross-origin',
});
```

---

## Logging Configuration

Pino logger is configured in `src/lib/logger.ts`:

```typescript
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV !== 'production'
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined,
  redact: {
    paths: [
      'password',
      'token',
      'authorization',
      'apiKey',
      'secret',
      'clientSecret',
      'x509Cert',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'vaultbrix-control-plane',
    version: '0.4.0',
  },
});
```

---

## Database Migrations

Migrations are stored in `src/db/migrations/` and run on startup:

| Migration | Description |
|-----------|-------------|
| `001_initial.sql` | Core tenant tables |
| `002_auth.sql` | Auth settings |
| `003_backups.sql` | Backup management |
| `004_branches.sql` | Database branching |
| `005_competitive_features.sql` | Advanced features |
| `006_rls_policies.sql` | Row-level security |
| `007_feature_tables.sql` | Edge functions, storage, users |

---

## Docker Configuration

### docker-compose.yml

```yaml
version: '3.8'

services:
  control-plane:
    build: .
    container_name: vaultbrix-control-plane
    ports:
      - "4100:4100"
    env_file:
      - .env
    environment:
      PORT: 4100
      NODE_ENV: production
    restart: unless-stopped
    networks:
      - vaultbrix
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4100/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s
    stop_grace_period: 30s

networks:
  vaultbrix:
    external: true
    name: supabase_default
```

### Dockerfile

```dockerfile
FROM oven/bun:1 as base
WORKDIR /app

# Install dependencies
FROM base as deps
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile --production

# Build
FROM base as build
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

# Production
FROM base as production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./

ENV NODE_ENV=production
EXPOSE 4100

CMD ["bun", "run", "dist/index.js"]
```

---

## Development Setup

```bash
# Install dependencies
bun install

# Copy environment file
cp .env.example .env

# Edit configuration
nano .env

# Run database migrations
bun run migrate

# Start development server (hot reload)
bun run dev

# Run tests
bun test

# Build for production
bun run build

# Start production server
bun run start
```

---

## Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Generate strong `JWT_SECRET` (64+ chars)
- [ ] Configure `CORS_ORIGINS` for your domains
- [ ] Set up Stripe keys for billing
- [ ] Configure Sentry DSN for error tracking
- [ ] Set up SSL/TLS certificates
- [ ] Configure reverse proxy (Caddy/Nginx)
- [ ] Set up monitoring and alerting
- [ ] Configure backup storage (S3/GCS)
- [ ] Set up log aggregation
