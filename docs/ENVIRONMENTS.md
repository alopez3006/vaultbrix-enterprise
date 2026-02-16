# Environment Policy

> **SOC 2 Reference:** CC6.1 (Logical Access), CC8.1 (Change Management)
>
> This document defines the environment separation policy for Vaultbrix, ensuring compliance with SOC 2 Type II requirements.

## Overview

Vaultbrix maintains strict separation between development, staging, and production environments to protect customer data and ensure system integrity.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ENVIRONMENT ARCHITECTURE                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐       │
│  │   DEVELOPMENT   │     │     STAGING     │     │   PRODUCTION    │       │
│  │  (Local Docker) │ ──► │  (Branch/VPS)   │ ──► │   (VPS)         │       │
│  │                 │     │                 │     │                 │       │
│  │  • Synthetic    │     │  • Anonymized   │     │  • Real data    │       │
│  │    data only    │     │    data only    │     │  • Swiss hosted │       │
│  │  • Local creds  │     │  • Test creds   │     │  • Prod creds   │       │
│  │  • No PII       │     │  • No real PII  │     │  • Full PII     │       │
│  └─────────────────┘     └─────────────────┘     └─────────────────┘       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Environment Definitions

### Development (Local)

| Attribute | Value |
|-----------|-------|
| **Purpose** | Feature development, debugging, testing |
| **Location** | Developer workstations (Docker) |
| **Data** | Synthetic/seed data only |
| **Credentials** | Local development secrets |
| **Access** | Individual developers |
| **Deployment** | Manual (`docker compose -f docker-compose.dev.yml up`) |

**Allowed:**
- Experimental code changes
- Debugging with verbose logging
- Direct database access
- Breaking changes during development

**Prohibited:**
- Production data (even anonymized)
- Production credentials
- External network access to services

### Staging (Pre-production)

| Attribute | Value |
|-----------|-------|
| **Purpose** | Integration testing, QA, demo |
| **Location** | Separate namespace or branch |
| **Data** | Anonymized production-like data |
| **Credentials** | Staging-specific secrets |
| **Access** | Development team |
| **Deployment** | CI/CD via `deploy-staging.yml` |

**Allowed:**
- Production-like configuration
- Performance testing
- Integration testing
- External service testing (Stripe test mode)

**Prohibited:**
- Real customer data
- Production API keys
- Public exposure without auth

### Production

| Attribute | Value |
|-----------|-------|
| **Purpose** | Live customer service |
| **Location** | Infomaniak VPS (84.234.19.42) |
| **Data** | Real customer data |
| **Credentials** | Production secrets (rotated) |
| **Access** | Authorized operators only |
| **Deployment** | CI/CD via `deploy-production.yml` |

**Allowed:**
- Approved, tested changes only
- Monitored deployments
- Scheduled maintenance

**Prohibited:**
- Direct database modifications
- Untested code
- Debugging with sensitive data exposure

## Data Handling Rules

### Production Data Protection (CC6.5)

| Rule | Enforcement |
|------|-------------|
| No production data in dev | Manual review + CI checks |
| No production data in staging | Anonymization required |
| No credentials in code | Secretlint + TruffleHog |
| Encryption at rest | PostgreSQL encryption |
| Encryption in transit | TLS 1.3 required |

### Data Anonymization Requirements

When creating staging data from production:

1. **Remove all PII:**
   - Email addresses → `user_[hash]@example.com`
   - Names → Faker-generated names
   - Phone numbers → `+1-555-xxx-xxxx`
   - IP addresses → `0.0.0.0`

2. **Preserve structure:**
   - Foreign key relationships
   - Data distributions
   - Schema integrity

3. **Never copy:**
   - Passwords (even hashed)
   - API keys
   - OAuth tokens
   - Payment information

## Access Control Matrix

| Role | Development | Staging | Production |
|------|-------------|---------|------------|
| Developer | Full | Full | Read logs only |
| Senior Developer | Full | Full | Deploy + read |
| DevOps | Full | Full | Full |
| Admin | Full | Full | Full |

## Credential Management

### Environment-Specific Secrets

| Secret Type | Development | Staging | Production |
|-------------|-------------|---------|------------|
| JWT_SECRET | Local default | Unique per env | Rotated monthly |
| Database password | `postgres` | Unique | Rotated monthly |
| API keys | Test/mock | Test mode | Live |
| OAuth | Dev app | Dev app | Prod app |

### Rotation Schedule

| Credential | Frequency | Method |
|------------|-----------|--------|
| JWT_SECRET | Monthly | `scripts/rotate-secrets.sh` |
| Database password | Monthly | Manual + deploy |
| Service API keys | Monthly | `scripts/rotate-secrets.sh` |
| OAuth secrets | Annually | Provider console |

## Deployment Pipeline

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Feature    │     │    main      │     │  Production  │
│   Branch     │ ──► │   Branch     │ ──► │   Deploy     │
│              │     │              │     │              │
│  • PR Review │     │  • CI Pass   │     │  • Approval  │
│  • CI Tests  │     │  • Security  │     │  • Tag/Release│
│  • Lint      │     │  • Staging   │     │  • Monitor   │
└──────────────┘     └──────────────┘     └──────────────┘
```

### Branch Protection (Required)

```yaml
main:
  required_pull_request_reviews:
    required_approving_review_count: 1
  required_status_checks:
    strict: true
    contexts:
      - "ci / lint-and-test"
      - "security / security-scan"
  enforce_admins: true
```

## Compliance Checklist

### SOC 2 CC6.1 - Logical Access

- [x] Environments are logically separated
- [x] Access controls differ by environment
- [x] Credentials are environment-specific
- [x] Production access is restricted

### SOC 2 CC8.1 - Change Management

- [ ] Changes require PR approval (pending branch protection)
- [x] CI/CD pipeline validates changes
- [x] Security scanning before deploy
- [x] Audit trail via git history

### SOC 2 CC6.5 - Data Protection

- [x] Production data protected
- [x] No production data in dev
- [x] Encryption in transit (TLS)
- [ ] Encryption at rest (pending PostgreSQL config)

## Quick Reference

### Starting Development Environment

```bash
# 1. Start Supabase stack
docker compose -f docker-compose.dev.yml up -d

# 2. Wait for healthy
docker compose -f docker-compose.dev.yml ps

# 3. Start frontend (separate terminal)
cd frontend && pnpm dev

# 4. Start control plane (separate terminal)
cd control-plane && bun run dev

# 5. Access services
# - Frontend: http://localhost:3000
# - API: http://localhost:4100
# - Supabase API: http://localhost:8000
# - Database: localhost:54322
# - MailHog: http://localhost:8025
```

### Resetting Development Environment

```bash
# Stop and remove all data
docker compose -f docker-compose.dev.yml down -v

# Start fresh
docker compose -f docker-compose.dev.yml up -d
```

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Claude | Initial environment policy |

---

**Related Documents:**
- [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) - Security audit findings
- [INCIDENT_RESPONSE.md](./INCIDENT_RESPONSE.md) - Incident response plan
- [../CLAUDE.md](../CLAUDE.md) - Development guidelines
