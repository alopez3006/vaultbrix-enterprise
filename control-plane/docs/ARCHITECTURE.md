# Vaultbrix Control Plane Architecture

## Overview

The Vaultbrix Control Plane is a multi-tenant management API built with Hono/Bun, designed to manage database projects, handle authentication, and integrate with the Snipara AI context engine.

```
                                    ┌─────────────────────────────────────────┐
                                    │           CONTROL PLANE                 │
                                    │                                         │
┌──────────────┐                    │  ┌─────────────────────────────────┐   │
│   Frontend   │◄──────────────────►│  │         Hono Router             │   │
│  (Next.js)   │   REST API         │  │                                 │   │
└──────────────┘                    │  │  /api/v1/projects               │   │
                                    │  │  /api/v1/users                  │   │
┌──────────────┐                    │  │  /api/v1/database               │   │
│  Claude Code │◄──────────────────►│  │  /api/v1/storage                │   │
│   (MCP)      │   MCP Protocol     │  │  /api/v1/functions              │   │
└──────────────┘                    │  │  /api/v1/auth                   │   │
                                    │  │  /billing                       │   │
                                    │  └───────────┬─────────────────────┘   │
                                    │              │                         │
                                    │  ┌───────────▼─────────────────────┐   │
                                    │  │        Middleware Stack         │   │
                                    │  │                                 │   │
                                    │  │  1. Security Headers            │   │
                                    │  │  2. Sentry Error Tracking       │   │
                                    │  │  3. Request Logging (Pino)      │   │
                                    │  │  4. CORS                        │   │
                                    │  │  5. Rate Limiting               │   │
                                    │  │  6. JWT Authentication          │   │
                                    │  │  7. Tenant Resolution           │   │
                                    │  └───────────┬─────────────────────┘   │
                                    │              │                         │
                                    │  ┌───────────▼─────────────────────┐   │
                                    │  │         Services Layer          │   │
                                    │  │                                 │   │
                                    │  │  - provisioner.ts               │   │
                                    │  │  - billing.ts                   │   │
                                    │  │  - users.ts                     │   │
                                    │  │  - storage.ts                   │   │
                                    │  │  - functions.ts                 │   │
                                    │  │  - auth-settings.ts             │   │
                                    │  │  - audit.ts                     │   │
                                    │  └───────────┬─────────────────────┘   │
                                    │              │                         │
                                    └──────────────┼─────────────────────────┘
                                                   │
                    ┌──────────────────────────────┼──────────────────────────────┐
                    │                              │                              │
                    ▼                              ▼                              ▼
            ┌───────────────┐              ┌───────────────┐              ┌───────────────┐
            │  PostgreSQL   │              │    Stripe     │              │   Snipara     │
            │   Database    │              │    Billing    │              │  Context API  │
            │               │              │               │              │               │
            │ - _vaultbrix  │              │ - Checkout    │              │ - Schema Sync │
            │ - tenant_*    │              │ - Portal      │              │ - MCP Server  │
            └───────────────┘              └───────────────┘              └───────────────┘
```

---

## Directory Structure

```
control-plane/
├── src/
│   ├── index.ts                 # Application entry point
│   ├── config/
│   │   ├── cors.ts              # CORS configuration
│   │   ├── env.ts               # Environment validation
│   │   └── enterprise.ts        # Plan features & limits
│   ├── middleware/
│   │   ├── auth.ts              # JWT/API key authentication
│   │   ├── rateLimit.ts         # Rate limiting
│   │   ├── securityHeaders.ts   # Security headers
│   │   └── logging.ts           # Request logging
│   ├── routes/
│   │   ├── projects.ts          # Project CRUD
│   │   ├── branches.ts          # Database branching
│   │   ├── backups.ts           # Backup management
│   │   ├── migrations.ts        # Migration management
│   │   ├── recovery.ts          # Point-in-time recovery
│   │   ├── domains.ts           # Custom domains
│   │   ├── users.ts             # User management
│   │   ├── storage.ts           # Storage buckets
│   │   ├── functions.ts         # Edge functions
│   │   ├── database.ts          # Database operations
│   │   ├── auth-settings.ts     # Auth configuration
│   │   ├── billing.ts           # Stripe integration
│   │   ├── dashboard.ts         # Status & metrics
│   │   ├── mcp.ts               # Snipara MCP
│   │   └── tenant-data.ts       # Tenant data access
│   ├── services/
│   │   ├── provisioner.ts       # Tenant provisioning
│   │   ├── billing.ts           # Billing logic
│   │   ├── users.ts             # User service
│   │   ├── storage.ts           # Storage service
│   │   ├── functions.ts         # Functions service
│   │   ├── auth-settings.ts     # Auth settings service
│   │   ├── audit.ts             # Audit logging (Enterprise)
│   │   └── activity.ts          # Activity tracking
│   ├── db/
│   │   ├── queries.ts           # Database connection & queries
│   │   └── migrations/          # SQL migrations
│   ├── lib/
│   │   ├── logger.ts            # Pino logger
│   │   └── sentry.ts            # Sentry integration
│   ├── types/
│   │   └── hono.ts              # Hono context types
│   └── scheduler.ts             # Background job scheduler
├── docs/
│   ├── API.md                   # API documentation
│   └── ARCHITECTURE.md          # This file
├── Dockerfile
├── docker-compose.yml
├── package.json
└── tsconfig.json
```

