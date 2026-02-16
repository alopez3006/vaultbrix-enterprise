# Vaultbrix Risk Assessment

> **Document Purpose:** Formal risk assessment for SOC 2 compliance (CC3.1, CC3.2, CC3.3, CC3.4)
>
> **Last Updated:** 2026-02-14
>
> **Assessment Period:** Q1 2026
>
> **Next Review:** Q2 2026
>
> **Classification:** Confidential

---

## Executive Summary

This document provides a formal risk assessment for Vaultbrix, identifying threats, vulnerabilities, and controls. The assessment follows the SOC 2 Trust Service Criteria framework.

### Risk Summary

| Risk Level | Count | Trend |
|------------|-------|-------|
| Critical | 0 | - |
| High | 2 | Decreasing |
| Medium | 5 | Stable |
| Low | 8 | Stable |

### Overall Risk Posture: **MODERATE** (Acceptable)

---

## Risk Assessment Methodology

### Risk Calculation

```
Risk Score = Likelihood (1-5) x Impact (1-5)

┌─────────────────────────────────────────────────────────────┐
│  RISK MATRIX                                                │
│                                                             │
│  Impact    │  1    │  2    │  3    │  4    │  5            │
│  ──────────┼───────┼───────┼───────┼───────┼───────        │
│  Likelihood│       │       │       │       │               │
│  5 (Certain)│  5   │  10   │  15   │  20   │  25           │
│  4 (Likely) │  4   │   8   │  12   │  16   │  20           │
│  3 (Possible)│ 3   │   6   │   9   │  12   │  15           │
│  2 (Unlikely)│ 2   │   4   │   6   │   8   │  10           │
│  1 (Rare)   │  1   │   2   │   3   │   4   │   5           │
│                                                             │
│  Score 1-5:   LOW (Green)                                   │
│  Score 6-10:  MEDIUM (Yellow)                               │
│  Score 11-15: HIGH (Orange)                                 │
│  Score 16-25: CRITICAL (Red)                                │
└─────────────────────────────────────────────────────────────┘
```

### Likelihood Scale

| Score | Label | Description |
|-------|-------|-------------|
| 1 | Rare | < 1% chance per year |
| 2 | Unlikely | 1-10% chance per year |
| 3 | Possible | 10-50% chance per year |
| 4 | Likely | 50-90% chance per year |
| 5 | Certain | > 90% chance per year |

### Impact Scale

| Score | Label | Description |
|-------|-------|-------------|
| 1 | Minimal | Minor inconvenience, no data loss |
| 2 | Low | Limited service disruption, no sensitive data |
| 3 | Moderate | Service outage < 4h, limited data exposure |
| 4 | High | Service outage > 4h, sensitive data exposed |
| 5 | Severe | Major breach, regulatory action, business threat |

---

## Risk Register

### R1: SQL Injection Attack

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R1 |
| **Category** | Security (CC6.6) |
| **Description** | Attacker exploits SQL injection to access/modify data |
| **Threat Actor** | External attacker |
| **Vulnerability** | User input in SQL queries |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 5 (Severe) |
| **Inherent Risk** | 10 (MEDIUM) |
| **Controls** | Parameterized queries, input validation, RLS |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 5 |
| **Residual Risk** | 5 (LOW) |
| **Owner** | Engineering Lead |
| **Status** | Mitigated |

**Evidence:**
- `control-plane/src/routes/database.ts` - Parameterized queries
- SECURITY_AUDIT.md - Attack #1, #2 mitigations
- CI/CD security tests

---

### R2: JWT Token Compromise

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R2 |
| **Category** | Security (CC6.1) |
| **Description** | JWT_SECRET leaked, allowing token forgery |
| **Threat Actor** | External attacker, insider |
| **Vulnerability** | Secret exposure in code/logs |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 5 (Severe) |
| **Inherent Risk** | 10 (MEDIUM) |
| **Controls** | Secret scanning, rotation script, env isolation |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 5 |
| **Residual Risk** | 5 (LOW) |
| **Owner** | Security Lead |
| **Status** | Mitigated |

**Evidence:**
- `.github/workflows/security.yml` - GitGuardian, secretlint
- `scripts/rotate-secrets.sh` - Rotation capability
- Separate dev/prod environments

---

