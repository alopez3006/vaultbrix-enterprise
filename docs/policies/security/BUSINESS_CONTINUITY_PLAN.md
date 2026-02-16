# Business Continuity Plan

**Document ID:** POL-SEC-005
**Version:** 1.1
**Effective Date:** February 15, 2026
**Last Review:** February 15, 2026
**Next Review:** February 15, 2027
**Owner:** Founder / CEO
**Classification:** Confidential
**SOC 2 Criteria:** A1.1, A1.2, A1.3

---

## 1. Purpose

This Business Continuity Plan (BCP) establishes procedures to ensure Vaultbrix can continue critical operations during and after a significant disruption. It defines recovery strategies and procedures to minimize downtime and data loss.

---

## 2. Scope

This plan covers:
- All production systems and infrastructure
- Customer data and services
- Critical business operations
- Communication procedures
- Recovery procedures

---

## 3. Organizational Context

> **Important:** Vaultbrix operates as a solo-founder company with automated systems.
> See [Organizational Structure & Compensating Controls](ORGANIZATIONAL_STRUCTURE.md) for role mappings.

### 3.1 Solo-Founder BCP Considerations

| Traditional Approach | Solo Implementation |
|---------------------|---------------------|
| BCP team with roles | Founder + automated systems |
| On-call rotation | Founder with automated alerting |
| Multiple responders | Single responder + vendor support |
| Team coordination | Documented procedures |

### 3.2 Key Person Risk Mitigation

As a solo-founder operation, key person risk is mitigated through:
- **Automated systems** - Operations continue without intervention
- **Comprehensive documentation** - All procedures documented
- **Vendor support** - Critical vendors provide support
- **Succession planning** - Documented in confidential file

---

## 4. Recovery Objectives

### 4.1 Tier Definitions

| Tier | RTO | RPO | Systems |
|------|-----|-----|---------|
| **Tier 1** (Critical) | 1 hour | 15 minutes | Database, Auth, API |
| **Tier 2** (Essential) | 4 hours | 1 hour | Dashboard, Functions |
| **Tier 3** (Important) | 24 hours | 4 hours | Analytics, Logs |
| **Tier 4** (Non-critical) | 72 hours | 24 hours | Documentation, Dev tools |

### 4.2 Definitions

- **RTO (Recovery Time Objective):** Maximum acceptable downtime
- **RPO (Recovery Point Objective):** Maximum acceptable data loss
- **MTPD (Maximum Tolerable Period of Disruption):** 48 hours

---

## 5. Business Impact Analysis

### 5.1 Critical Business Functions

| Function | Impact if Down | Dependencies | Priority |
|----------|---------------|--------------|----------|
| Database access | Customer operations halted | PostgreSQL, Kong | P1 |
| Authentication | No user access | GoTrue, Auth DB | P1 |
| API endpoints | No data operations | Control Plane, Kong | P1 |
| Real-time | Live features unavailable | Realtime server | P2 |
| Storage | File operations halted | S3, Storage API | P2 |
| Dashboard | No UI access | Frontend, API | P2 |
| Billing | Revenue impact | Stripe, Billing DB | P3 |

### 5.2 Critical Dependencies

| Dependency | Provider | Redundancy | Support Contact |
|------------|----------|------------|-----------------|
| Cloud hosting | Infomaniak Geneva | N/A (single) | Support portal |
| DNS | Infomaniak | Secondary: Cloudflare | Support portal |
| SSL certificates | Let's Encrypt | Auto-renewal | N/A |
| Email | Resend | Fallback: SMTP | Support |
| Payments | Stripe | N/A | Dashboard |

---

## 6. Disaster Scenarios

### 6.1 Scenario Matrix

| Scenario | Probability | Impact | Response |
|----------|-------------|--------|----------|
| Datacenter outage | Low | Critical | Wait for provider + communicate |
| Database corruption | Low | Critical | Point-in-time recovery |
| DDoS attack | Medium | High | Rate limiting + CDN |
| Security breach | Low | Critical | Incident response |
| Founder unavailable | Low | High | Automated systems continue |
| Infrastructure failure | Medium | High | Component replacement |

