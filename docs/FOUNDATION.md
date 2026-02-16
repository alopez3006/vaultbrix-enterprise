# Vaultbrix Foundation Documentation

**Version:** 1.0.0
**Last Updated:** 2026-02-11
**Status:** Production Ready

## Overview

This document covers the foundational infrastructure components implemented for Vaultbrix production readiness:

1. **Health Endpoints** - Kubernetes-compatible liveness, readiness, and metrics probes
2. **CI/CD Workflows** - Automated staging and production deployments
3. **Secret Scanning** - Pre-commit hooks preventing credential leaks
4. **OpenAPI Documentation** - Swagger UI for API exploration
5. **Integration Test Suite** - Comprehensive test infrastructure

---

## 1. Health Endpoints

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Health System                            │
├─────────────────────────────────────────────────────────────┤
│  /health   →  LivenessProbe   →  Always 200 if running     │
│  /ready    →  ReadinessProbe  →  200/503 based on deps     │
│  /metrics  →  PrometheusExporter → Metrics in prom format  │
└─────────────────────────────────────────────────────────────┘
```

### Files

| File | Purpose |
|------|---------|
| `control-plane/src/types/health.ts` | TypeScript type definitions |
| `control-plane/src/services/health.ts` | Core health check service |
| `control-plane/src/routes/health.ts` | HTTP route handlers |
| `control-plane/src/services/health.test.ts` | Service unit tests |
| `control-plane/src/routes/health.test.ts` | Route integration tests |

### Endpoints

#### GET /health (Liveness Probe)

Returns 200 if the service is running. Used by Kubernetes to determine if the pod should be restarted.

```bash
curl http://localhost:4100/health
```

Response:
```json
{
  "status": "ok",
  "service": "vaultbrix-control-plane",
  "version": "0.4.0",
  "timestamp": "2026-02-11T12:00:00.000Z",
  "uptime_seconds": 3600
}
```

#### GET /ready (Readiness Probe)

Returns 200 if all dependencies are healthy, 503 otherwise. Used by Kubernetes to determine if the pod should receive traffic.

```bash
curl http://localhost:4100/ready
```

Response (healthy):
```json
{
  "ready": true,
  "status": "ready",
  "timestamp": "2026-02-11T12:00:00.000Z",
  "checks": {
    "postgres": {
      "status": "healthy",
      "latency_ms": 5,
      "timestamp": "2026-02-11T12:00:00.000Z"
    },
    "redis": {
      "status": "healthy",
      "latency_ms": 2,
      "timestamp": "2026-02-11T12:00:00.000Z"
    }
  }
}
```

Response (unhealthy):
```json
{
  "ready": false,
  "status": "not_ready",
  "timestamp": "2026-02-11T12:00:00.000Z",
  "checks": {
    "postgres": {
      "status": "unhealthy",
      "latency_ms": 5,
      "error": "connection refused",
      "timestamp": "2026-02-11T12:00:00.000Z"
    }
  }
}
```

#### GET /metrics (Prometheus)

Returns metrics in Prometheus format for monitoring systems.

```bash
curl http://localhost:4100/metrics
```

Response:
```
# HELP vaultbrix_uptime_seconds Service uptime in seconds
# TYPE vaultbrix_uptime_seconds counter
vaultbrix_uptime_seconds 3600

# HELP vaultbrix_health_ready Service readiness status (1=ready, 0=not ready)
# TYPE vaultbrix_health_ready gauge
vaultbrix_health_ready 1

# HELP vaultbrix_health_postgres_up PostgreSQL connection health
# TYPE vaultbrix_health_postgres_up gauge
vaultbrix_health_postgres_up 1

# HELP vaultbrix_health_postgres_latency_ms PostgreSQL query latency
# TYPE vaultbrix_health_postgres_latency_ms gauge
vaultbrix_health_postgres_latency_ms 5

# HELP vaultbrix_health_redis_up Redis connection health
# TYPE vaultbrix_health_redis_up gauge
vaultbrix_health_redis_up 1

