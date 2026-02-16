# Business Continuity Plan (BCP)

**Starbox Group GmbH**
**Classification:** Internal
**Last Updated:** 2026-02-11
**Review Frequency:** Annually

---

## 1. Executive Summary

This Business Continuity Plan ensures Vaultbrix can maintain critical operations during disruptions. It covers disaster recovery, crisis management, and service restoration procedures.

### Key Objectives

| Objective | Target |
|-----------|--------|
| Recovery Time Objective (RTO) | 4 hours |
| Recovery Point Objective (RPO) | 1 hour |
| Minimum Service Level | 99.5% uptime |
| Communication Response | Within 15 minutes |

---

## 2. Scope

### 2.1 Covered Services

| Service | Priority | RTO |
|---------|----------|-----|
| Database API | Critical | 2 hours |
| Authentication | Critical | 2 hours |
| Control Plane | Critical | 4 hours |
| Dashboard/Frontend | High | 8 hours |
| Documentation | Medium | 24 hours |
| Status Page | Critical | 1 hour |

### 2.2 Out of Scope

- Individual customer application issues
- Third-party integrations beyond our control
- Internet backbone failures

---

## 3. Risk Assessment

### 3.1 Threat Scenarios

| Scenario | Probability | Impact | Risk Score |
|----------|-------------|--------|------------|
| Data center outage | Low | Critical | High |
| Cyber attack (DDoS) | Medium | High | High |
| Ransomware | Low | Critical | High |
| Hardware failure | Medium | Medium | Medium |
| Software bug | Medium | Medium | Medium |
| Human error | Medium | Low | Medium |
| Power outage | Low | Medium | Low |
| Natural disaster | Very Low | Critical | Medium |
| Key personnel unavailability | Low | Medium | Low |
| Vendor failure | Low | High | Medium |

### 3.2 Critical Dependencies

| Dependency | Provider | Mitigation |
|------------|----------|------------|
| Cloud Infrastructure | Infomaniak | Swiss SLA, redundant storage |
| Payment Processing | Stripe | Graceful degradation |
| Email Delivery | Resend | Fallback to alternative |
| DNS | Cloudflare | Multiple NS records |
| Domain Registration | Infomaniak | Multi-year registration |

---

## 4. Business Continuity Team

### 4.1 Roles and Responsibilities

| Role | Primary | Backup | Responsibilities |
|------|---------|--------|------------------|
| **Incident Commander** | CEO | CTO | Overall coordination, decisions |
| **Technical Lead** | CTO | Senior Dev | Technical recovery |
| **Communications Lead** | CEO | Product | Customer/stakeholder comms |
| **Security Lead** | CTO | Senior Dev | Security assessment |

### 4.2 Contact Information

| Role | Name | Phone | Email |
|------|------|-------|-------|
| Incident Commander | [CEO Name] | [Phone] | ceo@starbox-group.com |
| Technical Lead | [CTO Name] | [Phone] | cto@starbox-group.com |
| Communications | [Name] | [Phone] | comms@starbox-group.com |

### 4.3 Escalation Matrix

| Severity | Initial Responder | Escalation (if unresolved) |
|----------|-------------------|---------------------------|
| P1 - Critical | On-call engineer | Technical Lead → Incident Commander (15 min) |
| P2 - High | On-call engineer | Technical Lead (1 hour) |
| P3 - Medium | Support team | Technical Lead (4 hours) |
| P4 - Low | Support team | Team lead (next business day) |

---

## 5. Recovery Procedures

### 5.1 Incident Declaration

```
INCIDENT DECLARATION CRITERIA

Declare incident when ANY of the following occur:
□ API availability < 99% for > 5 minutes
□ Authentication service down > 2 minutes
□ Database connectivity lost > 2 minutes
□ Suspected data breach
□ Ransomware or malware detected
□ Complete infrastructure failure
```

### 5.2 Data Center Failure Recovery

**RTO: 4 hours | RPO: 1 hour**

