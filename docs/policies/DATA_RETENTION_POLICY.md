# Data Retention Policy

**Starbox Group GmbH**
**Classification:** Internal
**Last Updated:** 2026-02-11
**Review Frequency:** Annually

---

## 1. Purpose

This policy defines how long Vaultbrix retains different categories of data, ensuring compliance with legal requirements while minimizing data exposure risk.

---

## 2. Scope

This policy applies to:
- All data processed by Vaultbrix services
- All data stored on Vaultbrix infrastructure
- All backup and archive data
- Data held by third-party processors

---

## 3. Data Classification

### 3.1 Data Categories

| Category | Description | Examples |
|----------|-------------|----------|
| **Customer Data** | Data stored by customers in databases | Tables, files, records |
| **Account Data** | Customer account information | Email, name, settings |
| **Billing Data** | Payment and subscription records | Invoices, transactions |
| **Usage Data** | Service usage metrics | API calls, storage used |
| **Security Data** | Security-related logs | Audit logs, access logs |
| **Support Data** | Customer support records | Tickets, communications |
| **Marketing Data** | Marketing consent and preferences | Newsletter signups |

### 3.2 Data Sensitivity Levels

| Level | Description | Handling |
|-------|-------------|----------|
| **Public** | Non-sensitive, publicly available | Standard handling |
| **Internal** | Business operational data | Access controlled |
| **Confidential** | Sensitive business data | Encrypted, restricted access |
| **Restricted** | Highly sensitive, PII | Encrypted, audited access |

---

## 4. Retention Periods

### 4.1 Customer Data

| Data Type | Active Retention | Post-Termination | Legal Basis |
|-----------|------------------|------------------|-------------|
| Database content | During subscription | 30 days | Contract |
| File storage | During subscription | 30 days | Contract |
| Backups | Per plan (7-90 days) | Purged after 90 days | Contract |
| Exported data | N/A | Customer responsibility | N/A |

### 4.2 Account Data

| Data Type | Retention Period | Legal Basis |
|-----------|------------------|-------------|
| User profile | Account lifetime + 30 days | Contract |
| Authentication logs | 90 days | Security |
| Password history | Last 5 hashes | Security |
| Session data | 24 hours after logout | Contract |

### 4.3 Billing Data

| Data Type | Retention Period | Legal Basis |
|-----------|------------------|-------------|
| Invoices | 10 years | Swiss tax law (OR 958f) |
| Payment records | 10 years | Swiss tax law |
| Subscription history | 7 years | Tax compliance |
| Payment method (last 4 digits) | Account lifetime | Contract |

### 4.4 Usage Data

| Data Type | Retention Period | Legal Basis |
|-----------|------------------|-------------|
| API request logs | 30 days | Operational |
| Performance metrics | 90 days | Operational |
| Error logs | 90 days | Operational |
| Aggregated statistics | Indefinite (anonymized) | Legitimate interest |

### 4.5 Security Data

| Data Type | Retention Period | Legal Basis |
|-----------|------------------|-------------|
| Audit logs | 1 year | SOC 2 compliance |
| Access logs | 1 year | Security |
| Security incident records | 7 years | Legal/compliance |
| Penetration test results | 3 years | Security |

### 4.6 Support Data

| Data Type | Retention Period | Legal Basis |
|-----------|------------------|-------------|
| Support tickets | 3 years | Operational |
| Chat transcripts | 1 year | Operational |
| Email correspondence | 3 years | Operational |

### 4.7 Marketing Data

| Data Type | Retention Period | Legal Basis |
|-----------|------------------|-------------|
| Newsletter subscriptions | Until unsubscribe + 30 days | Consent |
| Marketing preferences | Account lifetime | Consent |
| Campaign analytics | 2 years (anonymized) | Legitimate interest |

---

## 5. Retention by Plan

### 5.1 Backup Retention

| Plan | Daily Backups | PITR | Total Retention |
|------|---------------|------|-----------------|
| Free | 7 days | No | 7 days |
| Starter | 7 days | 7 days | 14 days |
| Pro | 14 days | 14 days | 28 days |
| Business | 30 days | 30 days | 60 days |
| Enterprise | 90 days | 90 days | 180 days |

### 5.2 Audit Log Retention

| Plan | Retention |
|------|-----------|
| Free | 7 days |
| Starter | 30 days |
| Pro | 90 days |
| Business | 1 year |
| Enterprise | Custom (up to 7 years) |

---

## 6. Data Deletion Procedures

### 6.1 Automatic Deletion

