# Using Service Role Keys Safely

Service role keys grant complete database access, bypassing Row Level Security (RLS) policies. They are the administrative credential for your Vaultbrix project and must be treated with the same care as a root database password.

## Short Answer

The service role key provides unrestricted access to your database, bypassing all RLS policies. Use it only in secure backend environments, never expose it to client code, and rotate it immediately if compromised. For most applications, the anon key is sufficient and safer.

## Supabase-Compatible Behavior

If you have used Supabase, the mental model is identical:
- **Anon key**: Safe for client-side code, respects RLS policies
- **Service role key**: Administrative access, bypasses RLS, backend-only

Vaultbrix maintains this same two-key architecture. Your existing Supabase client code using `createClient(url, anonKey)` works unchanged. Service role operations using `createClient(url, serviceRoleKey)` also function identically.

## Vaultbrix-Specific Context

### Swiss Jurisdiction and Key Security

Your service role keys are generated and stored exclusively in Swiss datacenters (Exoscale CH-GVA-2, Geneva). They are:
- Subject to Swiss Federal Data Protection Act (LPD), not US CLOUD Act
- Encrypted at rest using AES-256
- Never transmitted outside Swiss jurisdiction
- Logged in immutable audit trails (Business tier and above)

### MCP and Service Role Keys

When AI agents access your database through the MCP server, they **never use the service role key by default**. MCP operations:
- Use authenticated user context with RLS enforcement (Free/Starter tiers)
- Require explicit confirmation for privileged operations (Starter tier)
- Can be configured with custom policies for autonomous access (Pro/Business tiers)

**Important**: Even on Business/Enterprise tiers, MCP agents operating autonomously still respect RLS policies unless explicitly granted service role privileges through policy configuration.

## When to Use Service Role Keys

### Valid Use Cases

| Use Case | Why Service Role Key | Example |
|----------|---------------------|---------|
| Admin dashboards | Need to see all data across users | User management UI |
| Background jobs | Operate without user context | Nightly aggregation cron |
| Data migrations | Bulk operations across tables | Schema changes, backups |
| Webhooks | Process events from external systems | Stripe payment webhook |
| Server-side functions | Trusted backend logic | Password reset, email verification |

### Invalid Use Cases (Never Do This)

| Anti-Pattern | Why Dangerous | Alternative |
|--------------|---------------|-------------|
| Client-side JavaScript | Exposed in browser, full DB access | Use anon key + RLS |
| Mobile apps | Extractable from app binary | Use anon key + RLS |
| Git repositories | Leaks in version history | Use environment variables |
| Third-party services | No control over their security | Create scoped API tokens |
| Development laptops | Risk of theft/malware | Use project-specific keys, rotate often |

## Secure Implementation Patterns

### Pattern 1: Environment Variables (Recommended)

Never hardcode keys. Use environment variables in all backend code.

```typescript
// .env.local (NEVER commit this file)
VAULTBRIX_URL=https://abc123.vaultbrix.com
VAULTBRIX_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

// server-side code only
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.VAULTBRIX_URL!,
  process.env.VAULTBRIX_SERVICE_ROLE_KEY!
)

// This client bypasses RLS - use with extreme caution
const { data: allUsers } = await supabase
  .from('users')
  .select('*')
  // Returns ALL users regardless of auth state
```

### Pattern 2: Scoped Admin Functions

Limit service role key usage to specific, well-audited functions.

```typescript
// lib/admin/users.ts (server-only)
import { createAdminClient } from './supabase-admin'

export async function deleteUserAndData(userId: string) {
  const admin = createAdminClient() // Uses service role key

  // Perform privileged operations
  const { error: profileError } = await admin
    .from('profiles')
    .delete()
    .eq('id', userId)

  const { error: authError } = await admin.auth.admin.deleteUser(userId)

  if (profileError || authError) {
    throw new Error('Failed to delete user')
  }

  return { success: true }
}

// app/api/admin/users/[id]/route.ts
import { deleteUserAndData } from '@/lib/admin/users'
import { checkAdminAuth } from '@/lib/auth'

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  // Verify caller is admin (using anon key + RLS)
  const isAdmin = await checkAdminAuth(req)
  if (!isAdmin) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Now safe to use service role key in isolated function
  await deleteUserAndData(params.id)
  return new Response('User deleted', { status: 200 })
}
```

### Pattern 3: Background Jobs with Restricted Access

Use service role keys in cron jobs, but limit table access.