# HELP vaultbrix_health_redis_latency_ms Redis operation latency
# TYPE vaultbrix_health_redis_latency_ms gauge
vaultbrix_health_redis_latency_ms 2
```

### Key Features

#### 5-Second Cache

The readiness check caches results for 5 seconds to prevent probe storms:

```typescript
const CACHE_TTL = 5000; // 5 seconds
let cachedResult: ReadinessResponse | null = null;
let cacheTime = 0;

export async function getReadiness(): Promise<ReadinessResponse> {
  const now = Date.now();
  if (cachedResult && now - cacheTime < CACHE_TTL) {
    return cachedResult;
  }
  // ... perform checks
}
```

#### Rate Limit Exemption

Health endpoints are exempt from rate limiting:

```typescript
const HEALTH_PATHS = ['/health', '/ready', '/metrics'];

export const apiRateLimit = rateLimit({
  windowMs: 60_000,
  max: 100,
  skip: (c) => HEALTH_PATHS.includes(c.req.path),
});
```

### Kubernetes Configuration

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
spec:
  template:
    spec:
      containers:
        - name: control-plane
          livenessProbe:
            httpGet:
              path: /health
              port: 4100
            initialDelaySeconds: 10
            periodSeconds: 10
            timeoutSeconds: 5
            failureThreshold: 3
          readinessProbe:
            httpGet:
              path: /ready
              port: 4100
            initialDelaySeconds: 5
            periodSeconds: 5
            timeoutSeconds: 3
            failureThreshold: 2
```

---

## 2. CI/CD Workflows

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CI/CD Pipeline                           │
├─────────────────────────────────────────────────────────────┤
│  Push to any branch                                         │
│      ↓                                                      │
│  ci.yml: lint, typecheck, test, secret-scan                │
│      ↓                                                      │
│  Push to develop → deploy-staging.yml (auto)               │
│      ↓                                                      │
│  Push to main → deploy-production.yml (manual approval)    │
└─────────────────────────────────────────────────────────────┘
```

### Workflow Files

| File | Trigger | Purpose |
|------|---------|---------|
| `.github/workflows/ci.yml` | All pushes/PRs | Lint, test, build, secret scan |
| `.github/workflows/deploy-staging.yml` | Push to develop | Auto-deploy to staging |
| `.github/workflows/deploy-production.yml` | Push to main | Deploy with approval |

### GitHub Secrets Required

| Secret | Description | How to Get |
|--------|-------------|------------|
| `SSH_PRIVATE_KEY` | VPS access key | `cat ~/.ssh/id_rsa_infomaniak` |
| `VPS_HOST` | VPS IP address | `84.234.19.42` |
| `SSH_KNOWN_HOSTS` | VPS host key | `ssh-keyscan -H 84.234.19.42` |

### Setting Up Secrets

```bash
# Set VPS host
gh secret set VPS_HOST --body "84.234.19.42"

# Set known hosts
ssh-keyscan -H 84.234.19.42 | gh secret set SSH_KNOWN_HOSTS

# Set SSH private key
gh secret set SSH_PRIVATE_KEY < ~/.ssh/id_rsa_infomaniak
```

### Deployment Process

1. **SSH to VPS** with configured key
2. **Pull latest code** from branch
3. **Build containers** with Docker Compose
4. **Deploy services** (frontend + control-plane)
5. **Verify health** checks pass
6. **Report status** back to GitHub

### Manual Deployment

```bash
# SSH to VPS
ssh -i ~/.ssh/id_rsa_infomaniak ubuntu@84.234.19.42

# Deploy frontend
cd /opt/vaultbrix
git pull origin main
docker compose -f frontend/docker-compose.yml up -d --build

# Deploy control-plane
docker compose -f control-plane/docker-compose.yml up -d --build

# Verify health
curl http://localhost:4100/health
curl http://localhost:4100/ready
```

---

## 3. Secret Scanning

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   Secret Scanning                           │
├─────────────────────────────────────────────────────────────┤
│  Pre-commit hook → secretlint → Block if secrets found     │
│  CI workflow → secretlint → Fail PR if secrets found       │
└─────────────────────────────────────────────────────────────┘
```

