# Data Processing Agreement (DPA)

**Between:**
- **Data Controller:** Customer ("Controller")
- **Data Processor:** Starbox Group GmbH ("Processor")

**Effective Date:** Upon acceptance of Vaultbrix Terms of Service

Vaultbrix is a branded application operated by Starbox Group GmbH.

---

## 1. Definitions

| Term | Definition |
|------|------------|
| **Personal Data** | Any information relating to an identified or identifiable natural person |
| **Processing** | Any operation performed on Personal Data |
| **Sub-processor** | Third party engaged by Processor to process Personal Data |
| **Customer Data** | All data uploaded or created by Controller in Vaultbrix Services |
| **Data Subject** | The individual to whom Personal Data relates |
| **GDPR** | EU General Data Protection Regulation 2016/679 |
| **FADP** | Swiss Federal Act on Data Protection |

---

## 2. Scope and Purpose

### 2.1 Subject Matter

This DPA governs the processing of Personal Data by Vaultbrix when providing database platform services to the Controller.

### 2.2 Nature and Purpose of Processing

| Aspect | Description |
|--------|-------------|
| **Purpose** | Providing database hosting, storage, and related services |
| **Nature** | Storage, retrieval, backup, and technical processing |
| **Duration** | Until termination of services + data retention period |

### 2.3 Types of Personal Data

Controller may store any categories of Personal Data in the Services, including but not limited to:
- Contact information (names, emails, addresses)
- Account credentials (hashed)
- Transaction records
- User-generated content
- Any other data Controller chooses to store

### 2.4 Categories of Data Subjects

- Controller's customers
- Controller's employees
- Controller's business contacts
- Any individuals whose data Controller stores

---

## 3. Processor Obligations

### 3.1 Processing Instructions

Processor shall:
- Process Personal Data only on documented instructions from Controller
- Not process data for any other purpose
- Inform Controller if an instruction violates applicable law

### 3.2 Confidentiality

Processor shall ensure that persons authorized to process Personal Data:
- Have committed to confidentiality
- Are bound by appropriate contractual obligations
- Receive necessary training on data protection

### 3.3 Security Measures

Processor implements the following technical and organizational measures:

**Technical Measures:**
| Measure | Implementation |
|---------|----------------|
| Encryption at rest | AES-256 |
| Encryption in transit | TLS 1.3 |
| Access control | JWT authentication, RBAC |
| Tenant isolation | Schema-level separation, RLS |
| Backup encryption | AES-256 |
| Network security | Firewall, DDoS protection |

**Organizational Measures:**
| Measure | Implementation |
|---------|----------------|
| Access management | Principle of least privilege |
| Audit logging | All access logged |
| Incident response | Documented procedures |
| Employee training | Security awareness program |
| Vendor management | Sub-processor agreements |

### 3.4 Sub-processors

#### Current Sub-processors

| Sub-processor | Purpose | Location | Safeguards |
|---------------|---------|----------|------------|
| Infomaniak | Infrastructure hosting | Switzerland | Swiss law |
| Stripe | Payment processing | USA | SCCs, DPF |
| Resend | Email delivery | USA | SCCs, DPF |
| Sentry | Error monitoring | USA | SCCs, DPF |

#### Sub-processor Changes

- Processor will notify Controller 30 days before engaging new sub-processors
- Controller may object within 14 days with legitimate data protection concerns
- If objection cannot be resolved, Controller may terminate affected services

### 3.5 Data Subject Rights

Processor shall assist Controller in responding to Data Subject requests for:
- Access to their Personal Data
- Rectification of inaccurate data
- Erasure ("right to be forgotten")
- Data portability
- Restriction of processing
- Objection to processing

**Response Timeline:** Processor will respond to Controller assistance requests within 10 business days.

### 3.6 Data Breach Notification

In case of a Personal Data breach, Processor shall:

| Obligation | Timeline |
|------------|----------|
| Notify Controller | Within 48 hours of becoming aware |
| Provide initial assessment | Within 48 hours |
| Provide detailed report | Within 5 business days |
| Assist with notifications | As reasonably requested |

**Notification Content:**
- Nature of the breach
- Categories and approximate number of Data Subjects affected
- Categories and approximate number of records affected
- Contact point for more information
- Likely consequences
- Measures taken or proposed

### 3.7 Data Protection Impact Assessments

Processor shall assist Controller with Data Protection Impact Assessments (DPIAs) when required, providing:
- Information about processing operations
- Technical and organizational measures
- Risk assessments
- Consultation support

### 3.8 Audit Rights

