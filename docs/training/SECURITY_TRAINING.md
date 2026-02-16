# Security Awareness Training

> **Document ID:** VBX-TRN-SEC-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-08-13
> **Owner:** Security Team
> **SOC 2 Control:** CC1.4 (Commitment to Competence)

## 1. Introduction

This training covers essential security practices for all Vaultbrix team members. Completion is required annually and within 30 days of joining.

**Training Objectives:**
- Understand security threats and how to prevent them
- Know your responsibilities for protecting data
- Recognize and report security incidents
- Apply security best practices daily

## 2. Why Security Matters

### 2.1 Our Responsibility

Vaultbrix handles customer databases containing sensitive information:
- Personal data (GDPR/LPD protected)
- Business data
- Authentication credentials
- Financial connections

**A single breach can:**
- Harm our customers
- Destroy trust
- Result in legal penalties
- Damage our reputation

### 2.2 Threat Landscape

| Threat | Risk Level | Prevention |
|--------|------------|------------|
| Phishing | High | Training, awareness |
| Malware | Medium | Endpoint protection |
| Insider threat | Medium | Access controls |
| Social engineering | High | Verification procedures |
| Data leakage | Medium | DLP, training |

## 3. Password Security

### 3.1 Password Requirements

All passwords must:
- Be at least 16 characters
- Use a mix of characters (upper, lower, numbers, symbols)
- Be unique for each service
- Not contain personal information
- Not be shared with anyone

### 3.2 Password Manager

**Required:** Use a password manager (e.g., 1Password, Bitwarden)

**Benefits:**
- Generate strong, unique passwords
- Secure storage
- Easy access across devices
- Secure sharing when needed

### 3.3 Multi-Factor Authentication (MFA)

**Required for:**
- GitHub
- Vaultbrix admin accounts
- Cloud services (AWS, Infomaniak)
- Email

**Approved MFA methods:**
- Hardware keys (YubiKey) - preferred
- Authenticator apps (1Password, Google Authenticator)
- SMS - last resort only

### 3.4 Password Don'ts

- Don't reuse passwords across services
- Don't share passwords (even with IT)
- Don't write passwords on paper/sticky notes
- Don't store in plain text files
- Don't send via email or chat

## 4. Phishing & Social Engineering

### 4.1 Recognizing Phishing

**Red flags:**
- Urgent language ("Act now!", "Account suspended!")
- Unknown sender or spoofed address
- Suspicious links (hover to check)
- Requests for credentials or sensitive data
- Poor grammar/spelling
- Unexpected attachments

### 4.2 Email Verification

Before clicking or responding:
1. **Check sender** - Is the address correct?
2. **Check link** - Hover to see actual URL
3. **Check context** - Were you expecting this?
4. **When in doubt** - Contact sender via known channel

### 4.3 Social Engineering Defense

**Phone calls:**
- Verify caller identity independently
- Don't give credentials over phone
- Call back using known number

**In person:**
- Verify visitor identity
- Don't tailgate through secure doors
- Challenge unfamiliar faces politely

### 4.4 Reporting Phishing

**Received a phishing email?**
1. Don't click any links
2. Forward to security@starbox-group.com
3. Delete the email
4. If clicked: Report immediately, change passwords

## 5. Device Security

### 5.1 Laptop/Desktop Security

- Enable full disk encryption
- Set screen lock (max 5 minutes)
- Keep OS and software updated
- Install only approved software
- Use company antivirus/EDR

### 5.2 Mobile Security

- Enable device encryption
- Use strong PIN/biometric
- Keep OS updated
- Only install from official stores
- Enable remote wipe capability

### 5.3 Working Remotely

- Use VPN when on public networks
- Don't use public WiFi for sensitive work
- Lock screen when stepping away
- Secure your home network
- Be aware of shoulder surfing

### 5.4 Lost/Stolen Devices

**Immediately:**
1. Report to security@starbox-group.com
2. Initiate remote wipe if possible
3. Change affected passwords
4. File police report if theft

## 6. Data Handling

### 6.1 Data Classification

| Classification | Examples | Handling |
|----------------|----------|----------|
| **Public** | Marketing, docs | No restrictions |
| **Internal** | Policies, roadmaps | Don't share externally |
| **Confidential** | Customer data, financials | Encrypt, restrict access |
| **Restricted** | Secrets, PII | Encrypt, audit access |

### 6.2 Handling Customer Data

**Do:**
- Access only what you need
- Use approved tools
- Encrypt in transit and at rest
- Delete when no longer needed
- Report unauthorized access

**Don't:**
- Copy to personal devices
- Share via email/chat
- Store in unapproved locations
- Access without business need
- Discuss in public places

### 6.3 Secure Communication