### Files

| File | Purpose |
|------|---------|
| `.secretlintrc.json` | Secretlint configuration |
| `.husky/pre-commit` | Git pre-commit hook |
| `.husky/_/husky.sh` | Husky initialization |

### Configuration

```json
// .secretlintrc.json
{
  "rules": [
    {
      "id": "@secretlint/secretlint-rule-preset-recommend"
    }
  ]
}
```

### Pre-commit Hook

```bash
#!/bin/sh
# .husky/pre-commit

echo "Running secret scan on staged files..."
npx secretlint --secretlintignore .gitignore $(git diff --cached --name-only)

if [ $? -ne 0 ]; then
  echo "Secret detected! Commit blocked."
  exit 1
fi

echo "Secret scan passed!"
```

### Detected Patterns

The preset detects:

- AWS access keys and secret keys
- Stripe keys (`sk_live_`, `sk_test_`, `whsec_`)
- GitHub tokens (`ghp_`, `gho_`, `ghu_`)
- Private keys (RSA, DSA, EC, OpenSSH)
- Database connection strings with passwords
- Generic API keys and tokens
- Slack tokens and webhooks
- Snipara keys (`rlm_`)

### Bypassing for Test Files

For legitimate test credentials, use inline disable:

```typescript
// secretlint-disable-next-line
const testUrl = `postgresql://test:test@localhost:5432/test`;
```

### Manual Scan

```bash
# Scan entire codebase
npx secretlint "**/*" --secretlintignore .gitignore

# Scan specific file
npx secretlint path/to/file.ts
```

---

## 4. OpenAPI Documentation

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                 OpenAPI Documentation                       │
├─────────────────────────────────────────────────────────────┤
│  /api/docs        →  Swagger UI (interactive)              │
│  /api/docs/openapi.json  →  OpenAPI spec                   │
└─────────────────────────────────────────────────────────────┘
```

### Files

| File | Purpose |
|------|---------|
| `control-plane/src/openapi/config.ts` | OpenAPI metadata and schemas |
| `control-plane/src/routes/docs.ts` | Swagger UI route handler |

### Accessing Documentation

```bash
# Open Swagger UI
open http://localhost:4100/api/docs

# Get raw OpenAPI spec
curl http://localhost:4100/api/docs/openapi.json
```

### API Metadata

```typescript
// control-plane/src/openapi/config.ts
export const openApiConfig = {
  openapi: '3.1.0',
  info: {
    title: 'Vaultbrix Control Plane API',
    version: '0.4.0',
    description: '...',
  },
  servers: [
    { url: 'https://api.vaultbrix.com', description: 'Production' },
    { url: 'http://localhost:4100', description: 'Local Development' },
  ],
  tags: [
    { name: 'Health', description: 'Health check endpoints' },
    { name: 'Auth', description: 'Authentication and authorization' },
    { name: 'Projects', description: 'Project/tenant management' },
    // ...
  ],
};
```

### Security Schemes

```typescript
export const securitySchemes = {
  bearerAuth: {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
  },
  apiKeyAuth: {
    type: 'apiKey',
    in: 'header',
    name: 'X-API-Key',
  },
  tenantId: {
    type: 'apiKey',
    in: 'header',
    name: 'X-Tenant-ID',
  },
};
```

### Common Schemas

```typescript
// Error response
export const ErrorResponseSchema = z.object({
  error: z.string(),
  request_id: z.string().uuid().optional(),
  details: z.any().optional(),
});

// Pagination
export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
```

---

## 5. Integration Test Suite

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   Test Infrastructure                       │
├─────────────────────────────────────────────────────────────┤
│  setup.ts       →  Environment configuration               │
│  fixtures/      →  Test data generators                    │
│  helpers/       →  Test utilities                          │
│  integration/   →  Integration tests                       │
└─────────────────────────────────────────────────────────────┘
```

### Files

| File | Purpose |
|------|---------|
| `__tests__/setup.ts` | Test environment setup |
| `__tests__/fixtures/tokens.ts` | JWT token generators |
| `__tests__/helpers/request.ts` | HTTP request helpers |
| `__tests__/integration/health.test.ts` | Health endpoint tests |
| `__tests__/integration/auth.test.ts` | Auth token tests |
| `__tests__/integration/rate-limiting.test.ts` | Rate limit tests |

### Test Setup

```typescript
// __tests__/setup.ts
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