---

## Multi-Tenancy Model

Vaultbrix uses **schema-based isolation** for multi-tenancy:

```
PostgreSQL Instance
├── public                    # Shared extensions (pgvector, etc.)
├── _vaultbrix                # Control plane tables
│   ├── tenants               # Tenant registry
│   ├── tenant_users          # User-tenant relationships
│   ├── auth_settings         # Per-tenant auth config
│   ├── storage_buckets       # Storage configuration
│   ├── edge_functions        # Function deployments
│   ├── backups               # Backup records
│   ├── usage_logs            # Usage metrics
│   └── audit_logs            # Enterprise audit trail
├── tenant_abc123             # Client A's isolated schema
│   ├── profiles
│   ├── posts
│   └── ...
└── tenant_def456             # Client B's isolated schema
    ├── users
    ├── orders
    └── ...
```

### Tenant Isolation

1. **Schema Isolation**: Each tenant has a dedicated PostgreSQL schema
2. **Row-Level Security**: RLS policies enforce tenant boundaries
3. **Connection Context**: `SET search_path TO tenant_xxx` scopes queries
4. **API Keys**: Tenant-specific API keys with scoped permissions

---

## Middleware Stack

Middleware is applied in order (order matters):

```typescript
// 1. Security headers (always first)
app.use('*', securityHeadersMiddleware);

// 2. Sentry error tracking context
app.use('*', sentryMiddleware());

// 3. Request logging with request ID
app.use('*', requestLoggingMiddleware);

// 4. CORS handling
app.use('*', corsMiddleware);

// 5. Rate limiting (global)
app.use('*', apiRateLimit);

// 6. Authentication (per-route)
// Applied via route-level middleware
```

### Authentication Flow

```
Request
   │
   ▼
┌──────────────────────────┐
│ Check X-API-Key header   │──► Service Account Context
└──────────────────────────┘
   │ (no API key)
   ▼
┌──────────────────────────┐
│ Check Authorization:     │
│ Bearer <JWT>             │──► Verify JWT signature, exp, iss
└──────────────────────────┘
   │
   ▼
┌──────────────────────────┐
│ Extract JWT Claims:      │
│ - sub (user ID)          │
│ - email                  │
│ - role (admin/user/svc)  │
│ - tenant_id (optional)   │
└──────────────────────────┘
   │
   ▼
┌──────────────────────────┐
│ Resolve Tenant Context:  │
│ 1. From JWT tenant_id    │
│ 2. From X-Tenant-ID      │
│ 3. From URL subdomain    │
└──────────────────────────┘
   │
   ▼
 Handler
```

---

## Service Layer

### Provisioning Service (`provisioner.ts`)

Handles tenant lifecycle:

```typescript
// Create tenant
await provisioner.createTenant({
  slug: 'my-project',
  name: 'My Project',
  ownerEmail: 'user@example.com',
  plan: 'pro'
});

// Creates:
// 1. Tenant record in _vaultbrix.tenants
// 2. Schema: tenant_<uuid>
// 3. Default tables with RLS
// 4. Auth settings
// 5. Snipara project sync
```

### Database Operations (`database.ts`)

SQL query execution with tenant scoping:

