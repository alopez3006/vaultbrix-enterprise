# Vendor Management Policy

**Document ID:** POL-SEC-004
**Version:** 1.1
**Effective Date:** February 15, 2026
**Last Review:** February 15, 2026
**Next Review:** February 15, 2027
**Owner:** Founder / CEO
**Classification:** Internal
**SOC 2 Criteria:** CC9.2

---

## 1. Purpose

This policy establishes requirements for selecting, assessing, and managing third-party vendors who have access to Vaultbrix systems, data, or provide critical services. It ensures vendors meet our security and compliance requirements.

---

## 2. Scope

This policy applies to:
- All third-party service providers
- Cloud infrastructure providers
- SaaS vendors with data access
- Payment processors
- Subprocessors under GDPR

---

## 3. Organizational Context

> **Important:** Vaultbrix operates as a solo-founder company.
> See [Organizational Structure & Compensating Controls](ORGANIZATIONAL_STRUCTURE.md) for role mappings.

### 3.1 Solo-Founder Vendor Management

| Traditional Role | Solo Implementation |
|------------------|---------------------|
| Procurement team | Founder |
| Legal department | External counsel (for critical contracts) |
| Security team review | Founder + AI-assisted analysis |
| Vendor management | Founder with documented process |

### 3.2 Vendor Management Efficiency

As a solo founder:
- Focus on **critical and high-risk vendors** primarily
- Use **standardized assessment templates**
- Leverage **vendor SOC 2/ISO reports** instead of custom audits
- Document decisions for audit trail

---

## 4. Vendor Categories

### 4.1 Risk Classification

| Category | Description | Examples | Review Frequency |
|----------|-------------|----------|------------------|
| **Critical** | Core infrastructure, customer data access | Cloud hosting, database | Quarterly |
| **High** | Sensitive data or system access | Payment processor, email | Semi-annually |
| **Medium** | Limited data access, support functions | Analytics, monitoring | Annually |
| **Low** | No data access, commodity services | Development tools | As needed |

### 4.2 Current Critical Vendors

| Vendor | Service | Data Access | Last Review |
|--------|---------|-------------|-------------|
| Infomaniak | Cloud hosting (Geneva) | Full infrastructure | Q1 2026 |
| Stripe | Payment processing | Billing data | Q1 2026 |
| Resend | Transactional email | Email addresses | Q1 2026 |
| Snipara | AI context engine | Schema metadata | Q1 2026 |
| GitHub | Source code hosting | Code, configs | Q1 2026 |

---

## 5. Vendor Selection Process

### 5.1 Pre-Selection Requirements

Before engaging a new vendor:

1. **Business Justification**
   - Clear business need documented
   - No suitable alternative evaluated
   - Cost-benefit considered

2. **Security Assessment (Self-Conducted)**
   - Review vendor security documentation
   - Check for SOC 2/ISO 27001 certification
   - Evaluate data handling practices

3. **Legal/Contract Review**
   - DPA for personal data processing
   - Standard terms acceptable for low-risk vendors
   - External counsel for critical vendor contracts

### 5.2 Security Assessment Checklist

| Category | Requirements | Evidence |
|----------|--------------|----------|
| **Certifications** | SOC 2, ISO 27001, or equivalent | Certificate or report |
| **Data Protection** | Encryption at rest and in transit | Documentation |
| **Access Control** | MFA, RBAC, audit logging | Security page/docs |
| **Incident Response** | Documented IR plan | Published policy |
| **Data Location** | EU/Swiss data residency (if required) | DPA or docs |

### 5.3 Simplified Assessment for Low-Risk Vendors

For Low-risk vendors (no data access):
- Verify legitimate business
- Check for basic security (HTTPS, etc.)
- Document selection rationale

---

## 6. Contractual Requirements

### 6.1 Mandatory Clauses (Critical/High Vendors)

| Clause | Description |
|--------|-------------|
| **Data Protection** | GDPR/LPD compliance |
| **Security Requirements** | Minimum security controls |
| **Incident Notification** | 24-48 hour breach notification |
| **Subprocessor Control** | Notification of subprocessor changes |
| **Data Return/Deletion** | Procedures upon termination |
| **Confidentiality** | NDA terms |

### 6.2 Data Processing Agreement (DPA)

Required for vendors processing personal data:
- GDPR Article 28 compliant
- Standard Contractual Clauses (if non-EU)
- Swiss LPD requirements
- Clear data processing instructions

### 6.3 When to Use External Counsel

