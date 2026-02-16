# Vendor Assessment Policy & Template

> **Document ID:** VBX-POL-VND-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-08-13
> **Owner:** Compliance Team
> **SOC 2 Control:** CC9.1 (Vendor Management)

## 1. Purpose

This policy establishes the framework for assessing and managing third-party vendors to ensure they meet Vaultbrix's security, compliance, and operational requirements. All vendors processing customer data must be evaluated before engagement and reviewed annually.

## 2. Scope

This policy applies to all third-party vendors that:
- Process, store, or transmit customer data
- Have access to Vaultbrix production systems
- Provide critical infrastructure services
- Handle financial transactions

## 3. Vendor Risk Categories

| Category | Risk Level | Examples | Review Frequency |
|----------|------------|----------|------------------|
| **Critical** | High | Infrastructure, payments, auth | Annually |
| **Important** | Medium | Email, monitoring, analytics | Annually |
| **Standard** | Low | Development tools, CDN | Every 2 years |

## 4. Assessment Requirements

### 4.1 Minimum Requirements (All Vendors)

- [ ] Privacy policy reviewed
- [ ] Terms of service reviewed
- [ ] GDPR compliance confirmed
- [ ] Data location documented
- [ ] Contact information recorded

### 4.2 Critical Vendor Requirements

- [ ] SOC 2 Type II or equivalent certification
- [ ] Data Processing Agreement (DPA) signed
- [ ] Security questionnaire completed
- [ ] Incident notification SLA defined
- [ ] Business continuity plan reviewed
- [ ] Sub-processors disclosed

### 4.3 Important Vendor Requirements

- [ ] SOC 2 or ISO 27001 certification preferred
- [ ] DPA signed if processing PII
- [ ] Security practices documented

## 5. Vendor Register

### 5.1 Critical Vendors

| Vendor | Service | Data Access | Certification | DPA | Last Review |
|--------|---------|-------------|---------------|-----|-------------|
| **Infomaniak** | VPS Hosting | Full | ISO 27001, Swiss | Yes | 2026-02-13 |
| **Stripe** | Payments | PCI data | SOC 2, PCI-DSS | Yes | 2026-02-13 |
| **GitHub** | Source control | Code | SOC 2 | Yes (DPA) | 2026-02-13 |

### 5.2 Important Vendors

| Vendor | Service | Data Access | Certification | DPA | Last Review |
|--------|---------|-------------|---------------|-----|-------------|
| **Resend** | Email | Email addresses | SOC 2 | Yes | 2026-02-13 |
| **Sentry** | Error tracking | Stack traces | SOC 2 | Yes | 2026-02-13 |
| **Exoscale** | S3 Storage | Backups | ISO 27001 | Yes | 2026-02-13 |

### 5.3 Standard Vendors

| Vendor | Service | Data Access | Last Review |
|--------|---------|-------------|-------------|
| **Vercel** | Analytics (optional) | None | N/A |
| **npm** | Package registry | None | N/A |

---

## 6. Vendor Assessment Template

### Vendor Information

| Field | Value |
|-------|-------|
| **Vendor Name** | |
| **Website** | |
| **Service Provided** | |
| **Contract Start Date** | |
| **Contract End Date** | |
| **Primary Contact** | |
| **Security Contact** | |
| **Review Date** | |
| **Reviewer** | |

### Data Assessment

| Question | Response |
|----------|----------|
| What customer data does the vendor access? | |
| Where is data stored (region/country)? | |
| Is data encrypted in transit? | Yes / No |
| Is data encrypted at rest? | Yes / No |
| How long is data retained? | |
| Can data be exported/deleted on request? | Yes / No |

### Security Assessment

| Question | Response | Evidence |
|----------|----------|----------|
| SOC 2 Type II certified? | Yes / No | |
| ISO 27001 certified? | Yes / No | |
| PCI-DSS compliant? (if payments) | Yes / No | |
| GDPR compliant? | Yes / No | |
| LPD compliant? (Swiss) | Yes / No | |
| Penetration testing performed? | Yes / No | Date: |
| Bug bounty program? | Yes / No | |
| Employee background checks? | Yes / No | |
| MFA enforced internally? | Yes / No | |
| Security incident in last 2 years? | Yes / No | Details: |

### Access Control

| Question | Response |
|----------|----------|
| How is access authenticated? | (API key / OAuth / etc.) |
| Can access be restricted by IP? | Yes / No |
| Is access logged? | Yes / No |
| How are credentials rotated? | |

### Business Continuity

| Question | Response |
|----------|----------|
| SLA uptime guarantee | |
| Incident notification SLA | |
| Disaster recovery plan exists? | Yes / No |
| Data backup frequency | |
| Recovery time objective (RTO) | |

### Contract & Legal

| Document | Status | Date |
|----------|--------|------|
| Master Service Agreement | Signed / Pending / N/A | |
| Data Processing Agreement | Signed / Pending / N/A | |
| NDA | Signed / Pending / N/A | |
| SLA | Signed / Pending / N/A | |

### Sub-processors

| Sub-processor | Service | Location |
|---------------|---------|----------|
| | | |
| | | |

### Risk Assessment

| Risk Category | Rating (1-5) | Notes |
|---------------|--------------|-------|
| Data Security | | |
| Availability | | |
| Compliance | | |
| Financial Stability | | |
| **Overall Risk** | | |