```typescript
// All queries are scoped to tenant schema
const result = await sql.unsafe(`
  SET search_path TO "${schemaName}";
  ${userQuery}
`, params);
```

**Security measures:**
- Query length limits (10,000 chars)
- Schema isolation via `SET search_path`
- Parameter binding to prevent SQL injection
- Role-based access (admin/service only)

### Functions Service (`functions.ts`)

Edge function deployment:

```typescript
// Deploy function
await functionsService.deployFunction(tenantId, {
  name: 'hello-world',
  entrypoint: 'index.ts',
  files: [...],
  envVars: {...}
});

// Stores:
// 1. Function metadata in edge_functions
// 2. Version history in edge_function_versions
// 3. Source files in edge_function_files
// 4. Environment variables in edge_function_env
```

---

## Background Jobs

The scheduler runs periodic tasks:

```typescript
scheduler.register('backup-cleanup', {
  interval: 3600000, // 1 hour
  handler: async () => {
    // Remove expired backups based on plan retention
  }
});

scheduler.register('usage-aggregation', {
  interval: 300000, // 5 minutes
  handler: async () => {
    // Aggregate usage metrics per tenant
  }
});
```

---

## Error Handling

### Error Flow

```
Error occurs
   │
   ▼
┌──────────────────────────┐
│ app.onError handler      │
└──────────────────────────┘
   │
   ├──► 4xx: Return error message
   │
   └──► 5xx:
        ├── Log full error (Pino)
        ├── Capture in Sentry
        └── Return generic message
```

### Error Response Format

```json
{
  "error": "Human-readable message",
  "request_id": "uuid-for-tracing"
}
```

---

## Logging

Structured logging with Pino:

```typescript
logger.info({
  tenantId,
  userId,
  action: 'backup.created',
  backupId
}, 'Backup created successfully');
```

**Log levels:**
- `fatal`: Application crash
- `error`: Operation failed
- `warn`: Potential issues
- `info`: Normal operations
- `debug`: Development debugging

**Sensitive data redaction:**
```typescript
redact: ['password', 'token', 'authorization', 'apiKey', 'secret']
```

---

## Security

### Headers

```typescript
{
  strictTransportSecurity: 'max-age=31536000; includeSubDomains',
  xContentTypeOptions: 'nosniff',
  xFrameOptions: 'DENY',
  xXssProtection: '1; mode=block',
  contentSecurityPolicy: "default-src 'self'"
}
```

### Rate Limiting

Per-plan limits with in-memory store (Redis for production scaling):

```typescript
const PLAN_RATE_LIMITS = {
  free: { api: 100, auth: 10, backup: 5 },
  pro: { api: 200, auth: 15, backup: 20 },
  enterprise: { api: 1000, auth: 50, backup: 100 }
};
```

### RLS Policies

All tenant tables have RLS enabled:

```sql
-- Tenant isolation
CREATE POLICY "tenant_isolation" ON _vaultbrix.storage_buckets
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- User access
CREATE POLICY "select_own" ON tenant_xxx.profiles
  FOR SELECT USING (user_id = auth.uid());
```

---

## Graceful Shutdown

```typescript
async function gracefulShutdown(signal: string) {
  // 1. Stop accepting new requests
  // 2. Stop background scheduler
  // 3. Wait for in-flight requests (5s)
  // 4. Flush Sentry events
  // 5. Close database connections
  // 6. Exit
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
```

---

## Deployment

### Docker

```dockerfile
FROM oven/bun:1
WORKDIR /app
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile
COPY . .
EXPOSE 4100
CMD ["bun", "run", "start"]
```

### Environment Variables

See `CONFIGURATION.md` for full list.

### Health Checks

```yaml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:4100/health"]
  interval: 30s
  timeout: 10s
  retries: 3
```

---

## Scaling Considerations

### Current Limitations (MVP)

- In-memory rate limiting (single instance)
- Synchronous backup operations
- No read replicas

### Production Recommendations

1. **Rate Limiting**: Move to Redis for distributed limiting
2. **Background Jobs**: Use proper job queue (BullMQ, Temporal)
3. **Caching**: Add Redis caching for frequent queries
4. **Database**: Connection pooling with PgBouncer/Supavisor
5. **Functions**: Integrate with Deno Deploy or Supabase Edge Runtime