```typescript
// jobs/nightly-aggregation.ts
import { createAdminClient } from './supabase-admin'

export async function aggregateMetrics() {
  const admin = createAdminClient()

  // Only access specific tables needed for this job
  const { data: events } = await admin
    .from('usage_events')
    .select('project_id, event_type, created_at')
    .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000))

  // Aggregate data
  const aggregates = /* ... calculation ... */

  // Write to aggregates table (RLS bypassed, but scoped)
  await admin.from('daily_metrics').insert(aggregates)
}

// Trigger via cron (pg_cron)
// SELECT cron.schedule('nightly-metrics', '0 2 * * *', $$
//   SELECT net.http_post(
//     url := 'https://api.yourapp.com/jobs/aggregate',
//     headers := '{"Authorization": "Bearer ' || current_setting('app.service_key') || '"}'
//   );
// $$);
```

### Pattern 4: Webhook Verification with Temporary Elevation

Process webhooks securely, elevating privileges only after verification.

```typescript
// app/api/webhooks/stripe/route.ts
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function POST(req: Request) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    // Verify webhook signature FIRST
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    return new Response('Webhook signature verification failed', { status: 400 })
  }

  // NOW safe to use service role key (webhook is verified)
  const admin = createClient(
    process.env.VAULTBRIX_URL!,
    process.env.VAULTBRIX_SERVICE_ROLE_KEY!
  )

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session

    await admin.from('subscriptions').insert({
      user_id: session.client_reference_id,
      stripe_subscription_id: session.subscription,
      status: 'active'
    })
  }

  return new Response('Webhook processed', { status: 200 })
}
```

## Key Rotation

### When to Rotate

Rotate your service role key immediately if:
- Key appears in client-side code (even temporarily)
- Key is committed to version control
- Employee with key access leaves the company
- Suspicious database activity detected
- Regulatory compliance requires periodic rotation (recommended: every 90 days)

### How to Rotate (Dashboard)

1. Log into Vaultbrix dashboard: `https://app.vaultbrix.com`
2. Navigate to your project
3. Go to **Settings** → **API Keys**
4. Click **Rotate Service Role Key**
5. Confirm rotation (old key invalidated immediately)
6. Copy new key and update environment variables in all backend services
7. Restart all services using the service role key

### How to Rotate (CLI)

```bash
# Install Vaultbrix CLI
npm install -g @vaultbrix/cli

# Authenticate
vaultbrix login

# Rotate service role key
vaultbrix projects rotate-key \
  --project abc123 \
  --key-type service_role

# Output: New key printed to stdout (copy immediately)
# Old key invalidated within 60 seconds
```

### Automated Rotation (Business/Enterprise)

Set up automated key rotation with zero-downtime:

```bash
# Configure rotation policy (90-day rotation)
vaultbrix projects update abc123 \
  --rotation-policy service_role \
  --rotation-interval 90d \
  --rotation-webhook https://api.yourapp.com/hooks/key-rotation

# Your webhook receives:
# POST /hooks/key-rotation
# {
#   "project_id": "abc123",
#   "key_type": "service_role",
#   "new_key": "eyJhbGci...",
#   "expires_at": "2026-02-09T23:59:59Z"
# }

# Update secrets in your infrastructure (example: AWS Secrets Manager)
aws secretsmanager update-secret \
  --secret-id vaultbrix/abc123/service_role_key \
  --secret-string "$new_key"

# Restart services (zero-downtime with rolling deploy)
kubectl rollout restart deployment/api
```

## Least Privilege with Custom Postgres Roles

For advanced use cases, create custom Postgres roles with scoped permissions instead of using the service role key.

### Example: Read-Only Analytics Role

```sql
-- Create role with read-only access to specific tables
CREATE ROLE analytics_reader WITH LOGIN PASSWORD 'secure_password_here';

-- Grant select on specific tables
GRANT SELECT ON TABLE users TO analytics_reader;
GRANT SELECT ON TABLE orders TO analytics_reader;
GRANT SELECT ON TABLE products TO analytics_reader;

-- Deny access to sensitive columns
REVOKE SELECT ON TABLE users.password_hash FROM analytics_reader;
REVOKE SELECT ON TABLE users.email_verified FROM analytics_reader;

-- Generate JWT for this role (Business/Enterprise tier)
-- Use Vaultbrix dashboard: Settings → API Keys → Create Custom Role Key
```

```typescript
// Use custom role in analytics service
import { createClient } from '@supabase/supabase-js'

const analytics = createClient(
  process.env.VAULTBRIX_URL!,
  process.env.ANALYTICS_ROLE_KEY! // Custom JWT for analytics_reader role
)

// Can only read permitted tables
const { data: users } = await analytics.from('users').select('id, created_at')
// Works

const { data: orders } = await analytics.from('orders').select('*')
// Works

const { error } = await analytics.from('users').delete().eq('id', '123')
// Fails: permission denied (read-only role)
```

## MCP Integration (AI Agents)

### Default Behavior (All Tiers)

AI agents accessing your database via MCP **never use the service role key** for standard queries:

```typescript
// MCP agent query (respects RLS)
const { data } = await mcp.query('users', {
  select: '*',
  filter: { role: 'admin' }
})
// Returns only users the MCP agent's context can access via RLS
```

### Privileged Operations (Pro/Business/Enterprise)

Configure MCP to allow specific privileged operations with explicit policies:

```yaml
# mcp-policies.yml (Business/Enterprise)
policies:
  - name: "Nightly Backup"
    operations:
      - "backup:create"
      - "backup:restore"
    requires:
      - time_window: "02:00-03:00 UTC"
      - approval: false  # Autonomous

  - name: "Schema Migration"
    operations:
      - "schema:alter"
      - "table:create"
      - "table:drop"
    requires:
      - approval: true  # Human confirmation required
      - reviewer: "senior-engineer"
```

Even with policies, MCP agents use **temporary elevated credentials** (valid for single operation), not the raw service role key.

## Audit Logging (Business/Enterprise)

All service role key usage is logged:

```sql
-- Query service role key usage
SELECT
  timestamp,
  operation,
  table_name,
  caller_ip,
  caller_service
FROM _vaultbrix.audit_logs
WHERE auth_method = 'service_role'
  AND timestamp > NOW() - INTERVAL '7 days'
ORDER BY timestamp DESC;
```

Example log entry:
```json
{
  "timestamp": "2026-02-09T14:32:15Z",
  "auth_method": "service_role",
  "operation": "DELETE",
  "table_name": "users",
  "affected_rows": 1,
  "caller_ip": "203.0.113.42",
  "caller_service": "admin-api",
  "request_id": "req_abc123"
}
```

## Compliance Notes

### Swiss LPD and GDPR

- Service role keys stored in Switzerland are subject to Swiss LPD, not US CLOUD Act
- Key rotation logs retained for 7 years (LPD Article 25)
- User data accessed via service role key must follow GDPR Article 5 (lawfulness, purpose limitation)

### Right to Deletion (GDPR Article 17)

When users request data deletion, service role key usage is logged:

```typescript
// User deletion (GDPR Article 17)
async function deleteUserData(userId: string) {
  const admin = createAdminClient() // Service role key

  // Log GDPR deletion request
  await admin.from('_vaultbrix.gdpr_logs').insert({
    user_id: userId,
    request_type: 'deletion',
    requested_at: new Date(),
    legal_basis: 'GDPR Article 17'
  })

  // Delete user data
  await admin.from('users').delete().eq('id', userId)

  // Audit trail entry created automatically
}
```

## Security Checklist

Before deploying code using the service role key:

- [ ] Key stored in environment variables (not hardcoded)
- [ ] Environment variables never committed to Git
- [ ] Code runs server-side only (no client exposure)
- [ ] Access limited to specific tables/operations
- [ ] Authentication verified before using service role key
- [ ] Error handling prevents key leakage in logs
- [ ] Audit logging enabled (Business/Enterprise)
- [ ] Key rotation schedule configured (90 days recommended)
- [ ] Team trained on key security (no Slack/email sharing)
- [ ] Secrets manager used in production (AWS Secrets Manager, HashiCorp Vault, etc.)

## Common Mistakes

### Mistake 1: Exposing Service Role Key in Client Code

```typescript
// ❌ NEVER DO THIS
const supabase = createClient(
  'https://abc123.vaultbrix.com',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' // Service role key in browser!
)
```

**Why dangerous**: Key visible in browser DevTools, network logs, bundled JavaScript.

**Fix**: Use anon key + RLS in client code.

### Mistake 2: Logging Service Role Key

```typescript
// ❌ NEVER DO THIS
console.log('Using key:', process.env.VAULTBRIX_SERVICE_ROLE_KEY)
// Logs to stdout, visible in production logs!
```

**Why dangerous**: Keys appear in log aggregation systems (Datadog, CloudWatch).

**Fix**: Redact keys from logs.

```typescript
// ✅ Safe logging
const keyPreview = process.env.VAULTBRIX_SERVICE_ROLE_KEY!.slice(0, 10) + '...'
console.log('Using key:', keyPreview)
```

### Mistake 3: Sharing Keys via Slack/Email

**Why dangerous**: Keys persist in message history, accessible to former employees.

**Fix**: Use secrets management systems (1Password, AWS Secrets Manager, HashiCorp Vault) and share access to the secret name, not the secret itself.

## Summary

The service role key is the root credential for your Vaultbrix project. Treat it with the same security as a database password:
- Backend-only, never client-side
- Environment variables, never hardcoded
- Scope usage to specific functions
- Rotate regularly (90 days recommended)
- Audit access (Business/Enterprise)

For most use cases, the anon key with RLS policies provides sufficient access without the security risks of the service role key. Reserve service role access for administrative operations that truly require bypassing security policies.