### Recommendations

- [ ] Approved for use
- [ ] Approved with conditions: _______________
- [ ] Requires additional review
- [ ] Not approved

**Conditions/Notes:**


**Next Review Date:**

**Reviewer Signature:**

---

## 7. Completed Assessments

### 7.1 Infomaniak (Critical - VPS Hosting)

| Field | Value |
|-------|-------|
| **Vendor Name** | Infomaniak Network SA |
| **Website** | https://www.infomaniak.com |
| **Service Provided** | VPS Hosting (Cloud Server) |
| **Data Location** | Switzerland (Geneva) |
| **Contract Start** | 2025-01-01 |
| **Review Date** | 2026-02-13 |

**Security Assessment:**
- ISO 27001 certified: **Yes**
- Data encrypted at rest: **Yes**
- Data encrypted in transit: **Yes** (TLS 1.3)
- GDPR compliant: **Yes**
- LPD compliant: **Yes** (Swiss company)
- Penetration testing: **Yes** (annual)

**Risk Rating:** 1/5 (Low Risk)

**Decision:** ✅ Approved

---

### 7.2 Stripe (Critical - Payments)

| Field | Value |
|-------|-------|
| **Vendor Name** | Stripe, Inc. |
| **Website** | https://stripe.com |
| **Service Provided** | Payment processing |
| **Data Location** | US + EU (configurable) |
| **Review Date** | 2026-02-13 |

**Security Assessment:**
- SOC 2 Type II: **Yes**
- PCI-DSS Level 1: **Yes**
- ISO 27001: **Yes**
- GDPR compliant: **Yes**
- DPA signed: **Yes**

**Risk Rating:** 1/5 (Low Risk)

**Decision:** ✅ Approved

---

### 7.3 Resend (Important - Email)

| Field | Value |
|-------|-------|
| **Vendor Name** | Resend, Inc. |
| **Website** | https://resend.com |
| **Service Provided** | Transactional email |
| **Data Location** | US (AWS) |
| **Review Date** | 2026-02-13 |

**Security Assessment:**
- SOC 2 Type II: **Yes**
- GDPR compliant: **Yes**
- DPA signed: **Yes** (standard DPA)
- Data retention: Configurable

**Data Processed:**
- Email addresses
- Email content (transactional)

**Risk Rating:** 2/5 (Low-Medium Risk)

**Decision:** ✅ Approved

---

### 7.4 GitHub (Critical - Source Control)

| Field | Value |
|-------|-------|
| **Vendor Name** | GitHub, Inc. (Microsoft) |
| **Website** | https://github.com |
| **Service Provided** | Source control, CI/CD |
| **Data Location** | US |
| **Review Date** | 2026-02-13 |

**Security Assessment:**
- SOC 2 Type II: **Yes**
- ISO 27001: **Yes**
- GDPR compliant: **Yes**
- DPA: **Yes** (GitHub Customer Agreement)
- Bug bounty: **Yes**

**Data Processed:**
- Source code
- CI/CD secrets (encrypted)

**Risk Rating:** 1/5 (Low Risk)

**Decision:** ✅ Approved

---

### 7.5 Sentry (Important - Error Tracking)

| Field | Value |
|-------|-------|
| **Vendor Name** | Functional Software, Inc. |
| **Website** | https://sentry.io |
| **Service Provided** | Error monitoring |
| **Data Location** | US |
| **Review Date** | 2026-02-13 |

**Security Assessment:**
- SOC 2 Type II: **Yes**
- GDPR compliant: **Yes**
- DPA signed: **Yes**

**Data Processed:**
- Stack traces
- Error context (sanitized)

**Configuration:**
- PII scrubbing: **Enabled**
- IP address collection: **Disabled**

**Risk Rating:** 2/5 (Low-Medium Risk)

**Decision:** ✅ Approved with conditions
- Keep PII scrubbing enabled
- Review data retention quarterly

---

### 7.6 Exoscale (Important - S3 Storage)

| Field | Value |
|-------|-------|
| **Vendor Name** | Exoscale (A1 Digital) |
| **Website** | https://www.exoscale.com |
| **Service Provided** | Object storage (SOS) |
| **Data Location** | Switzerland, Germany |
| **Review Date** | 2026-02-13 |

**Security Assessment:**
- ISO 27001: **Yes**
- Data encrypted at rest: **Yes** (AES-256)
- Data encrypted in transit: **Yes** (TLS)
- GDPR compliant: **Yes**
- LPD compliant: **Yes**

**Data Processed:**
- Backup files
- User uploads

**Risk Rating:** 1/5 (Low Risk)

**Decision:** ✅ Approved

---

## 8. Annual Review Schedule

| Vendor | Category | Next Review |
|--------|----------|-------------|
| Infomaniak | Critical | 2027-02-13 |
| Stripe | Critical | 2027-02-13 |
| GitHub | Critical | 2027-02-13 |
| Resend | Important | 2027-02-13 |
| Sentry | Important | 2027-02-13 |
| Exoscale | Important | 2027-02-13 |

## 9. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Compliance | Initial document with vendor assessments |

## 10. Related Documents

- [DATA_PROCESSING_AGREEMENT.md](./DATA_PROCESSING_AGREEMENT.md)
- [PRIVACY_POLICY.md](./PRIVACY_POLICY.md)
- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md)