```
PHASE 1: Assessment (0-15 minutes)
□ Confirm outage scope and cause
□ Notify Incident Commander
□ Update status page to "Investigating"
□ Assess backup availability

PHASE 2: Communication (15-30 minutes)
□ Send initial customer notification
□ Establish internal war room
□ Contact Infomaniak support

PHASE 3: Recovery (30 minutes - 4 hours)
□ If partial: Restart affected services
□ If full outage: Initiate disaster recovery
  - Provision new infrastructure
  - Restore from latest backup
  - Verify data integrity
  - Update DNS if needed

PHASE 4: Validation (continuous)
□ Run health checks on all services
□ Verify database consistency
□ Test authentication flows
□ Monitor for anomalies

PHASE 5: Resolution
□ Update status page to "Resolved"
□ Send resolution notification
□ Schedule post-incident review
```

### 5.3 Cyber Attack Response

**See also: docs/INCIDENT_RESPONSE.md**

```
IMMEDIATE ACTIONS (0-15 minutes)
□ Isolate affected systems
□ Block suspicious IPs
□ Preserve evidence (logs, snapshots)
□ Notify Incident Commander

CONTAINMENT (15-60 minutes)
□ Revoke compromised credentials
□ Rotate secrets if needed
□ Enable enhanced logging
□ Assess blast radius

ERADICATION (1-4 hours)
□ Remove malicious code/access
□ Patch vulnerabilities
□ Rebuild from clean state if needed
□ Verify integrity

RECOVERY (4-24 hours)
□ Restore services gradually
□ Monitor for re-compromise
□ Communicate with customers
□ File regulatory notifications if required
```

### 5.4 Ransomware Response

**Policy: NEVER PAY RANSOM**

```
IMMEDIATE ACTIONS
□ Disconnect affected systems
□ Do NOT reboot (preserves memory)
□ Contact Incident Commander
□ Preserve evidence for forensics

RECOVERY
□ Identify clean backup point
□ Provision new infrastructure
□ Restore from backup
□ Rebuild affected systems

POST-INCIDENT
□ Full security audit
□ Rotate all credentials
□ Review access controls
□ Report to authorities if required
```

### 5.5 Key Personnel Unavailability

```
MITIGATION MEASURES
□ All critical systems documented
□ At least 2 people know each system
□ Credentials in secure password manager
□ Emergency access procedures documented

RESPONSE
□ Identify available team members
□ Redistribute responsibilities
□ Engage contractors if needed
□ Prioritize critical functions
```

---

## 6. Backup and Recovery

### 6.1 Backup Strategy

| Data Type | Frequency | Retention | Location |
|-----------|-----------|-----------|----------|
| Database (full) | Daily | 30 days | Infomaniak SOS |
| Database (incremental) | Hourly | 7 days | Infomaniak SOS |
| Configuration | Per change | 90 days | Git + encrypted backup |
| Secrets | Per change | Encrypted backup | Separate location |
| Audit logs | Continuous | 1 year | Infomaniak SOS |

### 6.2 Recovery Testing

| Test Type | Frequency | Last Tested | Next Test |
|-----------|-----------|-------------|-----------|
| Backup integrity | Monthly | [Date] | [Date] |
| Full restore | Quarterly | [Date] | [Date] |
| Failover drill | Annually | [Date] | [Date] |
| Tabletop exercise | Annually | [Date] | [Date] |

### 6.3 Recovery Commands

```bash
# Verify backup integrity
./scripts/test-backup-restore.sh --verify

# List available backups
./scripts/test-backup-restore.sh --list

# Restore from backup (local dev only)
./scripts/test-backup-restore.sh --restore /path/to/backup.sql.gz

# Production restore (manual process)
ssh ubuntu@84.234.19.42 "docker exec supabase-db pg_restore -U postgres -d postgres < /path/to/backup.sql"
```

---

## 7. Communication Plan

### 7.1 Internal Communication

| Channel | Use Case | Response Time |
|---------|----------|---------------|
| Slack #incidents | Real-time coordination | Immediate |
| Phone/Signal | Urgent escalation | Within 5 min |
| Email | Documentation, follow-up | Within 1 hour |

### 7.2 External Communication

