# Self-Hosted Licensing System

Complete licensing system for Vaultbrix self-hosted deployments.

## Overview

The licensing system provides:
- **30-day trial** with full Enterprise features
- **License key generation** on payment (via Stripe)
- **API-based validation** with daily checks
- **Feature gating** based on license tier
- **Automated email delivery** via Resend

## License Key Format

```
VBSH-{TIER}-{YYYYMMDD}-{RANDOM}-{CHECKSUM}

Examples:
VBSH-STR-20260216-A7B3C9D2-E5F1  (Starter)
VBSH-PRO-20260216-B8C4D0E3-F2G6  (Pro)
VBSH-ENT-20260216-C9D5E1F4-G3H7  (Enterprise)
```

Components:
- `VBSH` - Vaultbrix Self-Hosted prefix
- `TIER` - STR (Starter), PRO, ENT (Enterprise)
- `YYYYMMDD` - Issue date
- `RANDOM` - 8-char alphanumeric
- `CHECKSUM` - 4-char CRC validation

## Pricing Tiers

| Tier | Annual | Perpetual | Maintenance (20%/yr) |
|------|--------|-----------|---------------------|
| Starter | €2,999/yr | €9,999 | €2,000/yr |
| Pro | €7,999/yr | €24,999 | €5,000/yr |
| Enterprise | €14,999/yr | €49,999 | €10,000/yr |

## Features by Tier

| Feature | Starter | Pro | Enterprise |
|---------|---------|-----|------------|
| Core Platform | ✅ | ✅ | ✅ |
| PostgreSQL 17 + pgvector | ✅ | ✅ | ✅ |
| Supabase-compatible API | ✅ | ✅ | ✅ |
| Email Support | ✅ | ✅ | ✅ |
| Support SLA | 48h | 24h | 4h |
| MCP Server | ❌ | ✅ | ✅ |
| Snipara Engine | ❌ | ✅ | ✅ |
| Claude Code Integration | ❌ | ✅ | ✅ |
| Cursor Integration | ❌ | ✅ | ✅ |
| Audit Logs | ❌ | ❌ | ✅ |
| SOC 2 Documentation | ❌ | ❌ | ✅ |
| GDPR Documentation | ❌ | ❌ | ✅ |
| LPD Documentation | ❌ | ❌ | ✅ |
| Dedicated CSM | ❌ | ❌ | ✅ |
| 99.9% SLA Guarantee | ❌ | ❌ | ✅ |
| Architecture Reviews | ❌ | ❌ | ✅ |

## API Endpoints

### Public Endpoints (No Auth Required)

#### Validate License
```bash
POST /api/v1/licenses/validate
Content-Type: application/json

{
  "license_key": "VBSH-PRO-20260216-A7B3C9D2-E5F1",
  "instance_id": "my-instance-abc123"
}

# Response
{
  "valid": true,
  "tier": "pro",
  "license_type": "annual",
  "expires_at": "2027-02-16T00:00:00Z",
  "features": {
    "mcp_server": true,
    "snipara_engine": true,
    ...
  },
  "support": {
    "sla_hours": 24,
    "email": "support@vaultbrix.com"
  }
}
```

#### Activate License
```bash
POST /api/v1/licenses/activate
Content-Type: application/json

{
  "license_key": "VBSH-PRO-20260216-A7B3C9D2-E5F1",
  "instance_id": "my-instance-abc123",
  "hostname": "app.mycompany.com"
}

# Response
{
  "valid": true,
  "activated": true,
  "tier": "pro",
  "features": { ... }
}
```

#### Check Trial Status
```bash
GET /api/v1/licenses/trial/{instanceId}

# Response
{
  "is_trial": true,
  "trial_started_at": "2026-02-01T00:00:00Z",
  "trial_expires_at": "2026-03-03T00:00:00Z",
  "days_remaining": 15,
  "features": { ... },
  "status": "active"
}
```

#### Start Trial
```bash
POST /api/v1/licenses/trial/start
Content-Type: application/json

{
  "instance_id": "my-instance-abc123",
  "hostname": "localhost",
  "contact_email": "user@example.com",
  "company_name": "Acme Inc"
}

# Response
{
  "success": true,
  "trial": {
    "id": "uuid",
    "days_remaining": 30,
    "features": { ... },
    "status": "active"
  }
}
```

#### Get Pricing
```bash
GET /api/v1/licenses/pricing

# Response
{
  "success": true,
  "currency": "EUR",
  "plans": {
    "starter": { "annual": { "price": 2999 }, ... },
    "pro": { "annual": { "price": 7999 }, ... },
    "enterprise": { "annual": { "price": 14999 }, ... }
  },
  "trial": { "days": 30, "features": "Full Enterprise features" }
}
```

### Admin Endpoints (Auth Required)

#### List Licenses
```bash
GET /api/v1/licenses?status=active&tier=pro&limit=50
```