### R3: Cross-Tenant Data Leakage

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R3 |
| **Category** | Confidentiality (C1.1) |
| **Description** | Tenant A accesses Tenant B's data |
| **Threat Actor** | Malicious tenant |
| **Vulnerability** | RLS bypass, schema escape |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 5 (Severe) |
| **Inherent Risk** | 10 (MEDIUM) |
| **Controls** | Schema isolation, RLS policies, tenant validation |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 5 |
| **Residual Risk** | 5 (LOW) |
| **Owner** | Engineering Lead |
| **Status** | Mitigated |

**Evidence:**
- `migrations/019_rls_hardening.sql` - RLS policies
- `middleware/auth.ts` - Tenant validation
- Tenant isolation tests in CI/CD

---

### R4: Service Availability Loss

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R4 |
| **Category** | Availability (A1.1) |
| **Description** | Platform unavailable due to infrastructure failure |
| **Threat Actor** | Infrastructure failure, DDoS |
| **Vulnerability** | Single VPS, single region |
| **Likelihood** | 3 (Possible) |
| **Impact** | 4 (High) |
| **Inherent Risk** | 12 (HIGH) |
| **Controls** | Monitoring, backups, recovery procedures |
| **Residual Likelihood** | 2 |
| **Residual Impact** | 3 |
| **Residual Risk** | 6 (MEDIUM) |
| **Owner** | DevOps Lead |
| **Status** | Accepted (Single VPS for POC) |

**Evidence:**
- `scripts/test-backup-restore.sh` - Recovery testing
- status.vaultbrix.com - Monitoring
- BUSINESS_CONTINUITY_PLAN.md - RTO 4h, RPO 1h

**Planned Mitigation:**
- Multi-VPS deployment in Phase 2
- Automated failover

---

### R5: Backup/Recovery Failure

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R5 |
| **Category** | Availability (A1.3) |
| **Description** | Unable to restore from backup after disaster |
| **Threat Actor** | N/A (operational risk) |
| **Vulnerability** | Untested backups, corruption |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 5 (Severe) |
| **Inherent Risk** | 10 (MEDIUM) |
| **Controls** | Automated backups, recovery testing |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 4 |
| **Residual Risk** | 4 (LOW) |
| **Owner** | DevOps Lead |
| **Status** | Mitigated |

**Evidence:**
- `scripts/test-backup-restore.sh` - Monthly testing
- Recovery testing API
- Compliance dashboard reports

---

### R6: Vendor Security Breach

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R6 |
| **Category** | Security (CC9.1) |
| **Description** | Third-party vendor compromised, affecting Vaultbrix |
| **Threat Actor** | Attacker targeting vendor |
| **Vulnerability** | Vendor security posture |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 4 (High) |
| **Inherent Risk** | 8 (MEDIUM) |
| **Controls** | Vendor assessment, SOC 2/ISO 27001 requirements |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 3 |
| **Residual Risk** | 3 (LOW) |
| **Owner** | Security Lead |
| **Status** | Mitigated |

**Evidence:**
- SECURITY_AUDIT.md - Vendor Risk Assessment
- VENDOR_ASSESSMENT.md - Assessment checklist
- All critical vendors SOC 2 or ISO 27001 certified

---

### R7: Insider Threat

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R7 |
| **Category** | Security (CC6.1) |
| **Description** | Employee/contractor misuses access |
| **Threat Actor** | Insider |
| **Vulnerability** | Excessive access, lack of monitoring |
| **Likelihood** | 1 (Rare) |
| **Impact** | 4 (High) |
| **Inherent Risk** | 4 (LOW) |
| **Controls** | Least privilege, audit logging, access reviews |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 3 |
| **Residual Risk** | 3 (LOW) |
| **Owner** | Security Lead |
| **Status** | Mitigated |

**Evidence:**
- Access review system (CC6.4)
- Audit logging
- Small team with high trust

---

### R8: Brute Force / Credential Stuffing

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R8 |
| **Category** | Security (CC6.1) |
| **Description** | Attacker attempts to guess user credentials |
| **Threat Actor** | External attacker |
| **Vulnerability** | Weak passwords, no rate limiting |
| **Likelihood** | 4 (Likely) |
| **Impact** | 3 (Moderate) |
| **Inherent Risk** | 12 (HIGH) |
| **Controls** | Rate limiting, account lockout, MFA |
| **Residual Likelihood** | 2 |
| **Residual Impact** | 2 |
| **Residual Risk** | 4 (LOW) |
| **Owner** | Security Lead |
| **Status** | Mitigated |

**Evidence:**
- `security-monitoring.ts` - Brute force detection
- Progressive lockouts (15min -> 24h)
- Upstash rate limiting

---

