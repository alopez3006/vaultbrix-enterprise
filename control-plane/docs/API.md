# Vaultbrix Control Plane API Documentation

## Overview

The Vaultbrix Control Plane provides a comprehensive REST API for managing multi-tenant database projects. All endpoints return JSON and require authentication unless otherwise noted.

**Base URL:** `https://api.vaultbrix.com` (production) | `http://localhost:4100` (development)

**API Version:** `0.4.0`

---

## Authentication

### JWT Bearer Token (Recommended)

```bash
Authorization: Bearer <jwt_token>
```

JWT tokens contain:
- `sub`: User ID
- `email`: User email
- `role`: `admin` | `user` | `service`
- `tenant_id`: Optional tenant context
- `iss`: Token issuer (`vaultbrix`)
- `aud`: Token audience (`vaultbrix-api`)

### API Key (Service-to-Service)

```bash
X-API-Key: <service_api_key>
```

For automated systems and CI/CD pipelines. Configure via `SERVICE_API_KEYS` environment variable.

### Tenant Context

For tenant-scoped operations, provide the tenant ID:

```bash
X-Tenant-ID: <tenant_uuid>
```

Or use a JWT token with `tenant_id` claim.

---

## Endpoints

### Health & Status

#### `GET /health`
Health check endpoint (no auth required).

**Response:**
```json
{
  "status": "ok",
  "service": "vaultbrix-control-plane",
  "timestamp": "2025-02-08T10:30:00.000Z"
}
```

#### `GET /scheduler/status`
Get background scheduler status.

**Response:**
```json
{
  "running": true,
  "jobs": ["backup-cleanup", "usage-aggregation"],
  "lastRun": "2025-02-08T10:00:00.000Z"
}
```

---

### Projects

Base path: `/api/v1/projects`

#### `GET /api/v1/projects`
List all projects for the authenticated user.

**Query Parameters:**
- `status` (optional): Filter by status (`active`, `paused`, `deleted`)