### 6.2 Scenario: Founder Unavailable

**Unique to solo-founder operations**

**Short-term (< 1 week):**
- Automated systems continue operating
- Monitoring alerts go to email/phone
- Customers use status page for updates
- Non-urgent issues wait

**Extended (> 1 week):**
- Succession plan activated
- Designated contact notified
- Vendor contracts continue
- Customer communication via status page

---

## 7. Automated Continuity Systems

### 7.1 Systems Operating Without Intervention

| System | Duration | Monitoring |
|--------|----------|------------|
| Database | Indefinite | Automated alerts |
| API services | Indefinite | Health checks |
| Authentication | Indefinite | Automated alerts |
| Backups | Indefinite | Scheduled, verified |
| SSL renewal | Indefinite | Auto-renewal |
| Monitoring | Indefinite | Self-monitoring |

### 7.2 Systems Requiring Intervention

| System | Maximum Duration | Required Action |
|--------|------------------|-----------------|
| Incident response | Depends on severity | Manual triage |
| Customer support | 24-48 hours | Response needed |
| Billing issues | 7 days | Manual resolution |
| Security patches | Risk-dependent | Manual deployment |

---

## 8. Backup Strategy

### 8.1 Backup Schedule

| Data Type | Frequency | Retention | Location |
|-----------|-----------|-----------|----------|
| Full database | Daily | 30 days | Exoscale SOS (CH) |
| Incremental | Hourly | 7 days | Exoscale SOS (CH) |
| WAL archives | Continuous | 30 days | Exoscale SOS (CH) |
| Configuration | On change | 90 days | Git + encrypted backup |
| Secrets | On change | Encrypted vault | Separate location |

### 8.2 Backup Verification

| Test | Frequency | Method |
|------|-----------|--------|
| Backup completion | Daily | Automated check |
| Restore test | Monthly | Scheduled restore to test environment |
| Full DR test | Quarterly | Documented drill |

### 8.3 PITR Capabilities

- Point-in-time recovery: Last 30 days
- Granularity: 1 minute
- Tested recovery time: < 30 minutes

---

## 9. Recovery Procedures

### 9.1 Database Recovery

```bash
# 1. Identify recovery point
pg_ctl status

# 2. Stop PostgreSQL
pg_ctl stop -D /var/lib/postgresql/data

# 3. Restore from backup
pg_restore --clean --if-exists -d postgres backup.dump

# 4. Replay WAL logs
pg_ctl start -D /var/lib/postgresql/data -o "-c recovery_target_time='2026-02-15 10:00:00'"

# 5. Verify recovery
psql -c "SELECT count(*) FROM _vaultbrix.tenants;"

# 6. Resume normal operation
pg_ctl promote
```

### 9.2 Application Recovery

```bash
# 1. Identify last known good version
git log --oneline -10

# 2. Rollback to previous version
docker pull ghcr.io/vaultbrix/frontend:previous
docker pull ghcr.io/vaultbrix/control-plane:previous

# 3. Deploy rollback
docker compose up -d

# 4. Verify functionality
curl https://api.vaultbrix.com/health
curl https://app.vaultbrix.com/
```

---

## 10. Communication Plan

### 10.1 Customer Communication

| Severity | Channel | Frequency |
|----------|---------|-----------|
| P1 Critical | Status page + Email | Every 30 min |
| P2 High | Status page | Every hour |
| P3 Medium | Status page | At start + resolution |

### 10.2 Status Page

- URL: status.vaultbrix.com
- Update frequency: Every 30 minutes during incident
- Components: Database, API, Dashboard, Auth, Storage, Functions

### 10.3 Communication Templates

**Initial notification:**
```
We are currently investigating an issue affecting [service].
We will provide updates every [30 min/1 hour].
Current status: Investigating
```

**Resolution:**
```
The issue affecting [service] has been resolved.
Root cause: [brief explanation]
Duration: [start time] to [end time]
```

---

## 11. Roles During Incident (Solo-Founder)