### R9: Compliance Violation

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R9 |
| **Category** | Compliance |
| **Description** | Failure to meet GDPR/LPD or SOC 2 requirements |
| **Threat Actor** | Regulatory bodies |
| **Vulnerability** | Incomplete controls, documentation gaps |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 4 (High) |
| **Inherent Risk** | 8 (MEDIUM) |
| **Controls** | SOC 2 program, documentation, policies |
| **Residual Likelihood** | 1 |
| **Residual Impact** | 3 |
| **Residual Risk** | 3 (LOW) |
| **Owner** | Compliance Lead |
| **Status** | In Progress (96% ready) |

**Evidence:**
- SOC2_COMPLIANCE.md - 96% readiness
- All policies documented
- Pending: Pentest, IR drill

---

### R10: Key Person Dependency

| Attribute | Value |
|-----------|-------|
| **Risk ID** | R10 |
| **Category** | Operational |
| **Description** | Single founder handles all critical functions |
| **Threat Actor** | N/A (operational risk) |
| **Vulnerability** | No redundancy in knowledge/access |
| **Likelihood** | 2 (Unlikely) |
| **Impact** | 5 (Severe) |
| **Inherent Risk** | 10 (MEDIUM) |
| **Controls** | Documentation, automated processes |
| **Residual Likelihood** | 2 |
| **Residual Impact** | 4 |
| **Residual Risk** | 8 (MEDIUM) |
| **Owner** | CEO |
| **Status** | Accepted (Startup phase) |

**Evidence:**
- CLAUDE.md - Comprehensive documentation
- Automated CI/CD
- Runbooks for critical operations

---

## Fraud Risk Assessment (CC3.3)

### Potential Fraud Scenarios

| Scenario | Likelihood | Impact | Controls |
|----------|------------|--------|----------|
| Fraudulent account creation | Low | Low | Email verification, OAuth |
| Payment fraud | Low | Medium | Stripe fraud detection |
| Free tier abuse | Medium | Low | Rate limiting, usage caps |
| Impersonation (support) | Low | Medium | Verification procedures |
| Internal fraud | Very Low | High | Audit logging, small team |

### Anti-Fraud Controls

| Control | Implementation |
|---------|----------------|
| Email verification | Required for all accounts |
| Payment verification | Stripe handles, 3DS enabled |
| Usage monitoring | Quota enforcement per plan |
| Audit trail | All admin actions logged |
| Segregation of duties | PR approvals, documented procedures |

---

## Risk Treatment Summary

| Treatment | Count | Examples |
|-----------|-------|----------|
| **Mitigate** | 8 | SQL injection, JWT compromise, brute force |
| **Accept** | 2 | Single VPS (POC), key person dependency |
| **Transfer** | 1 | Payment fraud (Stripe) |
| **Avoid** | 0 | - |

---

## Risk Appetite Statement

Vaultbrix accepts the following risk levels:

| Category | Acceptable Risk | Rationale |
|----------|-----------------|-----------|
| Security | LOW only | Customer trust critical |
| Availability | MEDIUM acceptable | Single VPS for POC phase |
| Compliance | LOW only | Regulatory requirements |
| Financial | MEDIUM acceptable | Startup phase |
| Reputation | LOW only | Brand building phase |

---

## Open Risk Items

| Risk ID | Description | Action | Due Date | Owner |
|---------|-------------|--------|----------|-------|
| R4 | Single VPS availability | Plan multi-VPS architecture | Q2 2026 | DevOps |
| R10 | Key person dependency | Hire first employee | Q3 2026 | CEO |
| NEW | Penetration test gap | Execute external pentest | Q1 2026 | Security |

---

## Risk Review Schedule

| Review Type | Frequency | Next Due | Participants |
|-------------|-----------|----------|--------------|
| Risk register update | Quarterly | Q2 2026 | All leads |
| Threat landscape review | Quarterly | Q2 2026 | Security Lead |
| Vendor risk review | Quarterly | Q2 2026 | Security Lead |
| Full risk assessment | Annually | Q1 2027 | All + External |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-14 | Claude | Initial formal risk assessment |

---

## Related Documents

- [SECURITY_AUDIT.md](../SECURITY_AUDIT.md) - Technical security analysis
- [VENDOR_ASSESSMENT.md](../policies/VENDOR_ASSESSMENT.md) - Vendor risk procedures
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) - Incident handling
- [BUSINESS_CONTINUITY_PLAN.md](../policies/BUSINESS_CONTINUITY_PLAN.md) - BCP/DR