Data automatically deleted:
- Session data: 24 hours after logout
- Temporary files: 24 hours
- Expired backups: Per retention schedule
- Anonymized logs: After aggregation

### 6.2 Manual Deletion Requests

Customers can request deletion of:
- Their account and all data
- Specific database content
- Support ticket history
- Marketing preferences

**Process:**
1. Request via Dashboard > Settings > Delete Account
2. Or email: privacy@starbox-group.com
3. Verification of account ownership
4. 30-day grace period (can cancel)
5. Permanent deletion
6. Confirmation email sent

### 6.3 Deletion Verification

| Step | Timeline | Action |
|------|----------|--------|
| Request received | Day 0 | Confirmation email |
| Grace period | Days 1-30 | Data accessible, can cancel |
| Soft delete | Day 31 | Data marked for deletion |
| Hard delete | Day 31-35 | Primary data removed |
| Backup purge | Days 31-90 | Backups purged on rotation |
| Certification | Day 90 | Deletion certificate available |

### 6.4 Deletion Certificate

Upon request, we provide written certification that:
- All primary data has been deleted
- Backups have been purged
- Third-party processors notified
- Date of final deletion

---

## 7. Legal Holds

### 7.1 When Applied

Legal holds suspend normal deletion when:
- Litigation is anticipated or ongoing
- Regulatory investigation
- Legal preservation request
- Law enforcement request

### 7.2 Process

1. Legal/compliance identifies need
2. Affected data categories identified
3. Automatic deletion suspended
4. Data preserved until hold lifted
5. Normal retention resumes

### 7.3 Documentation

Legal holds are documented with:
- Date initiated
- Scope of hold
- Reason
- Authorizing party
- Date lifted

---

## 8. Third-Party Data

### 8.1 Sub-processors

| Processor | Data Type | Retention |
|-----------|-----------|-----------|
| Stripe | Payment data | Per Stripe policy |
| Resend | Email logs | 30 days |
| Sentry | Error data | 90 days |
| Infomaniak | Infrastructure | Per our instructions |

### 8.2 Data Deletion from Sub-processors

Upon account deletion:
1. Stripe: Customer data deleted per their policy
2. Resend: Email history deleted within 30 days
3. Sentry: Data excluded from retention
4. Infomaniak: Data deleted per backup schedule

---

## 9. Data Disposal Methods

### 9.1 Electronic Data

| Method | When Used |
|--------|-----------|
| Logical deletion | Standard deletion |
| Cryptographic erasure | Encrypted data |
| Overwrite | Decommissioned storage |
| Physical destruction | Hardware disposal |

### 9.2 Physical Media

Not applicable - Vaultbrix does not use physical media for customer data storage.

---

## 10. Exceptions

### 10.1 Extended Retention

Data may be retained longer when:
- Required by law
- Subject to legal hold
- Needed for dispute resolution
- Contractually required (Enterprise)

### 10.2 Early Deletion

Data may be deleted earlier when:
- Customer requests (subject to legal requirements)
- Security incident requires it
- Data is demonstrably erroneous

---

## 11. Compliance Mapping

| Regulation | Requirement | Our Compliance |
|------------|-------------|----------------|
| GDPR Art. 5(1)(e) | Storage limitation | Defined retention periods |
| GDPR Art. 17 | Right to erasure | 30-day deletion process |
| FADP Art. 6 | Proportionality | Minimum necessary retention |
| Swiss OR 958f | Accounting records | 10-year retention |
| SOC 2 C1.2 | Confidential data disposal | Documented procedures |

---

## 12. Responsibilities

| Role | Responsibility |
|------|----------------|
| **Data Owner** | Define retention for their data |
| **DevOps** | Implement automated deletion |
| **Compliance** | Monitor adherence |
| **Support** | Process deletion requests |
| **Legal** | Manage legal holds |

---

## 13. Monitoring and Audit

### 13.1 Regular Reviews

| Review | Frequency | Owner |
|--------|-----------|-------|
| Retention schedule accuracy | Quarterly | Compliance |
| Deletion automation | Monthly | DevOps |
| Legal hold status | Monthly | Legal |
| Policy effectiveness | Annually | Compliance |

### 13.2 Audit Trail

All data deletions are logged with:
- Timestamp
- Data category
- Deletion method
- Initiator
- Verification status

---

## 14. Policy Updates

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-02-11 | Initial policy |

**Next Review:** 2027-02-11

---

**SOC 2 Reference:** C1.2, P5.1, CC6.5
