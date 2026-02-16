# Access Control Policy

**Document ID:** POL-SEC-002
**Version:** 1.1
**Effective Date:** February 15, 2026
**Last Review:** February 15, 2026
**Next Review:** February 15, 2027
**Owner:** Founder / CEO
**Classification:** Internal
**SOC 2 Criteria:** CC6.1, CC6.2, CC6.3

---

## 1. Purpose

This policy establishes requirements for controlling access to Vaultbrix information systems, applications, and data. It ensures that access is granted based on business need and the principle of least privilege.

---

## 2. Scope

This policy applies to:
- Founder personal accounts and credentials
- Service accounts and API keys
- Customer tenant access
- Third-party vendor access
- All information systems, applications, and databases

---

## 3. Organizational Context

> **Important:** Vaultbrix operates as a solo-founder company.
> See [Organizational Structure & Compensating Controls](ORGANIZATIONAL_STRUCTURE.md) for role mappings.

### 3.1 Access Control Simplification

As a solo-founder operation:
- **No multi-person approval workflows** - documented self-approval
- **No employee provisioning/deprovisioning** - single account model
- **Focus on service accounts and vendor access** - primary access control scope
- **Automated access reviews** - self-review with documentation

---

## 4. Access Control Principles

### 4.1 Least Privilege
Access is limited to what is strictly necessary for each function.

### 4.2 Need-to-Know
Access to sensitive information is restricted to legitimate business purposes.

### 4.3 Separation of Duties (Compensating Controls)
| Traditional Requirement | Solo Implementation |
|------------------------|---------------------|
| Different people for dev/prod | Automated CI/CD pipeline |
| Approval by manager | Documented self-approval |
| Segregated admin access | Service accounts with audit logs |

### 4.4 Defense in Depth
Multiple layers of access controls protect sensitive resources.

---

## 5. Founder Access Management

### 5.1 Primary Account Security

The Founder maintains a single primary identity with:

| Requirement | Implementation |
|-------------|---------------|
| Email | Personal domain email (not shared) |
| Password manager | 1Password or similar |
| MFA | Hardware key (YubiKey) required |
| Session management | Auto-logout after idle period |

### 5.2 Credential Management

| Credential Type | Storage | Rotation |
|-----------------|---------|----------|
| Personal passwords | Password manager | 90 days or on compromise |
| SSH keys | Hardware key or encrypted | Annual or on compromise |
| API tokens | Environment variables / secrets manager | 90 days |
| Database passwords | Secrets manager | 90 days |

### 5.3 Access Documentation

Founder maintains documentation of:
- All systems with access
- Access levels per system
- Date access was granted
- Business justification

---

## 6. Service Account Management

### 6.1 Service Account Inventory

| Account | Purpose | Owner | Last Rotation |
|---------|---------|-------|---------------|
| `control-plane-svc` | API operations | Founder | Tracked |
| `backup-svc` | Automated backups | System | Tracked |
| `monitoring-svc` | System monitoring | System | Tracked |

### 6.2 Service Account Requirements

- Unique account per service (no shared accounts)
- No interactive login capability
- Documented ownership
- Regular rotation (90 days)
- Monitored usage

### 6.3 Service Account Review

| Review Type | Frequency | Action |
|-------------|-----------|--------|
| Inventory review | Quarterly | Verify all accounts documented |
| Usage audit | Monthly | Check for anomalous usage |
| Rotation compliance | Monthly | Verify rotation schedule met |

---

## 7. Authentication Requirements

### 7.1 Password Policy

| Requirement | Standard |
|-------------|----------|
| Minimum length | 12 characters |
| Complexity | Upper, lower, number, special |
| History | Last 12 passwords |
| Maximum age | 90 days |
| Lockout threshold | 5 failed attempts |
| Lockout duration | 30 minutes |

### 7.2 Multi-Factor Authentication (MFA)

**MFA Required For:**
- All production system access
- Cloud console access (Infomaniak, etc.)
- GitHub
- Admin dashboards
- Customer data access
- Vendor portals with sensitive access

**Approved MFA Methods:**
- Hardware security keys (YubiKey) - **Primary**
- Authenticator apps (TOTP) - Backup
- Push notifications (if no hardware key available)

**Not Approved:**
- SMS-based MFA (vulnerable to SIM swapping)
- Email-based MFA

### 7.3 Session Management

| Setting | Value |
|---------|-------|
| Session timeout (idle) | 30 minutes |
| Session timeout (absolute) | 8 hours |
| Concurrent sessions | Limited |
| Session tokens | Secure, HttpOnly, SameSite |

---

## 8. Vendor and Third-Party Access

### 8.1 Access Principles

