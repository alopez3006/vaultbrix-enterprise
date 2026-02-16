# MCP API Key Management System

## Overview

The MCP API Key Management system provides per-tenant, database-backed authentication for Vaultbrix's Model Context Protocol (MCP) server. This replaces environment-variable-only authentication with a secure, auditable key management system.

**SOC 2 Controls:** CC6.1 (Access Control), CC7.2 (Security Monitoring)

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     MCP API Key Flow                            │
│                                                                 │
│  ┌──────────┐    ┌─────────────┐    ┌──────────────┐           │
│  │ AI Tool  │───▶│ MCP Server  │───▶│ Auth         │           │
│  │ (Claude, │    │ /mcp-manage │    │ Middleware   │           │
│  │  Cursor) │    └─────────────┘    └──────┬───────┘           │
│  └──────────┘                              │                    │
│       │                                    ▼                    │
│       │ X-API-Key: vbx_live_...    ┌──────────────┐            │
│       │                            │ API Key      │            │
│       └───────────────────────────▶│ Service      │            │
│                                    └──────┬───────┘            │
│                                           │                    │
│                                           ▼                    │
│                                    ┌──────────────┐            │
│                                    │ PostgreSQL   │            │
│                                    │ api_keys     │            │
│                                    │ api_key_audit│            │
│                                    └──────────────┘            │
└─────────────────────────────────────────────────────────────────┘
```

## API Key Format

Keys follow a Stripe-style format for easy identification:

```
vbx_live_Kd8fJ3nX2mP9qL5rT7vW4yZ6bC1hN0gA_3a7c
└──┬───┘ └─────────────────┬─────────────────┘ └─┬─┘
 prefix      32 chars random (base58)          checksum
```

| Prefix | Environment | Description |
|--------|-------------|-------------|
| `vbx_live_` | Production | Full database access |
| `vbx_test_` | Sandbox | Test environment only |

## Database Schema

### Tables

#### `_vaultbrix.api_keys`

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `tenant_id` | UUID | FK to tenants |
| `name` | VARCHAR(255) | Human-readable name |
| `key_prefix` | VARCHAR(20) | `vbx_live_` or `vbx_test_` |
| `key_hash` | TEXT | SHA-256 hash (never plaintext) |
| `key_hint` | VARCHAR(12) | Last 4 chars: `...3a7c` |
| `scopes` | TEXT[] | `['read', 'write', 'admin']` |
| `role` | VARCHAR(20) | `viewer`, `developer`, `admin`, `service` |
| `project_access` | UUID[] | Empty = all tenant projects |
| `environment` | VARCHAR(10) | `live` or `test` |
| `expires_at` | TIMESTAMPTZ | NULL = never expires |
| `status` | VARCHAR(20) | `active`, `revoked`, `expired` |
| `last_used_at` | TIMESTAMPTZ | Last usage timestamp |
| `last_used_ip` | INET | Last IP address |
| `last_used_tool` | VARCHAR(100) | Last MCP tool called |
| `usage_count` | BIGINT | Total usage count |
| `created_by` | TEXT | User email |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

#### `_vaultbrix.api_key_audit`

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `api_key_id` | UUID | FK to api_keys (nullable for failed auth) |
| `tenant_id` | UUID | FK to tenants |
| `event_type` | VARCHAR(50) | `created`, `used`, `revoked`, `rotated`, `expired`, `failed_auth`, `updated` |
| `tool_name` | VARCHAR(100) | MCP tool called |
| `success` | BOOLEAN | Operation success |
| `error_message` | TEXT | Error details |
| `ip_address` | INET | Request IP |
| `user_agent` | TEXT | Request user agent |
| `request_path` | TEXT | API path called |
| `created_at` | TIMESTAMPTZ | Event timestamp |

### Helper Functions

| Function | Description |
|----------|-------------|
| `_vaultbrix.generate_api_key(environment)` | Generate cryptographically secure key |
| `_vaultbrix.hash_api_key(key)` | SHA-256 hash for storage |
| `_vaultbrix.validate_api_key_format(key)` | Validate key format |
| `_vaultbrix.extract_key_prefix(key)` | Extract `vbx_live_` or `vbx_test_` |
| `_vaultbrix.extract_key_hint(key)` | Extract `...xxxx` hint |
| `_vaultbrix.record_api_key_usage(...)` | Record usage + audit log |
| `_vaultbrix.expire_api_keys()` | Mark expired keys |
| `_vaultbrix.cleanup_api_key_audit(days)` | Delete old audit logs (default 90 days) |

## REST API Endpoints

Base URL: `/api/v1/api-keys`

### List API Keys

```http
GET /api/v1/api-keys
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
```

Response:
```json
{
  "success": true,
  "apiKeys": [
    {
      "id": "uuid",
      "name": "Claude Code - Dev",
      "keyPrefix": "vbx_live_",
      "keyHint": "...3a7c",
      "scopes": ["read", "write"],
      "role": "developer",
      "environment": "live",
      "status": "active",
      "usageCount": 42,
      "lastUsedAt": "2026-02-15T12:00:00Z",
      "createdAt": "2026-02-01T10:00:00Z"
    }
  ],
  "count": 1
}
```

### Create API Key

```http
POST /api/v1/api-keys
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
Content-Type: application/json