**Response:**
```json
{
  "projects": [
    {
      "id": "uuid",
      "slug": "my-project",
      "name": "My Project",
      "status": "active",
      "plan": "pro",
      "ownerEmail": "user@example.com",
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

#### `POST /api/v1/projects`
Create a new project.

**Request Body:**
```json
{
  "name": "My New Project",
  "slug": "my-new-project",
  "ownerEmail": "user@example.com",
  "plan": "free"
}
```

**Response:** `201 Created`
```json
{
  "id": "uuid",
  "slug": "my-new-project",
  "name": "My New Project",
  "status": "active",
  "plan": "free",
  "schemaName": "tenant_uuid",
  "apiUrl": "https://my-new-project.vaultbrix.com"
}
```

#### `GET /api/v1/projects/:id`
Get project details.

#### `DELETE /api/v1/projects/:id`
Delete a project (soft delete).

#### `POST /api/v1/projects/:id/pause`
Pause a project.

#### `POST /api/v1/projects/:id/resume`
Resume a paused project.

---

### Branches

Base path: `/api/v1/projects/:projectId/branches`

#### `GET /branches`
List all branches for a project.

#### `POST /branches`
Create a new development branch.

**Request Body:**
```json
{
  "name": "feature-branch",
  "fromBranch": "main"
}
```

#### `POST /branches/:branchId/merge`
Merge branch into main.

#### `POST /branches/:branchId/reset`
Reset branch to match main.

#### `DELETE /branches/:branchId`
Delete a branch.

---

### Backups

Base path: `/api/v1/projects/:projectId/backups`

#### `GET /backups`
List backups for a project.

**Query Parameters:**
- `limit` (optional): Max results (default: 20)
- `type` (optional): `manual` | `scheduled`

#### `POST /backups`
Create a manual backup.

**Request Body:**
```json
{
  "name": "pre-migration-backup",
  "type": "manual"
}
```

#### `POST /backups/:backupId/restore`
Restore from a backup.

#### `DELETE /backups/:backupId`
Delete a backup.

---

### Migrations

Base path: `/api/v1/projects/:projectId/migrations`

#### `GET /migrations`
List migrations for a project.

#### `POST /migrations`
Apply a new migration.

**Request Body:**
```json
{
  "name": "add_users_table",
  "sql": "CREATE TABLE users (id UUID PRIMARY KEY, email TEXT NOT NULL);"
}
```

#### `POST /migrations/:version/rollback`
Rollback a migration.

---

### Recovery (Point-in-Time)

Base path: `/api/v1/projects/:projectId/recovery`

#### `GET /recovery/points`
List available recovery points (PITR).

#### `POST /recovery/restore`
Restore to a specific point in time.

**Request Body:**
```json
{
  "targetTime": "2025-02-08T09:30:00.000Z"
}
```

---

### Custom Domains

Base path: `/api/v1/projects/:projectId/domains`

#### `GET /domains`
List custom domains for a project.

#### `POST /domains`
Add a custom domain.

**Request Body:**
```json
{
  "domain": "api.myapp.com"
}
```

#### `DELETE /domains/:domain`
Remove a custom domain.

---

### Users

Base path: `/api/v1/users`

Manage team members within a project.

#### `GET /users`
List users in the current tenant.

**Response:**
```json
{
  "success": true,
  "users": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "role": "admin",
      "status": "active",
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ],
  "count": 1
}
```

#### `POST /users/invite`
Invite a new user.

**Request Body:**
```json
{
  "email": "newuser@example.com",
  "role": "developer"
}
```

**Roles:** `owner`, `admin`, `developer`, `viewer`

#### `GET /users/:userId`
Get user details.

#### `PATCH /users/:userId`
Update user role or status.

**Request Body:**
```json
{
  "role": "admin"
}
```

#### `DELETE /users/:userId`
Remove user from project.

#### `POST /users/transfer-ownership`
Transfer project ownership.

**Request Body:**
```json
{
  "newOwnerId": "uuid"
}
```

---

### Storage

Base path: `/api/v1/storage`

Manage storage buckets for file uploads.

#### `GET /buckets`
List all buckets.

**Response:**
```json
{
  "success": true,
  "buckets": [
    {
      "id": "uuid",
      "name": "avatars",
      "public": true,
      "fileSizeLimit": 5242880,
      "allowedMimeTypes": ["image/jpeg", "image/png"],
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

#### `POST /buckets`
Create a new bucket.

**Request Body:**
```json
{
  "name": "avatars",
  "public": true,
  "fileSizeLimit": 5242880,
  "allowedMimeTypes": ["image/jpeg", "image/png", "image/webp"]
}
```

#### `GET /buckets/:bucketId`
Get bucket details with stats.

#### `PATCH /buckets/:bucketId`
Update bucket settings.

#### `DELETE /buckets/:bucketId`
Delete a bucket (must be empty).

#### `GET /buckets/:bucketId/policies`
List bucket access policies.

#### `PUT /buckets/:bucketId/policies`
Create or update a policy.

**Request Body:**
```json
{
  "name": "public-read",
  "definition": "bucket_id = 'avatars' AND auth.role() = 'authenticated'"
}
```

#### `DELETE /buckets/:bucketId/policies/:policyName`
Delete a policy.

---

### Edge Functions

Base path: `/api/v1/functions`

Deploy and manage serverless edge functions.

#### `GET /functions`
List all functions.

**Response:**
```json
{
  "success": true,
  "functions": [
    {
      "id": "uuid",
      "name": "hello-world",
      "slug": "hello-world",
      "version": 3,
      "status": "active",
      "invokeUrl": "https://functions.vaultbrix.com/my-project/hello-world",
      "verifyJwt": true,
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

#### `POST /functions`
Deploy a new function.

**Request Body:**
```json
{
  "name": "hello-world",
  "entrypoint": "index.ts",
  "verifyJwt": true,
  "files": [
    {
      "name": "index.ts",
      "content": "Deno.serve((req) => new Response('Hello!'));"
    }
  ],
  "envVars": {
    "API_KEY": "secret123"
  }
}
```

#### `GET /functions/:functionId`
Get function details.

#### `PATCH /functions/:functionId`
Update function settings.

**Request Body:**
```json
{
  "verifyJwt": false,
  "status": "disabled"
}
```

#### `DELETE /functions/:functionId`
Delete a function.

#### `GET /functions/:functionId/versions`
List function versions.

#### `POST /functions/:functionId/rollback`
Rollback to a previous version.

**Request Body:**
```json
{
  "version": 2
}
```

#### `GET /functions/:functionId/logs`
Get invocation logs.

**Query Parameters:**
- `limit` (optional): Max results (default: 100)

#### `GET /functions/:functionId/env`
Get environment variables (values masked).

---

### Database Operations

Base path: `/api/v1/database`

Direct database operations for the SQL editor and table management.

#### `GET /stats`
Get database statistics.

**Response:**
```json
{
  "tableCount": 12,
  "totalRows": 15420,
  "sizeBytes": 52428800,
  "connectionCount": 3
}
```

#### `GET /tables`
List all tables in tenant schema.

**Response:**
```json
{
  "success": true,
  "tables": [
    {
      "name": "users",
      "rowCount": 150,
      "sizeBytes": 32768,
      "columns": [
        {
          "name": "id",
          "type": "uuid",
          "nullable": false,
          "default": "gen_random_uuid()"
        }
      ]
    }
  ]
}
```

#### `POST /tables`
Create a new table.

**Request Body:**
```json
{
  "name": "posts",
  "columns": [
    {
      "name": "id",
      "type": "uuid",
      "primaryKey": true
    },
    {
      "name": "title",
      "type": "text",
      "nullable": false
    },
    {
      "name": "content",
      "type": "text"
    },
    {
      "name": "author_id",
      "type": "uuid",
      "references": {
        "table": "users",
        "column": "id"
      }
    }
  ],
  "enableRls": true
}
```

#### `GET /tables/:tableName`
Get table details with columns and indexes.

#### `DELETE /tables/:tableName`
Drop a table.

#### `POST /tables/:tableName/columns`
Add a column to a table.

**Request Body:**
```json
{
  "name": "created_at",
  "type": "timestamptz",
  "default": "now()"
}
```

#### `GET /tables/:tableName/data`
Get table data with pagination.

**Query Parameters:**
- `limit` (optional): Max rows (default: 50, max: 1000)
- `offset` (optional): Skip rows (default: 0)
- `orderBy` (optional): Column to sort by
- `orderDir` (optional): `asc` | `desc`

**Response:**
```json
{
  "success": true,
  "data": {
    "rows": [...],
    "total": 150,
    "limit": 50,
    "offset": 0
  }
}
```

#### `POST /tables/:tableName/data`
Insert a row.

**Request Body:**
```json
{
  "title": "Hello World",
  "content": "This is my first post"
}
```

#### `PATCH /tables/:tableName/data/:id`
Update a row.

**Request Body:**
```json
{
  "title": "Updated Title"
}
```

#### `DELETE /tables/:tableName/data/:id`
Delete a row.

#### `POST /query`
Execute raw SQL query.

**Request Body:**
```json
{
  "query": "SELECT * FROM users WHERE email LIKE $1",
  "params": ["%@example.com"]
}
```

**Response:**
```json
{
  "success": true,
  "result": [...],
  "rowCount": 5,
  "duration": 12
}
```

**Note:** Requires `admin` or `service` role. Queries are scoped to tenant schema.

#### `POST /refresh-schema`
Refresh schema cache.

#### `GET /recent-queries`
Get recent SQL queries executed.

---

### Auth Settings

Base path: `/api/v1/auth`

Configure authentication providers and security settings.

#### `GET /`
Get all auth settings.

**Response:**
```json
{
  "tenantId": "uuid",
  "siteUrl": "https://myapp.com",
  "redirectUrls": ["https://myapp.com/callback"],
  "providers": [
    {
      "provider": "email",
      "enabled": true
    },
    {
      "provider": "google",
      "enabled": true,
      "clientId": "...",
      "clientSecret": "***"
    }
  ],
  "email": {
    "senderName": "MyApp",
    "senderEmail": "noreply@myapp.com"
  },
  "security": {
    "passwordMinLength": 8,
    "mfaEnabled": true,
    "sessionDuration": 86400
  }
}
```

#### `PATCH /urls`
Update site URL and redirect URLs.

**Request Body:**
```json
{
  "siteUrl": "https://myapp.com",
  "redirectUrls": ["https://myapp.com/callback", "https://app.myapp.com/callback"]
}
```

#### `GET /providers`
List all auth providers.

#### `GET /providers/:provider`
Get specific provider configuration.

#### `PUT /providers/:provider`
Configure a provider.

**Providers:** `email`, `phone`, `google`, `github`, `gitlab`, `azure`, `apple`, `twitter`, `discord`, `slack`, `linkedin`, `spotify`, `twitch`, `saml`, `oidc`

**Request Body (OAuth):**
```json
{
  "enabled": true,
  "clientId": "your-client-id",
  "clientSecret": "your-client-secret",
  "scopes": ["email", "profile"]
}
```

**Request Body (SAML - Enterprise only):**
```json
{
  "enabled": true,
  "entityId": "https://idp.company.com/saml",
  "ssoUrl": "https://idp.company.com/sso",
  "x509Cert": "-----BEGIN CERTIFICATE-----..."
}
```

#### `POST /providers/:provider/toggle`
Enable or disable a provider.

**Request Body:**
```json
{
  "enabled": true
}
```

#### `DELETE /providers/:provider`
Remove provider configuration.

#### `PATCH /email`
Update email settings.

**Request Body:**
```json
{
  "senderName": "MyApp Support",
  "senderEmail": "support@myapp.com",
  "smtpHost": "smtp.sendgrid.net",
  "smtpPort": 587,
  "smtpUser": "apikey",
  "smtpPass": "SG.xxxxx"
}
```

#### `POST /email/test`
Test SMTP configuration.

**Request Body:**
```json
{
  "email": "test@example.com"
}
```

#### `GET /security`
Get security settings.

#### `PATCH /security`
Update security settings.

**Request Body:**
```json
{
  "passwordMinLength": 12,
  "passwordRequireUppercase": true,
  "passwordRequireNumber": true,
  "passwordRequireSymbol": true,
  "mfaEnabled": true,
  "mfaEnforced": true,
  "sessionDuration": 3600,
  "refreshTokenRotation": true
}
```

**Note:** `mfaEnforced` requires Pro or Enterprise plan. SAML/OIDC requires Enterprise plan.

---

### Billing

Base path: `/billing`

Stripe integration for subscription management.

#### `GET /subscription`
Get current subscription.

#### `POST /checkout`
Create Stripe checkout session.

#### `POST /portal`
Create Stripe customer portal session.

#### `POST /webhook`
Stripe webhook handler.

---

### Dashboard

Base path: `/dashboard`

Status and metrics for the control plane.

#### `GET /status`
Get system status.

#### `GET /metrics`
Get aggregated metrics.

---

### MCP Context Engine

Base path: `/mcp/:tenantSlug`

Snipara integration for AI context.

#### `GET /context`
Get optimized context for AI queries.

#### `POST /query`
Execute context query.

---

## Error Responses

All errors follow this format:

```json
{
  "error": "Error message",
  "request_id": "uuid"
}
```

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Missing or invalid auth |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found |
| 409 | Conflict - Resource already exists |
| 429 | Too Many Requests - Rate limited |
| 500 | Internal Server Error |

---

## Rate Limits

Rate limits vary by plan:

| Plan | API Requests | Auth Requests | Backup Requests |
|------|-------------|---------------|-----------------|
| Free | 100/min | 10/min | 5/min |
| Pro | 200/min | 15/min | 20/min |
| Enterprise | 1000/min | 50/min | 100/min |

Rate limit headers:
- `X-RateLimit-Limit`: Request limit
- `X-RateLimit-Remaining`: Remaining requests
- `X-RateLimit-Reset`: Reset timestamp

---

## Pagination

Paginated endpoints accept:
- `limit`: Max items per page (default varies)
- `offset`: Number of items to skip

Response includes:
```json
{
  "data": [...],
  "total": 150,
  "limit": 50,
  "offset": 0
}
```

---

## Webhooks

Configure webhooks in project settings to receive events:

- `project.created`
- `project.deleted`
- `backup.completed`
- `backup.failed`
- `migration.applied`
- `user.invited`
- `user.removed`

Webhook payloads include:
```json
{
  "event": "backup.completed",
  "timestamp": "2025-02-08T10:30:00.000Z",
  "project_id": "uuid",
  "data": {...}
}
```

---

## SDK Examples

### JavaScript/TypeScript

```typescript
import { createClient } from '@vaultbrix/client';

const vaultbrix = createClient({
  apiUrl: 'https://api.vaultbrix.com',
  apiKey: 'your-api-key',
});

// List projects
const projects = await vaultbrix.projects.list();

// Create backup
const backup = await vaultbrix.backups.create('project-id', {
  name: 'manual-backup',
});

// Execute SQL
const result = await vaultbrix.database.query(
  'SELECT * FROM users WHERE active = $1',
  [true]
);
```

### cURL

```bash
# List projects
curl -H "Authorization: Bearer $TOKEN" \
  https://api.vaultbrix.com/api/v1/projects

# Create a table
curl -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "X-Tenant-ID: $TENANT_ID" \
  -d '{"name": "posts", "columns": [...]}' \
  https://api.vaultbrix.com/api/v1/database/tables
```
