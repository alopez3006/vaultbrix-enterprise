# Vaultbrix Organization Structure

> **Document Purpose:** Define organizational structure, roles, and responsibilities for SOC 2 compliance (CC1.2, CC1.3)
>
> **Last Updated:** 2026-02-14
>
> **Classification:** Internal

---

## Company Overview

| Attribute | Value |
|-----------|-------|
| **Legal Name** | Vaultbrix SA (planned) |
| **Type** | Startup / Early Stage |
| **Headquarters** | Switzerland |
| **Industry** | Database-as-a-Service (DBaaS) |
| **Employees** | 1-5 |

---

## Organization Chart

```
┌─────────────────────────────────────────────────────────────────┐
│                         VAULTBRIX                               │
│                    Organization Structure                       │
└─────────────────────────────────────────────────────────────────┘

                    ┌─────────────────────┐
                    │      Founder        │
                    │    (CEO / CTO)      │
                    │                     │
                    │  - Strategy         │
                    │  - Architecture     │
                    │  - Security Lead    │
                    └──────────┬──────────┘
                               │
           ┌───────────────────┼───────────────────┐
           │                   │                   │
           ▼                   ▼                   ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   Engineering   │  │   Operations    │  │    Business     │
│                 │  │                 │  │                 │
│ - Development   │  │ - DevOps        │  │ - Sales         │
│ - Frontend      │  │ - Infrastructure│  │ - Marketing     │
│ - Backend       │  │ - Monitoring    │  │ - Support       │
│ - AI/ML         │  │ - Security Ops  │  │ - Legal         │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

---

## Roles and Responsibilities

### Executive Level

| Role | Responsibilities | Security Duties |
|------|------------------|-----------------|
| **Founder/CEO** | Company strategy, vision, major decisions | Security policy approval, risk acceptance |
| **CTO** (same person) | Technical architecture, technology decisions | Security architecture, control design |

### Functional Roles

| Role | Primary Responsibilities | SOC 2 Controls |
|------|-------------------------|----------------|
| **Security Lead** | Security policy, incident response, access control | CC1-CC9 |
| **DevOps Lead** | Infrastructure, CI/CD, monitoring, backups | CC7, A1 |
| **Engineering Lead** | Code quality, development practices, testing | CC5, CC8 |
| **Compliance Lead** | SOC 2 coordination, policy management, audits | All |
| **Privacy Lead** | Data protection, GDPR/LPD compliance | P1-P8 |

### Current Team Allocation

> **Note:** In early-stage startup, individuals may hold multiple roles.

| Person | Roles Held | Contact |
|--------|------------|---------|
| Founder | CEO, CTO, Security Lead, Compliance Lead | founder@starbox-group.com |
| AI Assistant | Engineering support, Documentation | - |

---

## Segregation of Duties

### Critical Operations Requiring Approval

| Operation | Requires Approval From | Documented In |
|-----------|----------------------|---------------|
| Production deployment | Engineering Lead | Git PR approval |
| Secret rotation | Security Lead | `scripts/rotate-secrets.sh` |
| Database schema changes | CTO | Migration review |
| Vendor onboarding | Security Lead + CEO | Vendor assessment |
| Access provisioning | Security Lead | Access review logs |
| Incident escalation | Security Lead | INCIDENT_RESPONSE.md |
| Policy changes | CEO | Policy document history |

### Compensating Controls for Small Team

Given the small team size, these compensating controls ensure adequate oversight:

| Risk | Compensating Control |
|------|---------------------|
| Single person access | Audit logging on all actions |
| No separate reviewer | Automated CI/CD checks, linting |
| Limited oversight | External auditor engagement |
| Key person dependency | Documentation, runbooks |

---

## Communication Channels

### Internal Communication

| Channel | Purpose | Participants |
|---------|---------|--------------|
| GitHub Issues | Bug tracking, feature requests | All |
| GitHub PRs | Code review, changes | Engineering |
| Email | Formal communication | All |
| Slack/Discord | Real-time coordination | Team |

### External Communication

| Channel | Purpose | Owner |
|---------|---------|-------|
| security@starbox-group.com | Security disclosures | Security Lead |
| privacy@starbox-group.com | Privacy inquiries | Privacy Lead |
| support@starbox-group.com | Customer support | Business |
| status.vaultbrix.com | Service status | DevOps |

---

## Reporting Structure

### Security Reporting

```
Security Incident
       │
       ▼
┌─────────────────┐
│  Security Lead  │ ◄── First responder
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    CEO/CTO      │ ◄── Escalation for critical
└────────┬────────┘
         │
         ▼ (if required)
┌─────────────────┐
│ External Parties│ ◄── Regulators, customers, legal
└─────────────────┘
```

### Compliance Reporting

| Report | Frequency | Audience | Owner |
|--------|-----------|----------|-------|
| Security metrics | Weekly | Internal | Security Lead |
| Compliance status | Monthly | Management | Compliance Lead |
| Vendor reviews | Quarterly | Management | Security Lead |
| SOC 2 readiness | Quarterly | Management | Compliance Lead |
| Audit results | Annually | Board/Investors | CEO |

---

## Governance Meetings

| Meeting | Frequency | Participants | Purpose |
|---------|-----------|--------------|---------|
| Security review | Weekly | Security Lead | Review incidents, metrics |
| Compliance check | Monthly | Compliance Lead, CEO | SOC 2 progress, blockers |
| Risk assessment | Quarterly | All leads | Update risk register |
| Vendor review | Quarterly | Security Lead | Assess vendor security |
| Access review | Quarterly | Security Lead | Review user access |

---

## Document Approval Authority

| Document Type | Approver | Evidence |
|---------------|----------|----------|
| Security policies | CEO | Document signature/commit |
| Technical procedures | CTO | PR approval |
| Privacy policies | CEO + Legal | Document signature |
| Vendor contracts | CEO | Contract signature |
| Employee policies | CEO | Document signature |

---

## Succession Planning

### Key Person Dependencies

| Role | Backup | Knowledge Transfer |
|------|--------|-------------------|
| CEO/CTO | N/A (critical risk) | Documentation in CLAUDE.md |
| Security Lead | Documented procedures | SECURITY_AUDIT.md, runbooks |
| DevOps | Documented procedures | Infrastructure docs |

### Mitigation Measures

1. **Comprehensive documentation** - All procedures documented
2. **Automated processes** - Reduce manual dependencies
3. **External advisors** - Legal, security consultants on retainer
4. **Cloud-based infrastructure** - No single-point hardware failures

---

## Future Scaling Plan

### Phase 1: 1-5 employees (Current)

- Founder wears multiple hats
- AI-assisted development
- Outsourced: Legal, accounting, security audit

### Phase 2: 5-15 employees

- Dedicated Engineering lead
- Dedicated DevOps engineer
- Part-time compliance/security

### Phase 3: 15-50 employees

- Full security team
- Dedicated compliance officer
- Formal HR function
- Separate CEO/CTO roles

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-14 | Claude | Initial organization structure document |

---

## Related Documents

- [CODE_OF_CONDUCT.md](../policies/CODE_OF_CONDUCT.md) - Employee code of conduct
- [SECURITY_TRAINING.md](../training/SECURITY_TRAINING.md) - Security awareness training
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) - Incident handling procedures
- [CHANGE_MANAGEMENT.md](../policies/CHANGE_MANAGEMENT.md) - Change approval process