Controller may:
- Request compliance documentation
- Review audit reports (SOC 2, ISO 27001 when available)
- Conduct or commission audits (with reasonable notice and cost sharing)

Processor will provide:
- Annual SOC 2 Type II report (when available)
- Security questionnaire responses
- Evidence of security controls

---

## 4. Controller Obligations

Controller shall:
- Ensure lawful basis for processing
- Provide clear processing instructions
- Comply with applicable data protection laws
- Obtain necessary consents from Data Subjects
- Not store prohibited categories of data without additional safeguards
- Notify Processor of any restrictions on data use

---

## 5. International Transfers

### 5.1 Data Location

All Customer Data is stored exclusively in **Switzerland**.

### 5.2 Transfer Mechanisms

For sub-processors outside Switzerland/EEA:

| Mechanism | When Used |
|-----------|-----------|
| Swiss adequacy decision | EU/EEA countries |
| EU-US Data Privacy Framework | US companies certified |
| Standard Contractual Clauses | All other transfers |

### 5.3 Transfer Impact Assessment

Processor has assessed that transfers to current sub-processors provide adequate protection considering:
- Legal framework in destination country
- Contractual safeguards in place
- Technical measures implemented
- Practical experience with government access requests

---

## 6. Data Retention and Deletion

### 6.1 Retention During Services

Processor retains Customer Data as long as:
- Services are active
- Required to provide Services
- Instructed by Controller

### 6.2 Deletion Upon Termination

Upon service termination:

| Timeline | Action |
|----------|--------|
| Immediately | Access revoked |
| Within 30 days | Data export available |
| After 30 days | Data permanently deleted |
| After 90 days | Backups purged |

### 6.3 Deletion Certification

Upon request, Processor will certify deletion in writing.

---

## 7. Liability and Indemnification

### 7.1 Processor Liability

Processor is liable for damages caused by:
- Processing not in accordance with this DPA
- Processing outside lawful Controller instructions
- Breach of Processor obligations under GDPR/FADP

### 7.2 Limitation

Total liability under this DPA is limited to the fees paid by Controller in the 12 months preceding the claim, except for:
- Gross negligence or willful misconduct
- Liability that cannot be limited by law

---

## 8. Term and Termination

### 8.1 Duration

This DPA is effective for the duration of the services agreement.

### 8.2 Survival

The following survive termination:
- Confidentiality obligations (5 years)
- Deletion obligations
- Audit rights (1 year post-termination)

---

## 9. Governing Law and Jurisdiction

This DPA is governed by:
- **Swiss law** for Swiss customers
- **Laws of Controller's jurisdiction** for EU/EEA customers (with respect to GDPR)

Disputes shall be resolved in the courts of Zurich, Switzerland, unless otherwise required by applicable law.

---

## 10. Contact Information

**Data Protection Inquiries:**
```
Starbox Group GmbH
1288 Geneva, Switzerland
Email: privacy@starbox-group.com
```

**Data Protection Officer (if appointed):**
```
[Name]
Email: dpo@starbox-group.com
```

---

## Annex A: Technical and Organizational Measures

### A.1 Access Control

- Multi-factor authentication available
- Role-based access control (RBAC)
- JWT token-based authentication
- Session management and timeout
- Failed login attempt protection

### A.2 Data Isolation

- Schema-based tenant isolation
- Row-Level Security (RLS) policies
- Separate encryption keys per tenant (Enterprise)
- Network segmentation

### A.3 Encryption

- AES-256 encryption at rest
- TLS 1.3 encryption in transit
- Encrypted backups
- Secure key management

### A.4 Monitoring and Logging

- Comprehensive audit logging
- Real-time security monitoring (Sentry)
- Intrusion detection
- Anomaly alerting

### A.5 Backup and Recovery

- Daily automated backups
- Point-in-time recovery (paid plans)
- Encrypted backup storage
- Regular recovery testing

### A.6 Incident Response

- Documented incident response plan
- 24/7 monitoring for critical issues
- Defined escalation procedures
- Post-incident review process

---

## Annex B: Sub-processor List

*Current as of 2026-02-11*

| Name | Service | Location | Contact |
|------|---------|----------|---------|
| Infomaniak Network SA | Cloud infrastructure | Switzerland | privacy@infomaniak.com |
| Stripe, Inc. | Payment processing | USA | privacy@stripe.com |
| Resend, Inc. | Email delivery | USA | privacy@resend.com |
| Functional Software, Inc. (Sentry) | Error monitoring | USA | privacy@sentry.io |

---

**Document Version:** 1.0
**SOC 2 Reference:** P4.1, CC6.5, CC9.1