### 11.1 Founder Responsibilities

During an incident, Founder handles all functions:
- **Incident Commander:** Coordinate response
- **Technical Lead:** Execute recovery
- **Communications:** Update status page and customers
- **Documentation:** Log all actions

### 11.2 External Support

| Support Type | Contact | When to Use |
|--------------|---------|-------------|
| Infomaniak | Support portal | Infrastructure issues |
| Stripe | Dashboard | Payment issues |
| GitHub | Status/Support | Code hosting issues |

### 11.3 Emergency Contact Information

Stored in:
- Password manager (secure note)
- Encrypted file in separate location
- Succession planning document

---

## 12. Testing and Maintenance

### 12.1 Test Schedule

| Test Type | Frequency | Method |
|-----------|-----------|--------|
| Backup verification | Monthly | Automated + manual restore |
| Failover test | Quarterly | Component restart |
| Communication test | Semi-annually | Status page update drill |
| Full DR drill | Annually | Complete recovery simulation |

### 12.2 Test Documentation

Each test documents:
- Test date and duration
- Scenario tested
- Results and metrics
- Issues identified
- Improvements needed

### 12.3 Plan Maintenance

- Review: Annually minimum
- Update triggers:
  - Infrastructure changes
  - New critical systems
  - Post-incident lessons
  - Vendor changes

---

## 13. Recovery Checklists

### 13.1 Initial Response (First 15 minutes)

- [ ] Confirm incident and scope
- [ ] Check monitoring/alerts
- [ ] Update status page
- [ ] Begin incident log
- [ ] Assess severity

### 13.2 Assessment (15-60 minutes)

- [ ] Identify affected systems
- [ ] Determine preliminary root cause
- [ ] Estimate recovery time
- [ ] Identify data loss (if any)
- [ ] Update status page with details

### 13.3 Recovery

- [ ] Execute recovery procedures
- [ ] Verify each component
- [ ] Test critical functions
- [ ] Monitor for issues
- [ ] Update status page

### 13.4 Post-Recovery

- [ ] Confirm full restoration
- [ ] Final customer communication
- [ ] Update status page (resolved)
- [ ] Complete incident report
- [ ] Identify improvements

---

## 14. Key Person Risk

### 14.1 Mitigation Strategies

| Risk | Mitigation |
|------|------------|
| Founder incapacity (short-term) | Automated systems continue |
| Founder incapacity (long-term) | Succession plan |
| Knowledge loss | Comprehensive documentation |
| Access loss | Secure credential storage |

### 14.2 Succession Planning

A confidential succession document is maintained separately, containing:
- Access credentials locations
- Critical vendor contacts
- Emergency procedures
- Legal/financial contacts
- Business continuation instructions

**Location:** `/docs/confidential/SUCCESSION_PLAN.md` (not in git)

### 14.3 Documentation Requirements

All critical knowledge must be:
- Documented in accessible format
- Stored in version control where possible
- Accessible to designated successor
- Reviewed quarterly

---

## 15. Compliance

This plan supports:
- **SOC 2 A1.1:** Recovery objectives
- **SOC 2 A1.2:** System recovery
- **SOC 2 A1.3:** Backup procedures
- **GDPR Article 32:** Availability and resilience
- **Swiss LPD:** Data availability

---

## 16. Related Documents

- [Organizational Structure](ORGANIZATIONAL_STRUCTURE.md)
- [Incident Response Plan](../../INCIDENT_RESPONSE.md)
- [Vendor Management Policy](VENDOR_MANAGEMENT_POLICY.md)

---

## 17. Document Control

### 17.1 Distribution

This document is distributed to:
- Founder
- External auditors (redacted version)
- Designated successor (full version, secure storage)

### 17.2 Classification

**Confidential** - Contains operational details. Handle with care.

---

## 18. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Feb 15, 2026 | Founder + AI | Initial release |
| 1.1 | Feb 15, 2026 | Founder + AI | Adapted for solo-founder + AI structure |

---

*This plan is reviewed annually and after any significant incident or infrastructure change.*