| Audience | Channel | Timing |
|----------|---------|--------|
| All customers | Status page | Within 15 min |
| All customers | Email | Within 1 hour (P1/P2) |
| Affected customers | Direct email | Within 30 min |
| Media (if needed) | Press release | After internal alignment |

### 7.3 Status Page Updates

**URL:** https://status.vaultbrix.com

| Status | When to Use |
|--------|-------------|
| **Investigating** | Issue confirmed, assessing impact |
| **Identified** | Root cause found |
| **Monitoring** | Fix deployed, watching for recurrence |
| **Resolved** | Issue fully resolved |

### 7.4 Communication Templates

**Initial Notification:**
```
Subject: [Service Name] - Service Disruption

We are currently investigating an issue affecting [service].

Status: Investigating
Impact: [Description of customer impact]
Started: [Time] UTC

We will provide updates every [30 minutes / 1 hour].

Follow real-time updates: https://status.vaultbrix.com
```

**Resolution Notification:**
```
Subject: [Service Name] - Issue Resolved

The issue affecting [service] has been resolved.

Duration: [Start time] - [End time] UTC
Root Cause: [Brief explanation]
Resolution: [What was done]

We apologize for any inconvenience.

A detailed post-incident report will be available within 48 hours.
```

---

## 8. Alternate Work Arrangements

### 8.1 Remote Work Capability

All team members can work remotely with:
- Laptop with development environment
- VPN access to infrastructure
- Access to password manager
- Communication tools (Slack, email)

### 8.2 Alternate Locations

| Scenario | Solution |
|----------|----------|
| Office unavailable | Full remote work |
| Regional disruption | Team members in different locations |
| Internet outage | Mobile hotspot, alternate ISP |

---

## 9. Vendor Continuity

### 9.1 Critical Vendor Assessment

| Vendor | Service | Alternative | Switch Time |
|--------|---------|-------------|-------------|
| Infomaniak | Infrastructure | Exoscale | 1 week |
| Stripe | Payments | Adyen | 2 weeks |
| Resend | Email | SendGrid | 1 day |
| Cloudflare | DNS/CDN | Route53 | 1 hour |

### 9.2 Vendor SLAs

| Vendor | SLA | Support |
|--------|-----|---------|
| Infomaniak | 99.9% | 24/7 phone |
| Stripe | 99.99% | 24/7 email |
| Resend | 99.9% | Business hours |
| Cloudflare | 100% for DNS | 24/7 |

---

## 10. Testing and Maintenance

### 10.1 Test Schedule

| Test Type | Frequency | Owner | Last Test |
|-----------|-----------|-------|-----------|
| Backup restore | Monthly | DevOps | [Date] |
| Failover drill | Quarterly | DevOps | [Date] |
| Communication test | Quarterly | All | [Date] |
| Full BCP exercise | Annually | All | [Date] |

### 10.2 Plan Maintenance

| Activity | Frequency | Owner |
|----------|-----------|-------|
| Contact info review | Monthly | Admin |
| Procedure review | Quarterly | DevOps |
| Full plan review | Annually | Leadership |
| Post-incident updates | After each incident | Incident Commander |

### 10.3 Training

| Training | Audience | Frequency |
|----------|----------|-----------|
| BCP overview | All staff | Annually |
| Incident response | Technical team | Quarterly |
| Communication procedures | Leadership | Annually |

---

## 11. Compliance and Reporting

### 11.1 Regulatory Requirements

| Regulation | Requirement | Status |
|------------|-------------|--------|
| GDPR | 72-hour breach notification | Documented |
| FADP | Breach notification | Documented |
| SOC 2 | BCP documentation | This document |

### 11.2 Post-Incident Reporting

Within 48 hours of resolution:
- Internal post-incident review
- Customer communication (if applicable)
- Regulatory notification (if required)

Within 5 business days:
- Detailed incident report
- Lessons learned documented
- Action items assigned

---

## 12. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Vaultbrix | Initial BCP |

**Next Review:** 2027-02-11

---

**SOC 2 Reference:** CC9.2, A1.1, A1.2, A1.3, CC7.4, CC7.5
