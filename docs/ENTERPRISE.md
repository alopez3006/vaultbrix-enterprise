# Vaultbrix Enterprise Plans

> European AI-Native Database Platform - Enterprise Tier Documentation

## Table of Contents

1. [Enterprise Tier Overview](#enterprise-tier-overview)
2. [Resource-Based Pricing](#resource-based-pricing)
3. [Dedicated Infrastructure](#dedicated-infrastructure)
4. [Provisioning Workflow](#provisioning-workflow)
5. [Implementation Checklist](#implementation-checklist)
6. [SLA & Support](#sla--support)
7. [Security & Compliance](#security--compliance)

---

## Enterprise Tier Overview

Vaultbrix offers two enterprise tiers for organizations requiring dedicated infrastructure, enhanced security, and premium support:

| Feature | Business (€149/mo) | Enterprise (€499/mo) | Enterprise+ (€499-1,299/mo) |
|---------|-------------------|---------------------|------------------------------|
| **Infrastructure** | Shared | Dedicated Container | Dedicated VPS |
| **Databases** | 10 | 25 | Unlimited |
| **Storage** | 100 GB | 500 GB | 500 GB - 2 TB |
| **Bandwidth** | 500 GB | 2 TB | Unlimited |
| **Agent Context Ops** | 50,000/mo | 200,000/mo | Unlimited |
| **Memory Slots** | Unlimited | Unlimited | Unlimited |
| **Read Replicas** | 2 | 5 | Unlimited (+€99/ea) |
| **BYOK Encryption** | No | Yes | Yes |
| **Dedicated VPS** | No | No | Yes |
| **Custom Domain** | Yes | Yes | Yes (unlimited) |
| **SSO (SAML/OIDC)** | SAML only | SAML + OIDC | SAML + OIDC + Custom IdP |
| **SLA Uptime** | 99.5% | 99.9% | 99.95% |
| **Support Response** | 8 hours | 4 hours | 1 hour |
| **Account Manager** | No | Shared | Dedicated |

### Target Customers

| Tier | Target | Use Case |
|------|--------|----------|
| **Enterprise** | Mid-market, 10-100 employees | Compliance needs, dedicated container |
| **Enterprise+** | 10-500 employees | Full VPS isolation, Swiss data residency |
| **Enterprise+ Pro** | 50-1000 employees | High-memory workloads, multiple replicas |
| **Enterprise+ Max** | 500+ employees | Maximum resources, multi-region HA |

---

## Resource-Based Pricing

### Enterprise Tier (€499/month base)

Base price includes:
- 25 databases
- 500 GB storage
- 2 TB bandwidth
- 200,000 Agent Context Operations
- 5 read replicas
- BYOK encryption
- 99.9% SLA

**Add-ons:**

| Resource | Unit Price | Notes |
|----------|------------|-------|
| Additional databases | €15/db/mo | Up to 100 total |
| Storage | €0.10/GB/mo | Above 500 GB |
| Bandwidth | €0.05/GB/mo | Above 2 TB |
| Agent Context Ops | €0.002/op | Above 200K/mo |
| Read replicas | €50/replica/mo | Above 5 replicas |
| Additional regions | €200/region/mo | Cross-region replication |

### Enterprise+ Tier (Custom Pricing)

**Base calculation formula:**

```
Monthly Cost = VPS Cost + Management Fee + Add-ons

Where:
- VPS Cost = Infomaniak/Exoscale instance cost (see table below)
- Management Fee = 40% of VPS cost (min €200/mo)
- Add-ons = Custom requirements
```

**Enterprise+ Tiers (Fixed Pricing):**

| Tier | vCPU | RAM | Storage | Monthly | Annual (10% off) |
|------|------|-----|---------|---------|------------------|
| **Enterprise+** | 4 | 16 GB | 500 GB NVMe | **€499/mo** | €5,390/yr |
| **Enterprise+ Pro** | 8 | 32 GB | 1 TB NVMe | **€799/mo** | €8,630/yr |
| **Enterprise+ Max** | 16 | 64 GB | 2 TB NVMe | **€1,299/mo** | €14,030/yr |

All tiers include:
- Dedicated VPS (Switzerland)
- BYOK encryption
- 99.95% SLA
- 1-hour support response
- Dedicated account manager
- Unlimited databases & AI ops

**Add-ons (any tier):**

| Add-on | Price | Notes |
|--------|-------|-------|
| Additional region | €200/mo | Cross-region replication |
| Extra storage | €0.15/GB/mo | Above tier allocation |
| Read replica | €99/mo | Per replica |
| HIPAA BAA | €200/mo | Compliance documentation |

**Enterprise+ Pricing Examples:**

| Customer Profile | Base Tier | Add-ons | Monthly Total |
|------------------|-----------|---------|---------------|
| Startup (compliance) | Enterprise+ €499 | None | **€499/mo** |
| Mid-size SaaS | Enterprise+ €499 | +1 region | **€699/mo** |
| Growing SaaS | Enterprise+ Pro €799 | +2 replicas | **€997/mo** |
| Financial services | Enterprise+ Pro €799 | +2 regions, HIPAA | **€1,199/mo** |
| Large enterprise | Enterprise+ Max €1,299 | +3 regions, HA | **€1,899/mo** |

**Minimum contract:** 12 months for annual pricing

---

## Dedicated Infrastructure

### Architecture: Shared vs Dedicated

```
┌─────────────────────────────────────────────────────────────────────────┐
│  SHARED INFRASTRUCTURE (Free / Starter / Pro / Business)               │
│                                                                         │
│  ┌───────────────────────────────────────────────────────────────────┐ │
│  │  VPS: vaultbrix-shared-ch-gva-2 (84.234.19.42)                    │ │
│  │                                                                    │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐               │ │
│  │  │ Caddy       │  │ Control     │  │ Frontend    │               │ │
│  │  │ (TLS/Proxy) │  │ Plane       │  │ (Next.js)   │               │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘               │ │
│  │                          │                                        │ │
│  │  ┌───────────────────────┴───────────────────────┐               │ │
│  │  │  Supabase Stack (Kong, GoTrue, PostgREST,     │               │ │
│  │  │  Realtime, Storage, Meta)                     │               │ │
│  │  └───────────────────────┬───────────────────────┘               │ │
│  │                          │                                        │ │
│  │  ┌───────────────────────┴───────────────────────┐               │ │
│  │  │  PostgreSQL 15 + pgvector                     │               │ │
│  │  │  ├── public (system)                          │               │ │
│  │  │  ├── tenant_abc123                            │               │ │
│  │  │  ├── tenant_def456    ← Schema isolation      │               │ │
│  │  │  ├── tenant_xyz789                            │               │ │
│  │  │  └── _vaultbrix (internal)                    │               │ │
│  │  └───────────────────────────────────────────────┘               │ │
│  └───────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│  DEDICATED INFRASTRUCTURE (Enterprise+)                                 │
│                                                                         │
│  ┌───────────────────────────────────────────────────────────────────┐ │
│  │  VPS: acme-corp.vaultbrix.com (Dedicated IP)                       │ │
│  │                                                                    │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐               │ │
│  │  │ Caddy       │  │ Control     │  │ Frontend    │               │ │
│  │  │ (TLS/Proxy) │  │ Plane       │  │ (Optional)  │               │ │
│  │  └─────────────┘  └─────────────┘  └─────────────┘               │ │
│  │                          │                                        │ │
│  │  ┌───────────────────────┴───────────────────────┐               │ │
│  │  │  Isolated Supabase Stack                      │               │ │
│  │  │  - Customer-specific JWT secrets              │               │ │
│  │  │  - Custom auth providers                      │               │ │
│  │  │  - Dedicated connection pool                  │               │ │
│  │  └───────────────────────┬───────────────────────┘               │ │
│  │                          │                                        │ │
│  │  ┌───────────────────────┴───────────────────────┐               │ │
│  │  │  Dedicated PostgreSQL 17                      │               │ │
│  │  │  - BYOK encryption at rest                    │               │ │
│  │  │  - Customer-owned backups                     │               │ │
│  │  │  - Custom extensions                          │               │ │
│  │  │  - Read replicas (optional)                   │               │ │
│  │  └───────────────────────────────────────────────┘               │ │
│  └───────────────────────────────────────────────────────────────────┘ │
│                                                                         │
│  Optional: Cross-region replica in de-fra-1                            │
└─────────────────────────────────────────────────────────────────────────┘
```

### Isolation Guarantees

| Aspect | Shared (Business) | Dedicated (Enterprise+) |
|--------|-------------------|------------------------|
| **Compute** | Shared CPU/RAM | Dedicated vCPU/RAM |
| **Database** | Schema isolation | Instance isolation |
| **Network** | Shared IP | Dedicated IP |
| **Storage** | Shared disk | Dedicated SSD |
| **Secrets** | Shared JWT secret | Customer-specific secrets |
| **Backups** | Shared S3 bucket | Dedicated S3 bucket/path |
| **Kernel** | Shared (container) | Dedicated (VM) |

---

## Provisioning Workflow

### Phase 1: Sales & Contract (Days 1-3)

```
┌─────────────────────────────────────────────────────────────────┐
│  1. QUALIFICATION                                               │
│     □ Confirm Enterprise+ requirements                          │
│     □ Assess compliance needs (GDPR, LPD, industry-specific)    │
│     □ Estimate resource requirements                            │
│     □ Identify custom integration needs                         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. PROPOSAL                                                    │
│     □ Select VPS tier based on requirements                     │
│     □ Calculate monthly cost (VPS + Mgmt + Add-ons)             │
│     □ Define SLA terms (uptime, support response)               │
│     □ Specify data residency (ch-gva-2, de-fra-1)               │
│     □ Send proposal document                                    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  3. CONTRACT                                                    │
│     □ Sign Enterprise Agreement                                 │
│     □ Collect billing information                               │
│     □ Receive first payment (or PO for annual)                  │
│     □ Schedule kickoff call                                     │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 2: Infrastructure Setup (Days 4-7)

#### Step 2.1: VPS Provisioning

```bash
# 1. Create VPS on Infomaniak Cloud
# Login to manager.infomaniak.com → Public Cloud → Create Instance

# Instance details:
# - Name: vaultbrix-enterprise-{customer_slug}
# - Region: ch-gva-2 (Geneva, Switzerland)
# - Image: Ubuntu 24.04 LTS
# - Flavor: Based on tier (see pricing table)
# - Network: Create dedicated network or use default
# - Security Group: vaultbrix-enterprise (see below)
# - SSH Key: Add vaultbrix-ops public key

# 2. Note the assigned IP address
ENTERPRISE_VPS_IP="<assigned_ip>"
CUSTOMER_SLUG="acme-corp"
```

#### Step 2.2: DNS Configuration

```bash
# Add DNS records (Infomaniak DNS or customer's DNS)

# A Records:
# ${CUSTOMER_SLUG}.vaultbrix.com     → ${ENTERPRISE_VPS_IP}
# db.${CUSTOMER_SLUG}.vaultbrix.com  → ${ENTERPRISE_VPS_IP}
# api.${CUSTOMER_SLUG}.vaultbrix.com → ${ENTERPRISE_VPS_IP}

# Or for customer's domain:
# db.customer.com                   → ${ENTERPRISE_VPS_IP}
# api.customer.com                  → ${ENTERPRISE_VPS_IP}
```

#### Step 2.3: Server Bootstrap

```bash
#!/bin/bash
# scripts/enterprise/bootstrap-dedicated-vps.sh

set -euo pipefail

CUSTOMER_SLUG="${1:?Usage: $0 <customer_slug>}"
VPS_IP="${2:?Usage: $0 <customer_slug> <vps_ip>}"
SSH_KEY="~/.ssh/id_rsa_infomaniak"

echo "=== Bootstrapping Enterprise VPS for ${CUSTOMER_SLUG} ==="

# SSH to new VPS
ssh -i ${SSH_KEY} ubuntu@${VPS_IP} << 'REMOTE_SCRIPT'

# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker ubuntu

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Create project directory
sudo mkdir -p /opt/vaultbrix
sudo chown ubuntu:ubuntu /opt/vaultbrix

# Install monitoring tools
sudo apt install -y htop iotop nethogs

# Configure firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw allow 5432/tcp  # PostgreSQL (optional, for direct access)
sudo ufw --force enable

# Configure fail2ban
sudo apt install -y fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban

echo "=== Bootstrap complete ==="

REMOTE_SCRIPT

echo "VPS ${VPS_IP} bootstrapped for ${CUSTOMER_SLUG}"
```

#### Step 2.4: Generate Customer Secrets

```bash
#!/bin/bash
# scripts/enterprise/generate-customer-secrets.sh

CUSTOMER_SLUG="${1:?Usage: $0 <customer_slug>}"
OUTPUT_DIR="./enterprise-secrets/${CUSTOMER_SLUG}"

mkdir -p ${OUTPUT_DIR}

echo "=== Generating secrets for ${CUSTOMER_SLUG} ==="

# Generate all required secrets
cat > ${OUTPUT_DIR}/.env << EOF
# Vaultbrix Enterprise - ${CUSTOMER_SLUG}
# Generated: $(date -u +"%Y-%m-%dT%H:%M:%SZ")
# DO NOT COMMIT THIS FILE

# === PostgreSQL ===
POSTGRES_PASSWORD=$(openssl rand -base64 32)
POSTGRES_DB=postgres
POSTGRES_USER=postgres

# === JWT (Supabase) ===
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
ANON_KEY=<generate_with_jwt_secret>
SERVICE_ROLE_KEY=<generate_with_jwt_secret>

# === Control Plane ===
FRONTEND_SECRET=$(openssl rand -hex 32)
SERVICE_API_KEYS=$(openssl rand -hex 32),$(openssl rand -hex 32)

# === NextAuth ===
NEXTAUTH_SECRET=$(openssl rand -base64 32)
AUTH_SECRET=$(openssl rand -base64 32)

# === Customer Domain ===
SITE_URL=https://${CUSTOMER_SLUG}.vaultbrix.com
API_EXTERNAL_URL=https://api.${CUSTOMER_SLUG}.vaultbrix.com

# === S3/Storage (Exoscale SOS) ===
GLOBAL_S3_BUCKET=vaultbrix-enterprise-${CUSTOMER_SLUG}
AWS_ACCESS_KEY_ID=<from_exoscale>
AWS_SECRET_ACCESS_KEY=<from_exoscale>
S3_REGION=ch-gva-2

# === BYOK Encryption (if enabled) ===
# ENCRYPTION_KEY=<customer_provided_or_generated>

# === Snipara ===
SNIPARA_PROJECT_SLUG=${CUSTOMER_SLUG}
# SNIPARA_API_KEY=<provision_via_snipara_admin>

EOF

echo "Secrets written to ${OUTPUT_DIR}/.env"
echo ""
echo "NEXT STEPS:"
echo "1. Generate JWT keys using: cd supabase/docker && ./generate-keys.sh"
echo "2. Create S3 bucket on Exoscale SOS"
echo "3. Provision Snipara project"
echo "4. Store secrets in password manager"
```

#### Step 2.5: Deploy Supabase Stack

```bash
#!/bin/bash
# scripts/enterprise/deploy-dedicated-stack.sh

CUSTOMER_SLUG="${1:?Usage: $0 <customer_slug>}"
VPS_IP="${2:?Usage: $0 <customer_slug> <vps_ip>}"
SSH_KEY="~/.ssh/id_rsa_infomaniak"
SECRETS_DIR="./enterprise-secrets/${CUSTOMER_SLUG}"

echo "=== Deploying Vaultbrix Stack to ${CUSTOMER_SLUG} ==="

# 1. Copy configuration files
scp -i ${SSH_KEY} -r ${SECRETS_DIR}/.env ubuntu@${VPS_IP}:/opt/vaultbrix/.env

# 2. Clone/update vaultbrix-infra
ssh -i ${SSH_KEY} ubuntu@${VPS_IP} << 'REMOTE_SCRIPT'
cd /opt/vaultbrix

# Clone infrastructure repo (or pull if exists)
if [ -d "vaultbrix-infra" ]; then
    cd vaultbrix-infra && git pull
else
    git clone https://github.com/alopez3006/vaultbrix-infra.git
    cd vaultbrix-infra
fi

# Copy environment file
cp /opt/vaultbrix/.env .env

# Deploy full stack
docker-compose -f docker/docker-compose.base.yml up -d

# Wait for services
echo "Waiting for services to start..."
sleep 30

# Verify health
docker-compose -f docker/docker-compose.base.yml ps

REMOTE_SCRIPT

echo "=== Stack deployed to ${VPS_IP} ==="
```

### Phase 3: Configuration (Days 7-10)

#### Step 3.1: Customer Onboarding Record

```sql
-- Add to _vaultbrix.dedicated_instances table (create if not exists)

CREATE TABLE IF NOT EXISTS _vaultbrix.dedicated_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_slug TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,

    -- Infrastructure
    vps_provider TEXT NOT NULL DEFAULT 'infomaniak',
    vps_region TEXT NOT NULL DEFAULT 'ch-gva-2',
    vps_ip INET NOT NULL,
    vps_tier TEXT NOT NULL,  -- starter, standard, performance, high-memory, enterprise

    -- Domains
    primary_domain TEXT NOT NULL,  -- acme-corp.vaultbrix.com
    custom_domains TEXT[],         -- ['db.acme.com', 'api.acme.com']

    -- Billing
    plan_tier TEXT NOT NULL DEFAULT 'enterprise_plus',
    monthly_base_cost DECIMAL(10,2) NOT NULL,
    billing_contact_email TEXT NOT NULL,
    stripe_customer_id TEXT,
    contract_start_date DATE NOT NULL,
    contract_end_date DATE,  -- NULL for month-to-month

    -- Status
    status TEXT NOT NULL DEFAULT 'provisioning',
    -- provisioning, active, suspended, decommissioning, decommissioned

    -- Support
    support_tier TEXT NOT NULL DEFAULT 'priority',  -- standard, priority, dedicated
    account_manager_email TEXT,

    -- Compliance
    data_residency TEXT NOT NULL DEFAULT 'CH',
    compliance_requirements TEXT[],  -- ['GDPR', 'LPD', 'SOC2']
    byok_enabled BOOLEAN DEFAULT false,

    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    notes TEXT
);

-- Insert customer record
INSERT INTO _vaultbrix.dedicated_instances (
    customer_slug,
    customer_name,
    vps_ip,
    vps_tier,
    primary_domain,
    monthly_base_cost,
    billing_contact_email,
    contract_start_date,
    compliance_requirements
) VALUES (
    'acme-corp',
    'ACME Corporation',
    '192.0.2.100',
    'performance',
    'acme-corp.vaultbrix.com',
    368.00,  -- Performance tier with management fee
    'billing@acme.com',
    CURRENT_DATE,
    ARRAY['GDPR', 'LPD']
);
```

#### Step 3.2: Snipara Project Setup

```bash
# Create dedicated Snipara project for enterprise customer
# Via Snipara Admin API or Dashboard

curl -X POST https://api.snipara.com/admin/projects \
  -H "Authorization: Bearer ${SNIPARA_ADMIN_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "acme-corp",
    "name": "ACME Corporation",
    "tier": "enterprise",
    "features": {
      "mcp_enabled": true,
      "autonomous_mode": true,
      "custom_embeddings": true,
      "priority_processing": true
    },
    "limits": {
      "requests_per_month": -1,
      "memory_slots": -1
    }
  }'
```

#### Step 3.3: Customer Admin Account

```bash
# Create initial admin user for customer
# Via GoTrue Admin API

curl -X POST https://api.${CUSTOMER_SLUG}.vaultbrix.com/auth/v1/admin/users \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@acme.com",
    "password": "<generate_temp_password>",
    "email_confirm": true,
    "user_metadata": {
      "role": "admin",
      "company": "ACME Corporation"
    }
  }'

# Send welcome email with:
# - Dashboard URL
# - Temporary password
# - MCP endpoint
# - API documentation link
```

### Phase 4: Validation & Handoff (Days 10-14)

```
┌─────────────────────────────────────────────────────────────────┐
│  VALIDATION CHECKLIST                                           │
│                                                                 │
│  Infrastructure:                                                │
│  □ VPS accessible via SSH                                       │
│  □ All Docker services healthy                                  │
│  □ PostgreSQL accepting connections                             │
│  □ Caddy TLS certificates issued                                │
│  □ Custom domain resolving correctly                            │
│                                                                 │
│  Security:                                                      │
│  □ Firewall rules verified                                      │
│  □ Fail2ban active                                              │
│  □ JWT secrets unique to customer                               │
│  □ S3 bucket isolated                                           │
│  □ BYOK configured (if applicable)                              │
│                                                                 │
│  Functionality:                                                 │
│  □ Admin can login to dashboard                                 │
│  □ Database creation works                                      │
│  □ Storage uploads work                                         │
│  □ Realtime subscriptions work                                  │
│  □ MCP endpoint responding                                      │
│  □ Snipara context queries work                                 │
│                                                                 │
│  Monitoring:                                                    │
│  □ Health check endpoint monitored                              │
│  □ Alerting configured (PagerDuty/Opsgenie)                     │
│  □ Backup job scheduled                                         │
│  □ Log aggregation configured                                   │
│                                                                 │
│  Documentation:                                                 │
│  □ Customer-specific runbook created                            │
│  □ Escalation contacts documented                               │
│  □ Recovery procedures tested                                   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  HANDOFF MEETING                                                │
│                                                                 │
│  Attendees: Customer Admin, Vaultbrix Account Manager, DevOps   │
│                                                                 │
│  Agenda:                                                        │
│  1. Dashboard walkthrough                                       │
│  2. MCP/Snipara demo                                            │
│  3. Support process overview                                    │
│  4. Billing & usage monitoring                                  │
│  5. Q&A                                                         │
│                                                                 │
│  Deliverables:                                                  │
│  □ Welcome packet (credentials, endpoints, docs)                │
│  □ Support contact card                                         │
│  □ SLA document signed                                          │
│  □ First invoice sent                                           │
└─────────────────────────────────────────────────────────────────┘
```

---

## Implementation Checklist

### Control Plane Changes Required

```typescript
// 1. Add Enterprise+ tier to config/enterprise.ts

export const ENTERPRISE_PLUS_FEATURES: EnterprisePlanFeatures = {
  name: 'Enterprise+',
  price_monthly: 0,  // Custom pricing
  price_annual: 0,

  // Resources (unlimited)
  databases: -1,
  storage_gb: -1,
  bandwidth_gb: -1,
  snipara_requests: -1,
  snipara_memory_entries: -1,

  // Infrastructure
  dedicated_vps: true,
  read_replicas: -1,  // Custom
  dedicated_resources: true,
  priority_scheduling: true,
  cross_region_backup: true,

  // Security
  sso_saml: true,
  sso_oidc: true,
  ip_allowlisting: true,
  audit_logging: true,
  audit_log_retention_days: 365,
  byok_encryption: true,

  // Support
  sla_uptime: 99.95,
  support_priority: 'dedicated',
  support_response_hours: 1,
  dedicated_account_manager: true,
};

// 2. Add dedicated_instances table migration

// 3. Add enterprise admin endpoints:
// - GET  /admin/enterprise/instances
// - POST /admin/enterprise/instances
// - GET  /admin/enterprise/instances/:slug
// - PUT  /admin/enterprise/instances/:slug
// - POST /admin/enterprise/instances/:slug/suspend
// - POST /admin/enterprise/instances/:slug/resume
```

### Database Migration

```sql
-- migrations/20240215_add_dedicated_instances.sql

-- Dedicated enterprise instances tracking
CREATE TABLE _vaultbrix.dedicated_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_slug TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    vps_provider TEXT NOT NULL DEFAULT 'infomaniak',
    vps_region TEXT NOT NULL DEFAULT 'ch-gva-2',
    vps_ip INET NOT NULL,
    vps_tier TEXT NOT NULL,
    primary_domain TEXT NOT NULL,
    custom_domains TEXT[],
    plan_tier TEXT NOT NULL DEFAULT 'enterprise_plus',
    monthly_base_cost DECIMAL(10,2) NOT NULL,
    billing_contact_email TEXT NOT NULL,
    stripe_customer_id TEXT,
    contract_start_date DATE NOT NULL,
    contract_end_date DATE,
    status TEXT NOT NULL DEFAULT 'provisioning',
    support_tier TEXT NOT NULL DEFAULT 'priority',
    account_manager_email TEXT,
    data_residency TEXT NOT NULL DEFAULT 'CH',
    compliance_requirements TEXT[],
    byok_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    notes TEXT
);

-- Index for status queries
CREATE INDEX idx_dedicated_instances_status ON _vaultbrix.dedicated_instances(status);

-- Audit log for enterprise instances
CREATE TABLE _vaultbrix.dedicated_instance_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID REFERENCES _vaultbrix.dedicated_instances(id),
    event_type TEXT NOT NULL,  -- created, updated, suspended, resumed, decommissioned
    event_data JSONB,
    performed_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Scripts to Create

```
scripts/enterprise/
├── bootstrap-dedicated-vps.sh     # Initial VPS setup
├── generate-customer-secrets.sh   # Generate all secrets
├── deploy-dedicated-stack.sh      # Deploy Supabase stack
├── backup-enterprise-instance.sh  # Customer-specific backup
├── rotate-enterprise-secrets.sh   # Secret rotation for single customer
├── health-check-enterprise.sh     # Health verification
└── decommission-instance.sh       # Safe teardown
```

---

## SLA & Support

### Service Level Agreement

| Metric | Enterprise (€499) | Enterprise+ (Custom) |
|--------|-------------------|---------------------|
| **Uptime** | 99.9% | 99.95% |
| **Monthly Downtime** | < 43 min | < 22 min |
| **Planned Maintenance** | 4h notice | 24h notice |
| **Emergency Response** | 4 hours | 1 hour |
| **General Support** | 8 hours | 4 hours |
| **Credits for Downtime** | 10% per 0.1% | 25% per 0.1% |

### Support Channels

| Channel | Enterprise | Enterprise+ |
|---------|------------|-------------|
| Email | support@starbox-group.com | dedicated@starbox-group.com |
| Slack | Shared channel | Private channel |
| Phone | Business hours | 24/7 |
| Video Call | Scheduled | On-demand |

### Escalation Matrix

| Severity | Description | Response | Resolution |
|----------|-------------|----------|------------|
| **P1 - Critical** | Service down, data loss risk | 15 min | 4 hours |
| **P2 - High** | Major feature broken | 1 hour | 8 hours |
| **P3 - Medium** | Feature degraded | 4 hours | 24 hours |
| **P4 - Low** | Minor issue, question | 8 hours | 72 hours |

---

## Security & Compliance

### Data Residency

All Enterprise+ instances are deployed in:
- **Primary:** ch-gva-2 (Geneva, Switzerland)
- **Secondary (optional):** de-fra-1 (Frankfurt, Germany)

No data leaves the specified region(s).

### Compliance Certifications

| Standard | Status | Notes |
|----------|--------|-------|
| **GDPR** | Compliant | DPA available |
| **LPD** | Compliant | Swiss data protection |
| **SOC 2 Type II** | In Progress | Expected Q3 2024 |
| **ISO 27001** | Planned | 2025 roadmap |
| **HIPAA** | On Request | BAA available for Enterprise+ |

### BYOK (Bring Your Own Key)

Enterprise+ customers can provide their own encryption keys:

1. **Key Generation:** Customer generates AES-256 key
2. **Key Delivery:** Secure transfer via encrypted channel
3. **Key Storage:** Stored in customer's dedicated HSM or KMS
4. **Usage:** Used for database encryption at rest
5. **Rotation:** Customer-initiated, coordinated maintenance

### Audit Logging

Enterprise+ includes comprehensive audit logging:

```json
{
  "timestamp": "2024-02-15T10:30:00Z",
  "event_type": "database.query",
  "actor": {
    "user_id": "uuid",
    "email": "user@acme.com",
    "ip": "192.0.2.50"
  },
  "resource": {
    "type": "table",
    "name": "users",
    "schema": "public"
  },
  "action": "SELECT",
  "result": "success",
  "metadata": {
    "rows_affected": 100,
    "duration_ms": 45
  }
}
```

Retention: 365 days (Enterprise+), exportable to customer's SIEM.

---

## Quick Reference

### Pricing Summary

| Tier | Monthly | Annual | Specs |
|------|---------|--------|-------|
| **Enterprise+** | €499 | €5,390 | 4 vCPU, 16GB, 500GB |
| **Enterprise+ Pro** | €799 | €8,630 | 8 vCPU, 32GB, 1TB |
| **Enterprise+ Max** | €1,299 | €14,030 | 16 vCPU, 64GB, 2TB |

**Common Add-ons:**
- +€200/mo per additional region
- +€99/mo per read replica
- +€200/mo for HIPAA BAA

### Provisioning Timeline

| Phase | Duration | Activities |
|-------|----------|------------|
| Sales | 1-3 days | Qualification, proposal, contract |
| Setup | 3-4 days | VPS, DNS, secrets, deployment |
| Config | 3-4 days | Snipara, admin account, integrations |
| Validation | 3-4 days | Testing, monitoring, handoff |
| **Total** | **10-14 days** | Contract to go-live |

### Key Contacts

| Role | Responsibility |
|------|----------------|
| Sales | Qualification, pricing, contract |
| DevOps | VPS provisioning, deployment |
| Support | Handoff, ongoing support |
| Account Manager | Relationship, renewals |

---

## Self-Hosted Licensing

For organizations requiring on-premises deployment or private cloud infrastructure.

### Annual Subscription Model

| License | Annual Price | Monthly Equiv. | Includes |
|---------|-------------|----------------|----------|
| **Self-Hosted Starter** | €2,999/yr | ~€250/mo | Core platform, email support, 1yr updates |
| **Self-Hosted Pro** | €7,999/yr | ~€667/mo | + MCP server, Snipara, priority support |
| **Self-Hosted Enterprise** | €14,999/yr | ~€1,250/mo | + Dedicated CSM, SLA, compliance docs |

### Perpetual License + Maintenance

| License | One-Time Purchase | Annual Maintenance (20%) | Year 1 Total |
|---------|-------------------|-------------------------|--------------|
| **Starter Perpetual** | €9,999 | €2,000/yr | €11,999 |
| **Pro Perpetual** | €24,999 | €5,000/yr | €29,999 |
| **Enterprise Perpetual** | €49,999 | €10,000/yr | €59,999 |

> **Note:** Perpetual licenses include first year maintenance. Subsequent years require annual maintenance fee for updates, security patches, and support.

### Managed Self-Hosted (Custom)

For organizations wanting their own infrastructure with Vaultbrix management:

| Add-on | Price | Description |
|--------|-------|-------------|
| **Remote Management** | +€500/mo | Vaultbrix manages your infrastructure remotely |
| **24/7 Monitoring** | +€300/mo | Proactive monitoring & alerting |
| **Dedicated Support Channel** | +€200/mo | Slack/Teams integration, 4h response |

### What's Included

**Self-Hosted Starter (€2,999/yr or €9,999 perpetual):**
- Core Vaultbrix platform (PostgreSQL 17 + pgvector)
- Supabase-compatible API (GoTrue, PostgREST, Realtime)
- Email support (48h response)
- 1 year of updates & security patches
- Deployment documentation
- Basic onboarding call

**Self-Hosted Pro adds (€7,999/yr or €24,999 perpetual):**
- Full MCP server deployment
- Snipara context engine (on-prem)
- Priority email support (24h response)
- Quarterly security updates
- Integration support (Claude Code, Cursor)
- 2 onboarding sessions

**Self-Hosted Enterprise adds (€14,999/yr or €49,999 perpetual):**
- Dedicated Customer Success Manager
- 99.9% SLA commitment
- SOC 2 / GDPR / LPD compliance documentation
- Quarterly security review calls
- Custom integration support
- Unlimited onboarding sessions
- Annual architecture review

### Self-Hosted Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **vCPU** | 4 | 8+ |
| **RAM** | 16 GB | 32 GB |
| **Storage** | 200 GB SSD | 500 GB NVMe |
| **OS** | Ubuntu 22.04 LTS | Ubuntu 24.04 LTS |
| **Docker** | 24.0+ | Latest |
| **Network** | Public IP + TLS | Private network + load balancer |

### Contact for Self-Hosted

Email: enterprise@vaultbrix.com
Web: https://vaultbrix.com/contact/enterprise

---

## Appendix: Scripts

See `scripts/enterprise/` directory for all provisioning scripts.

### Environment Template

See `env/.env.enterprise.example` for full environment variable template.