{
  "name": "Claude Code - Production",
  "scopes": ["read", "write"],
  "role": "developer",
  "environment": "live",
  "description": "For Claude Code MCP integration",
  "expiresAt": "2027-02-15T00:00:00Z"
}
```

Response (**full key only shown once**):
```json
{
  "success": true,
  "apiKey": {
    "id": "uuid",
    "key": "vbx_live_Kd8fJ3nX2mP9qL5rT7vW4yZ6bC1hN0gA_3a7c",
    "name": "Claude Code - Production",
    "keyPrefix": "vbx_live_",
    "keyHint": "...3a7c",
    "scopes": ["read", "write"],
    "role": "developer",
    "environment": "live",
    "status": "active"
  },
  "message": "API key created. Store the key securely - it will not be shown again."
}
```

### Update API Key

```http
PATCH /api/v1/api-keys/:id
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
Content-Type: application/json

{
  "name": "Renamed Key",
  "description": "Updated description",
  "scopes": ["read"]
}
```

### Revoke API Key

```http
DELETE /api/v1/api-keys/:id
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
Content-Type: application/json

{
  "reason": "No longer needed"
}
```

### Rotate API Key

```http
POST /api/v1/api-keys/:id/rotate
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
```

Response (**new key only shown once**):
```json
{
  "success": true,
  "apiKey": {
    "id": "new-uuid",
    "key": "vbx_live_NewRandomKeyHere1234567890ab_5d2f",
    "name": "Claude Code - Production",
    "scopes": ["read", "write"],
    "status": "active"
  },
  "message": "API key rotated. The old key has been revoked."
}
```

### Get Audit Log

```http
GET /api/v1/api-keys/:id/audit?limit=50&offset=0
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
```

### Get Monthly Usage

```http
GET /api/v1/api-keys/usage/monthly
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_slug>
```

## MCP Authentication

### Using API Keys with MCP

Add the `X-API-Key` header to MCP requests:

```http
POST /mcp-manage/tools/list_projects
X-API-Key: vbx_live_Kd8fJ3nX2mP9qL5rT7vW4yZ6bC1hN0gA_3a7c
Content-Type: application/json

{
  "arguments": {}
}
```

### Authentication Flow

1. Extract `X-API-Key` header from request
2. Check if key starts with `vbx_` (database key)
3. Hash the key and lookup in `_vaultbrix.api_keys`
4. Verify: status=active, not expired
5. Build auth context with scopes, role, tenant access
6. Record usage in audit log
7. Proceed with tool execution

### Backward Compatibility

Legacy `SERVICE_API_KEYS` environment variable still works:
- Keys not starting with `vbx_` check against env var
- Recommended to migrate to database keys

## Rate Limits

| Plan | Monthly Operations | Per Minute | Memory Slots |
|------|-------------------|------------|--------------|
| Free | 50 | 5 | 20 |
| Starter | 2,000 | 20 | 200 |
| Pro | 10,000 | 60 | 1,000 |
| Business | 50,000 | 120 | Unlimited |
| Enterprise | Unlimited | Custom | Unlimited |

Rate limit headers in response:
```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1707840000
```

## Permission Scopes

| Scope | Description | Example Tools |
|-------|-------------|---------------|
| `read` | View schema, query data | `list_tables`, `get_schema`, `query_data` |
| `write` | Create/modify data | `create_migration`, `insert_data`, `update_data` |
| `admin` | Dangerous operations | `drop_table`, `truncate_table`, `delete_data` |

## Roles

| Role | Default Scopes | Description |
|------|---------------|-------------|
| `viewer` | `read` | Read-only access |
| `developer` | `read`, `write` | Development access |
| `admin` | `read`, `write`, `admin` | Full access |
| `service` | `read`, `write` | Automated service access |

## Security Best Practices

### Key Management

1. **One-time display**: Full key shown only at creation/rotation
2. **Secure storage**: Store in environment variables or secret managers
3. **Regular rotation**: Rotate keys every 90 days
4. **Least privilege**: Use minimal required scopes
5. **Expiration dates**: Set expiration for temporary access

### If Key is Compromised

1. Immediately revoke the key in Dashboard → Settings → API
2. Create a new key with the same permissions
3. Update all integrations with the new key
4. Review the audit log for unauthorized access
5. Rotate any other potentially exposed credentials

### Audit Compliance

- All key usage logged with IP, user agent, tool name
- Audit logs retained for 90 days (SOC 2 requirement)
- Failed authentication attempts logged
- Key lifecycle events tracked (create, revoke, rotate, expire)

## Frontend Integration

### Settings Page

The API key manager is integrated into the Settings page under the "API" tab:

- **Location**: Dashboard → Settings → API → MCP API Keys
- **Features**:
  - Create new keys with name, scopes, environment, expiration
  - View active and revoked keys
  - One-time key display after creation with copy button
  - Revoke keys with confirmation
  - Rotate keys (creates new key, revokes old)

### React Hook

```tsx
import { useApiKeys } from '@/hooks/useApiKeys';

