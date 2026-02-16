# Organizational Structure & Compensating Controls

**Document ID:** POL-SEC-000
**Version:** 1.0
**Effective Date:** February 15, 2026
**Last Review:** February 15, 2026
**Next Review:** February 15, 2027
**Owner:** Founder / CEO
**Classification:** Internal
**SOC 2 Criteria:** CC1.1, CC1.2, CC1.3

---

## 1. Purpose

This document describes Vaultbrix's organizational structure as a solo-founder operation with AI assistance and automated systems. It establishes compensating controls to address the separation of duties requirements traditionally met by multiple personnel.

**Important:** This document must be read in conjunction with all security policies. References to traditional team structures in other policies should be interpreted according to the mappings defined herein.

---

## 2. Organizational Model

### 2.1 Structure Overview

Vaultbrix operates as a **solo-founder technology company** leveraging:

1. **Human Oversight:** Single founder responsible for all business functions
2. **AI Assistants:** Claude Code and other AI tools for development, security review, and documentation
3. **Automated Systems:** CI/CD pipelines, monitoring, and security scanning
4. **Managed Services:** Third-party vendors for specialized functions

```
┌─────────────────────────────────────────────────────────────────┐
│                    VAULTBRIX ORGANIZATION                       │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                 FOUNDER / CEO                            │   │
│  │  - Strategic decisions                                   │   │
│  │  - Final approval authority                              │   │
│  │  - All business functions                                │   │
│  └─────────────────────────────────────────────────────────┘   │
│                            │                                    │
│          ┌─────────────────┼─────────────────┐                 │
│          ▼                 ▼                 ▼                 │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐        │
│  │ AI ASSISTANTS │ │   AUTOMATED   │ │   MANAGED     │        │
│  │               │ │   SYSTEMS     │ │   SERVICES    │        │
│  │ • Claude Code │ │ • GitHub CI   │ │ • Infomaniak  │        │
│  │ • Code review │ │ • Tests       │ │ • Stripe      │        │
│  │ • Security    │ │ • Monitoring  │ │ • Resend      │        │
│  │   analysis    │ │ • Backups     │ │ • Snipara     │        │
│  └───────────────┘ └───────────────┘ └───────────────┘        │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Founder Responsibilities

The Founder assumes all traditional organizational roles:

| Traditional Role | Founder Function | Compensating Control |
|------------------|------------------|---------------------|
| CEO | Strategic direction, final decisions | Documented decision process |
| CTO | Technical architecture, security | AI-assisted review |
| Security Team | Security policies, monitoring | Automated scanning + AI review |
| Development Team | Code development | AI pair programming |
| DevOps | Infrastructure, deployments | Infrastructure as Code |
| Support | Customer communication | Documented procedures |
| Finance | Billing, accounting | Automated systems (Stripe) |
| Legal/Compliance | Contracts, compliance | External counsel as needed |

---

## 3. Role Mapping for Policies

When reading Vaultbrix security policies, interpret roles as follows:

### 3.1 Executive Roles

| Policy Reference | Actual Implementation |
|------------------|----------------------|
| "CEO" | Founder |
| "CTO" | Founder (Technical function) |
| "Executive Management" | Founder |
| "Board of Directors" | Founder (documented self-governance) |

### 3.2 Security Roles

| Policy Reference | Actual Implementation |
|------------------|----------------------|
| "Security Team" | Founder + AI security analysis + automated scanning |
| "Security Officer" | Founder (Security function) |
| "Incident Commander" | Founder |

### 3.3 Operational Roles

| Policy Reference | Actual Implementation |
|------------------|----------------------|
| "Development Team" | Founder + AI code assistants (Claude Code) |
| "Engineering Manager" | Founder |
| "DevOps/IT" | Founder + automated systems |
| "On-call Engineer" | Founder (with automated alerting) |
| "Support Team" | Founder + automated responses |

### 3.4 Administrative Roles

| Policy Reference | Actual Implementation |
|------------------|----------------------|
| "HR Department" | N/A (solo operation) |
| "Legal Department" | External counsel (on-demand) |
| "Procurement" | Founder |
| "Finance" | Founder + Stripe automation |

---

## 4. Compensating Controls for Separation of Duties

### 4.1 Challenge: Single Point of Control

In traditional organizations, separation of duties prevents any single individual from having complete control over critical processes. As a solo-founder operation, Vaultbrix implements compensating controls to achieve equivalent security assurance.

### 4.2 Compensating Control Matrix

| Process | Traditional Control | Compensating Control | Evidence |
|---------|--------------------|--------------------- |----------|
| Code changes | Peer review | AI code review (Claude Code) + automated tests | PR comments, test results |
| Production access | Multi-person approval | Automated deployment pipeline + audit logs | CI/CD logs, audit trail |
| Financial transactions | Dual authorization | Stripe automation + bank alerts | Transaction logs |
| Security decisions | Security team review | AI security analysis + vendor audits | Analysis reports |
| Access provisioning | Manager approval | Single account (founder) + service accounts | Access logs |
| Database changes | DBA approval | Migration scripts + AI review + automated tests | Migration logs |
| Vendor contracts | Legal review | External counsel for critical contracts | Signed agreements |

### 4.3 AI-Assisted Controls

#### 4.3.1 Claude Code (Primary AI Assistant)

**Functions:**
- Code review and security analysis
- Documentation generation
- Architecture decisions (advisory)
- Security vulnerability identification
- Compliance checking

**Limitations:**
- Advisory role only (founder makes final decisions)
- Cannot execute privileged actions autonomously
- All AI suggestions documented in git history

**Audit Trail:**
- All AI interactions logged in Claude Code transcripts
- Git commits include AI co-authorship where applicable
- Decision documentation stored in Snipara memory

#### 4.3.2 AI Independence Requirement

For compensating controls to be effective:

1. **AI must be queried for all significant changes**
   - Code affecting security, authentication, data handling
   - Infrastructure changes
   - Policy modifications

2. **AI disagreement documented**
   - If founder overrides AI recommendation, reason must be documented
   - Override decisions reviewed quarterly

3. **AI transcripts retained**
   - All Claude Code sessions preserved for audit
   - Minimum retention: 1 year

### 4.4 Automated System Controls

| System | Function | Independence Assurance |
|--------|----------|----------------------|
| GitHub Actions CI | Build, test, security scan | Cannot be bypassed for production |
| Dependabot | Dependency vulnerability alerts | Automated, no manual intervention |
| GitGuardian | Secret scanning | Blocks commits with secrets |
| Automated backups | Data protection | Scheduled, no manual intervention |
| Monitoring/Alerting | System health | Automated escalation |

### 4.5 Third-Party Validation

| Area | Third-Party Control | Frequency |
|------|---------------------|-----------|
| Security posture | External penetration test | Annual |
| Compliance | SOC 2 auditor review | Annual |
| Code quality | Automated analysis (CodeClimate/SonarQube) | Per commit |
| Infrastructure security | Cloud provider compliance (Infomaniak ISO 27001) | Continuous |

---

## 5. Approval Authority Matrix

### 5.1 Single-Person Approval with Compensating Controls

| Decision Type | Approval | Required Compensating Control |
|---------------|----------|------------------------------|
| Code deployment | Founder | CI passes + AI review + automated tests |
| Infrastructure change | Founder | IaC + documented rollback plan |
| Security policy change | Founder | AI review + documented justification |
| Vendor engagement (critical) | Founder | External legal review |
| Financial commitment > €1000 | Founder | Documented business case |
| Customer data access | Founder | Audit log + documented reason |
| Emergency change | Founder | Post-incident documentation within 24h |

### 5.2 Approval Documentation

All approvals documented via:
- Git commits (code changes)
- Signed documents (contracts)
- Issue/ticket tracking (decisions)
- Snipara memory (architectural decisions)

---

## 6. Conflict of Interest Management

### 6.1 Self-Dealing Prevention

| Risk | Mitigation |
|------|------------|
| Financial decisions | Transparent pricing, no self-preferential treatment |
| Vendor selection | Documented selection criteria, market comparison |
| Customer disputes | Fair resolution policy, escalation to external mediator if needed |

### 6.2 External Oversight

- **Annual SOC 2 audit:** External validation of controls
- **Financial audit:** Annual review by accountant (if applicable by jurisdiction)
- **Customer feedback:** Published resolution process

---

## 7. Business Continuity for Solo Operation

### 7.1 Key Person Risk

| Scenario | Mitigation |
|----------|------------|
| Founder incapacitation (short-term) | Automated systems continue operation |
| Founder incapacitation (long-term) | Documented procedures for successor/acquirer |
| Knowledge concentration | Comprehensive documentation + AI memory |

### 7.2 Documentation Requirements

All critical knowledge must be:
- Documented in accessible format (docs/, runbooks)
- Stored in Snipara for AI retrieval
- Accessible to potential successor
- Regularly updated (quarterly review)

### 7.3 Succession Planning

**Document maintained:** `/docs/confidential/SUCCESSION_PLAN.md` (not in repo)

Contents:
- Access credentials location
- Critical vendor contacts
- Emergency procedures
- Legal/financial contacts
- Business continuation instructions

---

## 8. Compliance Considerations

### 8.1 SOC 2 Compliance with Solo Structure

SOC 2 does not require multiple employees. It requires:
- **Defined controls:** ✅ Documented in policies
- **Implemented controls:** ✅ Automated + AI-assisted
- **Evidence of operation:** ✅ Logs, transcripts, audit trails
- **Management oversight:** ✅ Founder with compensating controls

### 8.2 Auditor Expectations

When presenting to SOC 2 auditors:

1. **Explain organizational model** clearly
2. **Demonstrate compensating controls** with evidence
3. **Show AI assistance** as a legitimate control mechanism
4. **Provide automation evidence** (CI/CD logs, monitoring)
5. **Document decision trail** (commits, issues, memory)

### 8.3 Compensating Control Evidence

| Control | Evidence Type | Retention |
|---------|--------------|-----------|
| AI code review | Claude Code transcripts | 1 year |
| Automated testing | CI/CD logs | 90 days |
| Security scanning | Scan reports | 1 year |
| Access logs | Audit logs | 1 year |
| Decision documentation | Git history, issues | Permanent |
| Vendor reviews | Assessment documents | 3 years |

---

## 9. Policy Interpretation Guidelines

### 9.1 Reading Policies with Solo Structure

When a policy states:

- **"Manager approval required"** → Founder documents decision with justification
- **"Security team review"** → Founder conducts review with AI assistance
- **"HR processes"** → N/A or Founder self-documents
- **"Quarterly team meeting"** → Founder quarterly self-review with documentation
- **"Training for all employees"** → Founder maintains competency (courses, certifications)

### 9.2 Multi-Person Requirements

Requirements that assume multiple people:

| Original Requirement | Solo Implementation |
|---------------------|---------------------|
| "Peer code review" | AI code review + automated tests |
| "Dual control for production" | Automated pipeline + audit logs |
| "Segregation of dev/ops" | IaC + CI/CD automation |
| "Access review by manager" | Self-review with checklist + documentation |
| "Incident escalation path" | Automated alerting + external support (vendor) |

---

## 10. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Feb 15, 2026 | Founder + AI | Initial release |

---

*This document is reviewed annually or when organizational structure changes.*
