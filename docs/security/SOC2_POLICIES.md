# Vaultbrix Security Policies (SOC 2 Preparation)

> **Status**: In Progress
> **Last Updated**: February 2026
> **Owner**: Starbox Group GmbH

This document outlines security policies and controls in preparation for SOC 2 Type II certification.

---

## Table of Contents

1. [Information Security Policy](#1-information-security-policy)
2. [Access Control Policy](#2-access-control-policy)
3. [Change Management Policy](#3-change-management-policy)
4. [Incident Response Plan](#4-incident-response-plan)
5. [Business Continuity Plan](#5-business-continuity-plan)
6. [Vendor Management Policy](#6-vendor-management-policy)
7. [Data Classification Policy](#7-data-classification-policy)
8. [Encryption Policy](#8-encryption-policy)

---

## 1. Information Security Policy

### 1.1 Purpose

This policy establishes the framework for protecting Vaultbrix information assets and customer data.

### 1.2 Scope

Applies to all employees, contractors, and systems that access Vaultbrix infrastructure or customer data.

### 1.3 Principles

| Principle | Description |
|-----------|-------------|
| **Confidentiality** | Customer data is protected from unauthorized access |
| **Integrity** | Data is accurate and unaltered |
| **Availability** | Services are accessible when needed (99.5% target) |
| **Swiss Sovereignty** | All customer data resides in Switzerland |

### 1.4 Responsibilities

- **Security Officer**: Overall security program oversight
- **Engineering Team**: Implement security controls
- **All Staff**: Follow security policies, report incidents

### 1.5 Controls Implemented

- [x] AES-256 encryption at rest
- [x] TLS 1.3 encryption in transit
- [x] Role-based access control (RBAC)
- [x] Audit logging for enterprise customers
- [x] Rate limiting on all API endpoints
- [x] Security headers (X-Frame-Options, CSP, etc.)

---

## 2. Access Control Policy

### 2.1 Principle of Least Privilege

Users and systems are granted only the minimum access necessary to perform their functions.

### 2.2 Authentication Requirements

| Access Type | Requirement |
|-------------|-------------|
| Production infrastructure | SSH key + MFA |
| Admin dashboard | GitHub OAuth + session |
| Database direct access | IP whitelist + credentials |
| Customer API | JWT tokens with expiration |

### 2.3 Access Review

- **Quarterly**: Review all production access permissions
- **On termination**: Immediately revoke all access
- **On role change**: Adjust permissions within 24 hours

### 2.4 Privileged Access

| Role | Access Level | Audit |
|------|--------------|-------|
| Root/Admin | Full infrastructure | Every action logged |
| Developer | Code + staging only | PR-based access |
| Support | Read-only production | Ticket-based, logged |

### 2.5 Password/Secret Requirements

```
Minimum Requirements:
- Length: 16+ characters for service accounts
- Complexity: Mixed case, numbers, symbols
- Rotation: Service keys rotated quarterly
- Storage: Never in code, use environment variables
```

---

## 3. Change Management Policy

### 3.1 Change Types

| Type | Description | Approval Required |
|------|-------------|-------------------|
| Standard | Routine, pre-approved changes | No |
| Normal | Scheduled changes to production | Yes (PR review) |
| Emergency | Critical security patches | Post-implementation review |

### 3.2 Change Process

```
1. Create PR with description
2. Automated CI/CD checks run
   - Type checking
   - Unit tests
   - Security scan (CodeQL, Semgrep)
   - Dependency audit
3. Code review by CODEOWNER
4. Approval required before merge
5. Automated deployment to staging
6. Manual verification (if needed)
7. Deployment to production
```

### 3.3 Rollback Procedure

```bash
# Immediate rollback via Git revert
git revert <commit-sha>
git push origin main

# Or via deployment:
./scripts/rollback.sh <previous-version>
```

### 3.4 Change Documentation

All changes must include:
- [ ] Description of what changed
- [ ] Why it changed
- [ ] How to test
- [ ] Rollback plan

---

## 4. Incident Response Plan

### 4.1 Incident Classification

| Severity | Description | Response Time |
|----------|-------------|---------------|
| **P1 - Critical** | Service outage, data breach | 15 minutes |
| **P2 - High** | Partial outage, security vulnerability | 1 hour |
| **P3 - Medium** | Performance degradation | 4 hours |
| **P4 - Low** | Minor issues | 24 hours |

### 4.2 Response Process

```
1. DETECT
   - Automated monitoring alerts
   - Customer reports
   - Security scan findings

2. TRIAGE
   - Classify severity
   - Assign incident commander
   - Notify stakeholders

3. CONTAIN
   - Isolate affected systems
   - Preserve evidence
   - Prevent further damage

4. ERADICATE
   - Remove root cause
   - Patch vulnerabilities
   - Update configurations

5. RECOVER
   - Restore services
   - Verify functionality
   - Monitor for recurrence

6. LESSONS LEARNED
   - Document timeline
   - Identify improvements
   - Update procedures
```

### 4.3 Communication

| Audience | P1 | P2 | P3 | P4 |
|----------|----|----|----|----|
| Internal team | Immediate | 30 min | 4 hours | Daily |
| Affected customers | 1 hour | 4 hours | 24 hours | As needed |
| Status page | 15 min | 1 hour | If extended | No |

### 4.4 Contact Information

```
Security Incidents: security@starbox-group.com
On-Call: [Internal Pager System]
Legal: legal@starbox-group.com
```

---

## 5. Business Continuity Plan

### 5.1 Recovery Objectives

| Metric | Target |
|--------|--------|
| **RTO** (Recovery Time Objective) | 4 hours |
| **RPO** (Recovery Point Objective) | 1 hour |
| **Uptime SLA** | 99.5% |

### 5.2 Backup Strategy

| Component | Frequency | Retention | Location |
|-----------|-----------|-----------|----------|
| PostgreSQL | Continuous WAL | 30 days | Swiss S3 |
| Daily snapshots | Daily | 7 days (free), 30 days (pro) | Swiss S3 |
| Object storage | Real-time replication | - | Swiss S3 |
| Configurations | Git + encrypted backups | Indefinite | Swiss S3 |

### 5.3 Disaster Recovery

**Scenario: Primary data center failure**

```
1. Failover to DR site (manual, planned)
2. Restore from latest backup
3. Update DNS to DR endpoints
4. Verify service restoration
5. Communicate to customers
```

### 5.4 Testing

- **Quarterly**: Backup restoration test
- **Annually**: Full DR failover drill

---

## 6. Vendor Management Policy

### 6.1 Approved Vendors

| Vendor | Purpose | Data Access | Compliance |
|--------|---------|-------------|------------|
| Exoscale | Swiss cloud hosting | Infrastructure | Swiss company |
| Stripe | Payment processing | Payment data only | PCI-DSS, SOC 2 |
| GitHub | Source control | Code only | SOC 2 |
| Vercel | Frontend CDN | No customer data | SOC 2 |

### 6.2 Vendor Requirements

New vendors must:
- [ ] Sign DPA (Data Processing Agreement)
- [ ] Provide SOC 2 report or equivalent
- [ ] Have appropriate security controls
- [ ] Support GDPR compliance

### 6.3 Vendor Review

- **Annually**: Review vendor security posture
- **On breach**: Immediate assessment of impact

---

## 7. Data Classification Policy

### 7.1 Classification Levels

| Level | Description | Examples |
|-------|-------------|----------|
| **Public** | Can be freely shared | Marketing materials, docs |
| **Internal** | Internal use only | Procedures, architecture |
| **Confidential** | Business sensitive | Financial data, contracts |
| **Restricted** | Customer PII, secrets | Database contents, API keys |

### 7.2 Handling Requirements

| Level | Storage | Transit | Access |
|-------|---------|---------|--------|
| Public | Any | Any | Anyone |
| Internal | Encrypted | TLS | Employees |
| Confidential | Encrypted | TLS | Need-to-know |
| Restricted | AES-256, Swiss only | TLS 1.3 | Explicit approval |

---

## 8. Encryption Policy

### 8.1 Encryption at Rest

| Data Type | Algorithm | Key Management |
|-----------|-----------|----------------|
| PostgreSQL | AES-256 | Exoscale managed |
| Object Storage | AES-256 | Exoscale managed |
| Backups | AES-256 | Application managed |
| Secrets | AES-256-GCM | Vault/env variables |

### 8.2 Encryption in Transit

```
TLS Configuration:
- Minimum version: TLS 1.2 (prefer 1.3)
- Strong cipher suites only
- HSTS enabled
- Certificate auto-renewal via Caddy
```

### 8.3 Key Rotation

| Key Type | Rotation Frequency |
|----------|-------------------|
| TLS certificates | 90 days (auto) |
| JWT secrets | Quarterly |
| API keys | On request |
| Database passwords | Annually |

---

## Compliance Checklist

### SOC 2 Trust Service Criteria

**Security (Required)**
- [x] Network security controls
- [x] Access management
- [x] Encryption
- [x] Security monitoring
- [ ] Penetration testing (planned)
- [ ] Vulnerability scanning (automated)

**Availability**
- [x] Backup procedures
- [x] Monitoring and alerting
- [ ] DR testing documentation

**Confidentiality**
- [x] Data classification
- [x] Encryption policies
- [x] Access controls

**Processing Integrity**
- [x] Change management
- [x] QA procedures
- [x] Audit logging

---

## Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Feb 2026 | A. Lopez | Initial draft |

---

*This document is confidential and intended for internal use and SOC 2 auditors.*