| Data Type | Approved Channels |
|-----------|-------------------|
| General | Slack, Email |
| Sensitive | Encrypted email, 1Password |
| Credentials | Password manager only |
| Code | GitHub (private repos) |

### 6.4 Data Destruction

When data is no longer needed:
- Digital: Secure delete or encryption
- Physical: Shred documents
- Devices: Factory reset + certified destruction

## 7. Code Security (Developers)

### 7.1 Secure Coding Practices

- Validate all inputs
- Parameterize SQL queries
- Encode outputs
- Use secure libraries
- Follow OWASP guidelines

### 7.2 Never Commit

These should **never** be in code:
- API keys or secrets
- Passwords
- Private keys
- Customer data
- Database credentials

**Use:** Environment variables, secret managers

### 7.3 Dependencies

- Review before adding
- Keep updated (dependabot)
- Check for known vulnerabilities
- Use lockfiles

### 7.4 Code Review Security Checklist

- [ ] No hardcoded secrets
- [ ] Input validation present
- [ ] SQL injection prevented
- [ ] XSS prevention in place
- [ ] Authentication checked
- [ ] Authorization enforced
- [ ] Sensitive data not logged
- [ ] Error handling secure

## 8. Incident Response

### 8.1 What is a Security Incident?

- Unauthorized access (actual or suspected)
- Data breach or leakage
- Malware infection
- Lost/stolen device
- Phishing attack (clicked)
- Suspicious activity
- System compromise

### 8.2 Reporting Incidents

**Report immediately to:** security@starbox-group.com

**Include:**
- What happened
- When it happened
- What systems/data affected
- Actions taken so far
- Your contact info

**Remember:**
- Don't try to fix it alone
- Preserve evidence
- Don't delete or modify logs
- Don't discuss publicly

### 8.3 Incident Response Process

1. **Report** - Notify security team
2. **Contain** - Limit the damage
3. **Investigate** - Understand what happened
4. **Remediate** - Fix the issue
5. **Recover** - Restore normal operations
6. **Learn** - Prevent recurrence

## 9. Physical Security

### 9.1 Office Security

- Badge in, don't tailgate
- Challenge unfamiliar visitors
- Lock screens when leaving desk
- Secure documents when away
- Report lost badges immediately

### 9.2 Clean Desk Policy

End of day:
- Lock away sensitive documents
- Clear whiteboards of sensitive info
- Log off or lock computer
- Secure portable devices

### 9.3 Visitor Management

- All visitors must sign in
- Escort visitors in secure areas
- Don't discuss sensitive topics
- Report suspicious behavior

## 10. Compliance Requirements

### 10.1 GDPR & LPD

You must:
- Only access data you need
- Report data breaches within 24 hours
- Honor data subject requests
- Protect personal data

### 10.2 SOC 2

Our controls include:
- Access management
- Encryption
- Monitoring
- Incident response
- Change management

**Your role:** Follow policies, report issues

## 11. Security Resources

### 11.1 Contacts

| Purpose | Contact |
|---------|---------|
| Security incidents | security@starbox-group.com |
| Privacy questions | privacy@starbox-group.com |
| General security | security@starbox-group.com |

### 11.2 Documentation

- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md)
- [CODE_OF_CONDUCT.md](../policies/CODE_OF_CONDUCT.md)
- [PRIVACY_POLICY.md](../policies/PRIVACY_POLICY.md)
- [SECURITY_AUDIT.md](../SECURITY_AUDIT.md)

## 12. Training Completion

### 12.1 Requirements

- Read this document completely
- Complete acknowledgment quiz
- Sign training acknowledgment
- Repeat annually

### 12.2 Acknowledgment

By completing this training, you confirm:
- [ ] I have read and understood this material
- [ ] I will follow security policies
- [ ] I will report incidents promptly
- [ ] I understand the consequences of violations

**Signature:** _____________________
**Date:** _____________________
**Name:** _____________________

## 13. Quick Reference Card

### Security Dos:
- Use strong, unique passwords
- Enable MFA everywhere
- Lock your screen
- Report suspicious activity
- Keep software updated
- Encrypt sensitive data

### Security Don'ts:
- Click suspicious links
- Share credentials
- Use public WiFi without VPN
- Ignore security warnings
- Discuss sensitive data publicly
- Bypass security controls

### Emergency Contacts:
- Security: security@starbox-group.com
- Incidents: Slack #security-incidents

## 14. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Security | Initial training document |

---

## Quiz (Complete after reading)

1. What should you do if you receive a suspicious email?
2. What is the minimum password length required?
3. Where should you store API keys in code?
4. Who should you contact for a security incident?
5. What are three signs of a phishing email?

*Submit answers to security@starbox-group.com for training credit.*