function ApiKeyManager() {
  const {
    apiKeys,
    newKey,
    loading,
    error,
    fetchApiKeys,
    createApiKey,
    revokeApiKey,
    rotateApiKey,
    clearNewKey,
  } = useApiKeys();

  const handleCreate = async () => {
    const key = await createApiKey({
      name: 'My Key',
      scopes: ['read', 'write'],
      role: 'developer',
      environment: 'live',
    });
    // newKey contains full key - display once!
  };
}
```

## File Locations

| Component | Path |
|-----------|------|
| Database Migration | `control-plane/src/db/migrations/025_mcp_api_keys.sql` |
| API Key Service | `control-plane/src/services/api-keys.ts` |
| API Routes | `control-plane/src/routes/api-keys.ts` |
| MCP Auth Middleware | `control-plane/src/mcp/middleware/mcp-auth.ts` |
| MCP Types | `control-plane/src/mcp/types.ts` |
| MCP Management Routes | `control-plane/src/routes/mcp-management.ts` |
| Frontend API Client | `frontend/src/lib/api.ts` |
| React Hook | `frontend/src/hooks/useApiKeys.ts` |
| UI Component | `frontend/src/components/api-keys/ApiKeyManager.tsx` |
| Settings Page | `frontend/src/app/dashboard/settings/page.tsx` |
| Public Docs | `frontend/src/app/docs/mcp/page.tsx` |

## Testing

### Create a Key

```bash
curl -X POST https://api.vaultbrix.com/api/v1/api-keys \
  -H "Authorization: Bearer <jwt>" \
  -H "X-Tenant-ID: my-project" \
  -H "Content-Type: application/json" \
  -d '{"name": "Test Key", "scopes": ["read"]}'
```

### Use the Key with MCP

```bash
curl -X POST https://api.vaultbrix.com/mcp-manage/tools/list_projects \
  -H "X-API-Key: vbx_live_..." \
  -H "Content-Type: application/json" \
  -d '{"arguments": {}}'
```

### Check Audit Log

```bash
curl https://api.vaultbrix.com/api/v1/api-keys/<key-id>/audit \
  -H "Authorization: Bearer <jwt>" \
  -H "X-Tenant-ID: my-project"
```

## Troubleshooting

| Error | Cause | Solution |
|-------|-------|----------|
| `401 Unauthorized` | Invalid or missing API key | Check key format and header |
| `403 Forbidden` | Insufficient permissions | Verify scopes include required access |
| `403 Key expired` | Key past expiration date | Create new key or remove expiration |
| `403 Key revoked` | Key was manually revoked | Create new key |
| `429 Rate Limited` | Exceeded rate limit | Wait for `Retry-After` seconds |

## Migration from ENV Keys

1. Create database API key with same permissions
2. Update MCP configuration to use new key
3. Monitor audit logs for successful usage
4. Optionally remove old key from `SERVICE_API_KEYS` env var

Database keys provide:
- Per-tenant isolation
- Usage tracking
- Audit logging
- Rotation without restart
- Expiration support
