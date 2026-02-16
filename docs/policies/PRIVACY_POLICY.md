# Privacy Policy

**Starbox Group GmbH**
**Effective Date:** [INSERT DATE]
**Last Updated:** 2026-02-11

---

## 1. Introduction

Starbox Group GmbH ("Starbox", "we", "us", or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Vaultbrix AI-native database platform services ("Services"). Vaultbrix is a branded application of Starbox Group GmbH.

We are a Swiss company subject to the Swiss Federal Act on Data Protection (FADP/LPD) and, where applicable, the EU General Data Protection Regulation (GDPR).

**Data Controller:**
```
Starbox Group GmbH
1288 Geneva
Switzerland

Email: privacy@starbox-group.com
```

---

## 2. Information We Collect

### 2.1 Account Information

When you create an account, we collect:
- Email address
- Name (optional)
- Organization name (optional)
- Password (hashed, never stored in plain text)

### 2.2 Usage Data

We automatically collect:
- IP addresses (anonymized after 30 days)
- Browser type and version
- Operating system
- Pages visited and features used
- Timestamps of access
- Error logs and performance data

### 2.3 Customer Data

Data you store in your Vaultbrix databases ("Customer Data") is:
- Stored in your isolated tenant schema
- Encrypted at rest and in transit
- Never accessed by Vaultbrix except for technical support with your explicit consent

### 2.4 Payment Information

For paid plans:
- Payment processing handled by Stripe
- We store only: last 4 digits of card, expiry date, billing address
- Full payment details never touch our servers

### 2.5 Cookies and Tracking

We use:
| Cookie Type | Purpose | Duration |
|-------------|---------|----------|
| Essential | Authentication, security | Session |
| Functional | Preferences, settings | 1 year |
| Analytics | Usage patterns (anonymized) | 30 days |

You can manage cookie preferences in your browser settings.

---

## 3. How We Use Your Information

We use your information to:

| Purpose | Legal Basis (GDPR) |
|---------|-------------------|
| Provide and maintain Services | Contract performance |
| Process payments | Contract performance |
| Send service notifications | Legitimate interest |
| Improve our Services | Legitimate interest |
| Respond to support requests | Contract performance |
| Detect and prevent fraud | Legitimate interest |
| Comply with legal obligations | Legal obligation |

We **never**:
- Sell your personal data
- Use Customer Data for advertising
- Share data with third parties for marketing
- Train AI models on your Customer Data

---

## 4. Data Storage and Security

### 4.1 Data Location

All data is stored exclusively in **Switzerland** on infrastructure provided by Infomaniak (Swiss company, ISO 27001 certified).

| Data Type | Location | Provider |
|-----------|----------|----------|
| Customer Data | Geneva, Switzerland | Infomaniak |
| Account Data | Geneva, Switzerland | Infomaniak |
| Backups | Geneva, Switzerland | Infomaniak |

### 4.2 Security Measures

We implement:
- **Encryption at rest:** AES-256 for all stored data
- **Encryption in transit:** TLS 1.3 for all connections
- **Access control:** Role-based access, multi-tenant isolation
- **Audit logging:** All access logged and monitored
- **Regular backups:** Daily with point-in-time recovery
- **Vulnerability scanning:** Continuous security monitoring

### 4.3 Tenant Isolation

Each customer's data is isolated in a separate PostgreSQL schema with Row-Level Security (RLS) policies preventing cross-tenant access.

---

## 5. Data Sharing

We share data only with:

| Recipient | Purpose | Data Shared |
|-----------|---------|-------------|
| Stripe | Payment processing | Billing info, email |
| Resend | Transactional emails | Email address |
| Sentry | Error tracking | Anonymized error data |
| Infomaniak | Infrastructure | Encrypted data storage |

All processors are:
- GDPR compliant
- Bound by Data Processing Agreements
- Required to maintain confidentiality

We may also disclose data if required by law or to protect our rights.

---

## 6. Data Retention

| Data Type | Retention Period | Basis |
|-----------|------------------|-------|
| Account data | Until account deletion + 30 days | Contract |
| Customer Data | Until account deletion + 30 days | Contract |
| Usage logs | 90 days | Legitimate interest |
| IP addresses | 30 days (then anonymized) | Legitimate interest |
| Audit logs | 1 year | Legal obligation |
| Backups | 30 days rolling | Contract |
| Payment records | 7 years | Swiss tax law |

After retention periods, data is permanently deleted or anonymized.

---

## 7. Your Rights

Under GDPR and Swiss data protection law, you have the right to:

| Right | Description | How to Exercise |
|-------|-------------|-----------------|
| **Access** | Obtain a copy of your data | Dashboard > Settings > Export |
| **Rectification** | Correct inaccurate data | Dashboard > Settings > Profile |
| **Erasure** | Delete your account and data | Dashboard > Settings > Delete Account |
| **Portability** | Receive data in machine-readable format | Dashboard > Settings > Export |
| **Restriction** | Limit processing | Email privacy@starbox-group.com |
| **Objection** | Object to processing | Email privacy@starbox-group.com |
| **Withdraw consent** | Withdraw any consent given | Dashboard > Settings > Privacy |

To exercise any right, contact us at **privacy@starbox-group.com**.

We will respond within **30 days** (extendable by 60 days for complex requests).

---

## 8. International Transfers

Your data is stored exclusively in Switzerland. Switzerland has an adequacy decision from the EU Commission, meaning transfers are permitted without additional safeguards.

If we ever need to transfer data outside Switzerland/EEA:
- We will use Standard Contractual Clauses (SCCs)
- We will notify you in advance
- You may object to the transfer

---

## 9. Children's Privacy

Our Services are not intended for children under 16. We do not knowingly collect data from children. If you believe we have collected data from a child, contact us immediately at privacy@starbox-group.com.

---

## 10. Changes to This Policy

We may update this policy periodically. We will notify you of material changes by:
- Email notification (30 days before effective date)
- Banner notification in the dashboard
- Updated "Last Updated" date

Continued use after changes constitutes acceptance.

---

## 11. Contact Us

**Data Protection Inquiries:**
- Email: privacy@starbox-group.com
- Response time: Within 5 business days

**Data Protection Officer (if appointed):**
- [Name]
- dpo@starbox-group.com

**Supervisory Authority:**
If you are unsatisfied with our response, you may lodge a complaint with:
- **Switzerland:** Federal Data Protection and Information Commissioner (FDPIC)
- **EU:** Your local data protection authority

---

## 12. Specific Provisions

### 12.1 For Swiss Residents

This policy complies with the Swiss Federal Act on Data Protection (FADP/LPD) as revised in September 2023.

### 12.2 For EU/EEA Residents

This policy complies with the General Data Protection Regulation (GDPR). Our legal bases for processing are outlined in Section 3.

### 12.3 For California Residents

Under CCPA, you have additional rights. We do not sell personal information. Contact privacy@starbox-group.com for CCPA-specific requests.

---

**Document Version:** 1.0
**SOC 2 Reference:** P1.1, P2.1, P3.1, P4.1, P5.1, P6.1, P7.1, P8.1