#### Create License (Manual)
```bash
POST /api/v1/licenses
Content-Type: application/json

{
  "customer_email": "user@example.com",
  "customer_name": "John Doe",
  "company_name": "Acme Inc",
  "tier": "pro",
  "license_type": "annual",
  "amount_paid": 799900
}
```

#### Revoke License
```bash
PUT /api/v1/licenses/{key}/revoke
Content-Type: application/json

{
  "reason": "Refund requested"
}
```

#### Create Stripe Checkout
```bash
POST /api/v1/licenses/checkout
Content-Type: application/json

{
  "tier": "pro",
  "license_type": "annual",
  "customer_email": "user@example.com",
  "success_url": "https://app.example.com/success",
  "cancel_url": "https://app.example.com/cancel"
}
```

## Database Schema

### Tables

- `_vaultbrix.self_hosted_licenses` - License records
- `_vaultbrix.self_hosted_trials` - Trial registrations
- `_vaultbrix.license_validations` - Validation audit log

### Migration

```bash
# Apply migration
psql $DATABASE_URL -f control-plane/src/db/migrations/027_self_hosted_licenses.sql
```

## Frontend Integration

### License Settings Page

Navigate to: `Settings → License`

URL: `/dashboard/settings/license`

Features:
- View current license/trial status
- Start 30-day trial
- Enter and activate license key
- View enabled features
- Copy instance ID

### React Hook

```typescript
import { useLicense } from '@/hooks/useLicense';

function MyComponent() {
  const {
    license,
    trial,
    licenseKey,
    instanceId,
    loading,
    error,
    hasFeature,
    getStatus,
    validateLicense,
    activateLicense,
    startTrial,
  } = useLicense();

  // Check if MCP feature is enabled
  if (hasFeature('mcp_server')) {
    // Show MCP features
  }

  // Get current status
  const status = getStatus(); // 'active' | 'trial' | 'expired' | 'none'
}
```

## Validation Rules

### Internet Requirement
- **Daily validation**: Instance calls API once per day
- **Grace period**: 7 days offline before features degrade
- **Offline > 7 days**: Warning mode, MCP/Snipara disabled
- **Offline > 14 days**: Read-only mode

### Maintenance Enforcement (Perpetual Licenses)
- **Year 1**: Full access (updates, patches, support)
- **Year 2+ with maintenance**: Continue full access
- **Year 2+ without maintenance**:
  - Days 1-90: Security patches only
  - Day 91+: No updates, platform works but version frozen

## Stripe Integration

### Webhook Events

The system handles `checkout.session.completed` with metadata:

```json
{
  "type": "self_hosted_license",
  "tier": "pro",
  "license_type": "annual",
  "customer_email": "user@example.com",
  "customer_name": "John Doe",
  "company_name": "Acme Inc"
}
```

### Flow

1. Customer initiates checkout via `/api/v1/licenses/checkout`
2. Stripe redirects to checkout page
3. On success, webhook fires
4. License created in database
5. Email sent via Resend with license key

## Email Templates

### License Key Delivery

Sent after successful purchase:
- Subject: `🔑 Your Vaultbrix Self-Hosted {Tier} License Key`
- Contains: License key, tier, expiration, activation instructions

### License Expiring

Sent 30, 14, 7 days before expiration:
- Subject: `⚠️ Your Vaultbrix license expires in {N} days`
- Contains: License details, renewal link

## File Structure

```
control-plane/
├── src/
│   ├── db/migrations/
│   │   └── 027_self_hosted_licenses.sql
│   ├── services/
│   │   └── licensing.ts          # Core license logic
│   ├── routes/
│   │   └── licensing.ts          # API endpoints
│   └── index.ts                  # Route registration

frontend/
├── src/
│   ├── hooks/
│   │   └── useLicense.ts         # React hook
│   └── app/dashboard/settings/
│       └── license/
│           └── page.tsx          # Settings page
```

## Testing

### Create Test License
```bash
curl -X POST http://localhost:4100/api/v1/licenses \
  -H "Content-Type: application/json" \
  -d '{
    "customer_email": "test@example.com",
    "tier": "pro",
    "license_type": "annual"
  }'
```

### Activate License
```bash
curl -X POST http://localhost:4100/api/v1/licenses/activate \
  -H "Content-Type: application/json" \
  -d '{
    "license_key": "VBSH-PRO-20260216-XXXXXXXX-XXXX",
    "instance_id": "test-instance"
  }'
```

### Start Trial
```bash
curl -X POST http://localhost:4100/api/v1/licenses/trial/start \
  -H "Content-Type: application/json" \
  -d '{
    "instance_id": "test-instance"
  }'
```

## Support

- Email: support@vaultbrix.com
- Documentation: https://docs.vaultbrix.com/self-hosted
- License Portal: https://app.vaultbrix.com/licenses