// Configure test database
const testHost = 'localhost';
const testPort = '5432';
const testDb = 'vaultbrix_test';
const testUser = 'postgres';
process.env.DATABASE_URL = `postgresql://${testUser}:${testUser}@${testHost}:${testPort}/${testDb}`;

// Set test secrets
process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-64-characters-long';
process.env.FRONTEND_SECRET = 'test-frontend-secret-32-chars-min';
```

### Token Fixtures

```typescript
// __tests__/fixtures/tokens.ts
import * as jose from 'jose';

export async function generateUserToken(overrides = {}) {
  const payload = {
    sub: `user-${Date.now()}`,
    email: 'test@example.com',
    role: 'user',
    tenant_id: 'test-tenant',
    ...overrides,
  };

  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  return new jose.SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secret);
}

export async function generateAdminToken(overrides = {}) {
  return generateUserToken({ role: 'admin', ...overrides });
}

export async function generateSuperAdminToken(overrides = {}) {
  return generateUserToken({ is_super_admin: true, ...overrides });
}

export async function generateExpiredToken() {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  return new jose.SignJWT({ sub: 'expired-user' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
    .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
    .sign(secret);
}

export function generateInvalidToken() {
  return 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJpbnZhbGlkIn0.invalid_signature';
}
```

### Request Helper

```typescript
// __tests__/helpers/request.ts
import { Hono } from 'hono';

interface RequestOptions {
  headers?: Record<string, string>;
  token?: string;
  body?: string;
}

export class TestRequest {
  constructor(private app: Hono) {}

  async get(path: string, options?: RequestOptions) {
    return this.request('GET', path, options);
  }

  async post(path: string, options?: RequestOptions) {
    return this.request('POST', path, options);
  }

  private async request(method: string, path: string, options?: RequestOptions) {
    const headers = new Headers(options?.headers);

    if (options?.token) {
      headers.set('Authorization', `Bearer ${options.token}`);
    }

    return this.app.request(path, {
      method,
      headers,
      body: options?.body,
    });
  }
}
```

### Running Tests

```bash
# Run all tests
cd control-plane && bun test

# Run specific test file
bun test src/__tests__/integration/health.test.ts

# Run with verbose output
bun test --verbose

# Run with coverage
bun test --coverage
```

### Test Results

```
✓ 122 tests passing
✓ 266 expect() calls
✓ 12 test files
⏭ 2 skipped
✗ 5 failing (pre-existing migration tests)
```

---

## Quick Reference

### Starting Development

```bash
# Start control-plane
cd control-plane
~/.bun/bin/bun run dev

# Access endpoints
curl http://localhost:4100/health      # Liveness
curl http://localhost:4100/ready       # Readiness
curl http://localhost:4100/metrics     # Prometheus
open http://localhost:4100/api/docs    # Swagger UI
```

### Running Tests

```bash
cd control-plane
bun test                               # All tests
bun test src/__tests__/integration/    # Integration only
```

### Deploying

```bash
# Auto-deploy to staging
git push origin develop

# Deploy to production (requires approval)
git push origin main
```

### Troubleshooting

| Issue | Solution |
|-------|----------|
| Health check fails | Check DATABASE_URL and Redis connection |
| Pre-commit blocked | Run `npx secretlint` to see detected secrets |
| Swagger UI 404 | Ensure docs.ts is registered in index.ts |
| Tests fail | Check test setup and environment variables |
| Deploy fails | Verify GitHub secrets are configured |

---

## Changelog

### 2026-02-11 - Foundation Implementation

- Added health endpoints (/health, /ready, /metrics)
- Created CI/CD deployment workflows
- Implemented secret scanning with secretlint
- Set up OpenAPI documentation with Swagger UI
- Created integration test suite