Third-party access requires:
- Documented business justification
- Time-limited access
- Unique credentials per individual
- MFA required
- All access logged

### 8.2 Access Types

| Access Type | Requirements | Documentation |
|-------------|--------------|---------------|
| Read-only support | DPA, NDA | Ticket reference |
| Write access | DPA, NDA, security review | Formal approval record |
| Admin access | Exceptional only, monitored | CTO approval documented |

### 8.3 Vendor Access Review

- Review all vendor access monthly
- Immediate revocation on contract end
- Access certification documented quarterly

---

## 9. API and Token Management

### 9.1 API Key Security

| Requirement | Standard |
|-------------|----------|
| Format | 32+ character random |
| Storage | Encrypted secrets manager |
| Rotation | Every 90 days |
| Scope | Minimum required |

### 9.2 Token Types

| Token | Usage | Lifetime |
|-------|-------|----------|
| Anon key | Public endpoints | Long-lived, rotate on compromise |
| Service role | System operations | 90 days |
| User JWT | Customer sessions | 1 hour (with refresh) |

### 9.3 Secret Detection

- GitGuardian monitors all commits
- Pre-commit hooks prevent secret commits
- CI pipeline scans for leaked credentials

---

## 10. Customer Tenant Isolation

### 10.1 Database Isolation

- Schema-based tenant isolation
- Row-Level Security (RLS) on all tables
- Tenant ID in all queries
- Cross-tenant access prohibited

### 10.2 Application Isolation

- Tenant context in JWT
- API middleware validation
- Separate encryption keys per tenant
- Audit logging per tenant

---

## 11. Remote Access

### 11.1 SSH Access

| Requirement | Standard |
|-------------|----------|
| Authentication | SSH keys only (no passwords) |
| Key type | Ed25519 or RSA 4096 |
| Root access | Disabled (use sudo) |
| Access source | Documented IP or VPN |

### 11.2 Cloud Console Access

- MFA required
- Session recording enabled (if available)
- IP allowlisting where possible

---

## 12. Access Reviews (Solo-Founder Adaptation)

### 12.1 Self-Review Process

As a solo-founder, access reviews are self-conducted with documentation:

| Review Type | Frequency | Documentation |
|-------------|-----------|---------------|
| Personal access inventory | Quarterly | Updated access list |
| Service accounts | Monthly | Inventory spreadsheet |
| API keys | Monthly | Key rotation log |
| Vendor access | Monthly | Vendor access register |

### 12.2 Review Checklist

Quarterly self-review checklist:
- [ ] All personal accounts use MFA
- [ ] No unused accounts exist
- [ ] Service accounts documented
- [ ] API keys rotated per schedule
- [ ] Vendor access current
- [ ] Access logs reviewed for anomalies
- [ ] Documentation up to date

### 12.3 Review Evidence

Maintain evidence for SOC 2 audit:
- Dated screenshots of access settings
- Signed self-certification form
- Log exports showing access patterns
- Rotation completion records

---

## 13. Logging and Monitoring

### 13.1 Access Logs

All access events are logged:
- Login/logout
- Failed authentication
- Privilege escalation
- Data access
- Administrative actions

### 13.2 Alerting

Real-time alerts for:
- Multiple failed logins
- Access from new location/device
- Privileged access usage
- After-hours access
- Anomalous behavior

---

## 14. Physical Access

### 14.1 Datacenter Access

Vaultbrix uses Infomaniak Geneva datacenter:
- ISO 27001 certified facility
- Biometric access controls
- 24/7 security monitoring
- Visitor escort required
- Founder has no physical datacenter access (managed service)

### 14.2 Personal Workstation

- Full disk encryption required
- Screen lock on idle (2 minutes)
- Secure location for work
- No public WiFi for production access

---

## 15. Compliance

This policy supports:
- **SOC 2 CC6.1:** Logical and physical access controls
- **SOC 2 CC6.2:** User registration and authorization
- **SOC 2 CC6.3:** Access removal
- **GDPR Article 32:** Security of processing
- **Swiss LPD:** Data security requirements

---

## 16. Exceptions

Access control exceptions require:
- Written business justification
- Documented risk assessment
- Compensating controls defined
- Time limit specified
- Review scheduled

---

## 17. Related Documents

- [Organizational Structure](ORGANIZATIONAL_STRUCTURE.md)
- [Information Security Policy](INFORMATION_SECURITY_POLICY.md)
- [Incident Response Plan](../../INCIDENT_RESPONSE.md)

---

## 18. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Feb 15, 2026 | Founder + AI | Initial release |
| 1.1 | Feb 15, 2026 | Founder + AI | Adapted for solo-founder structure |

---

*This policy is reviewed annually or when significant changes occur.*