Engage external legal counsel for:
- Critical vendor contracts (> €10k/year value)
- Non-standard contract terms
- Complex data processing arrangements
- Any concerns about liability

---

## 7. Ongoing Monitoring

### 7.1 Review Schedule

| Vendor Category | Review Type | Frequency | Method |
|-----------------|-------------|-----------|--------|
| Critical | Full assessment | Quarterly | SOC 2 report review |
| High | Security review | Semi-annually | Documentation review |
| Medium | Basic verification | Annually | Status check |
| Low | As needed | As needed | Spot check |

### 7.2 Monitoring Activities

- Review vendor SOC 2/ISO reports when available
- Check vendor status page/security blog
- Note any security incidents reported
- Verify continued compliance with DPA

### 7.3 Vendor Review Checklist

Quarterly review for Critical vendors:
- [ ] SOC 2 report current (if applicable)
- [ ] No security incidents reported
- [ ] Service performing as expected
- [ ] DPA still in effect
- [ ] Pricing/terms unchanged
- [ ] Document review completion

---

## 8. Vendor Access Management

### 8.1 Access Principles

Vendor access is:
- Minimal and purpose-limited
- Time-limited when possible
- Logged and monitored
- Revoked when no longer needed

### 8.2 Access Types

| Access Type | Requirements | Approval |
|-------------|--------------|----------|
| API integration | DPA, standard terms | Documented |
| Support access (read-only) | Support ticket, time-limited | Documented |
| Admin/write access | Exceptional, monitored | Documented with justification |

### 8.3 Vendor Access Register

Maintain register of:
- Vendor name
- Access type granted
- Date granted
- Business justification
- Review date

---

## 9. Incident Management

### 9.1 Vendor Incident Response

Vendors must:
- Notify within 24-48 hours of security incident
- Provide incident details
- Cooperate with investigation
- Implement remediation

### 9.2 Vaultbrix Response to Vendor Incident

Upon vendor incident notification:
1. Assess impact to Vaultbrix/customers
2. Document incident
3. Notify affected customers if required
4. Review vendor relationship
5. Update risk assessment

---

## 10. Vendor Offboarding

### 10.1 Termination Checklist

- [ ] Revoke all access/API keys
- [ ] Request data deletion confirmation
- [ ] Archive contract records
- [ ] Update vendor inventory
- [ ] Remove integrations
- [ ] Document offboarding completion

### 10.2 Data Handling on Termination

- Request data return/deletion certificate
- Verify deletion in writing
- Update subprocessor list (if applicable)

---

## 11. Subprocessor Management

### 11.1 Requirements

Critical vendors must:
- Maintain subprocessor list
- Notify of subprocessor changes
- Ensure subprocessors meet requirements

### 11.2 Vaultbrix Subprocessors

Current subprocessors published at: [vaultbrix.com/subprocessors](https://vaultbrix.com/subprocessors)

Customer notification process:
- 30 days advance notice for new subprocessors
- Objection process documented
- Alternative solutions if objected

---

## 12. Documentation

### 12.1 Vendor Records

Maintain for each vendor:
- Selection justification
- Contract/DPA
- Security assessment
- SOC 2/ISO reports (if applicable)
- Review records
- Access records

### 12.2 Retention

- Active vendor: Duration of relationship
- Terminated vendor: 7 years after termination

---

## 13. Compliance

This policy supports:
- **SOC 2 CC9.2:** Vendor and business partner agreements
- **GDPR Article 28:** Processor requirements
- **Swiss LPD:** Data processor requirements

---

## 14. Roles and Responsibilities (Solo-Founder)

| Function | Responsibility |
|----------|---------------|
| **Vendor selection** | Founder (with documented process) |
| **Security assessment** | Founder + AI analysis of vendor docs |
| **Contract review** | Founder (external counsel for critical) |
| **Ongoing monitoring** | Founder (scheduled reviews) |
| **Approval authority** | Founder (documented decisions) |

---

## 15. Exceptions

Exceptions require:
- Written business justification
- Risk assessment
- Compensating controls identified
- Time limit
- Documented approval

---

## 16. Related Documents

- [Organizational Structure](ORGANIZATIONAL_STRUCTURE.md)
- [Information Security Policy](INFORMATION_SECURITY_POLICY.md)
- Subprocessor List

---

## 17. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Feb 15, 2026 | Founder + AI | Initial release |
| 1.1 | Feb 15, 2026 | Founder + AI | Adapted for solo-founder structure |

---

*This policy is reviewed annually or when significant changes occur.*
