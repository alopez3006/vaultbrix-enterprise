# Service Level Agreement (SLA)

**Starbox Group GmbH**
**Effective Date:** [INSERT DATE]
**Last Updated:** 2026-02-11

---

## 1. Overview

This Service Level Agreement ("SLA") describes the service levels Starbox Group GmbH ("Starbox") commits to provide for the Vaultbrix database platform ("Services"). Vaultbrix is a branded application of Starbox Group GmbH. This SLA applies to all paid subscription plans.

---

## 2. Service Availability

### 2.1 Uptime Commitment

| Plan | Monthly Uptime Target | Maximum Downtime/Month |
|------|----------------------|------------------------|
| Free | No SLA | N/A |
| Starter | 99.5% | 3h 39m |
| Pro | 99.9% | 43m |
| Business | 99.9% | 43m |
| Enterprise | 99.95% | 22m |

**Uptime** is calculated as:
```
Uptime % = ((Total Minutes - Downtime Minutes) / Total Minutes) × 100
```

### 2.2 What Counts as Downtime

Downtime is measured when the primary API endpoint (`api.vaultbrix.com/health`) returns an error or does not respond for more than 5 consecutive minutes.

**Included in downtime:**
- API unavailability
- Database connection failures
- Authentication service failures
- Control plane failures

**Excluded from downtime:**
- Scheduled maintenance (with 72h notice)
- Customer-caused issues
- Third-party service failures
- Force majeure events
- Free tier service interruptions

### 2.3 Scheduled Maintenance

- **Frequency:** Maximum 4 hours per month
- **Notice:** Minimum 72 hours via email and status page
- **Timing:** Preferred window: Sundays 02:00-06:00 CET
- **Emergency maintenance:** May occur without notice for security issues

---

## 3. Performance Targets

### 3.1 API Response Times

| Metric | Target (p95) | Measurement |
|--------|--------------|-------------|
| REST API | < 100ms | Time to first byte |
| Authentication | < 200ms | Token generation |
| Database queries | < 50ms | Simple SELECT |
| File uploads | < 500ms | Per MB |

### 3.2 Throughput

| Plan | API Requests/Minute | Database Connections |
|------|---------------------|---------------------|
| Free | 60 | 10 |
| Starter | 200 | 20 |
| Pro | 1,000 | 50 |
| Business | 5,000 | 100 |
| Enterprise | Custom | Custom |

---

## 4. Support Response Times

### 4.1 Support Channels

| Plan | Channels | Hours |
|------|----------|-------|
| Free | Community, Docs | Self-service |
| Starter | Email | Business hours (CET) |
| Pro | Email, Chat | Business hours (CET) |
| Business | Email, Chat, Phone | 24/5 |
| Enterprise | Dedicated support | 24/7 |

### 4.2 Response Time Targets

| Severity | Description | Starter | Pro | Business | Enterprise |
|----------|-------------|---------|-----|----------|------------|
| **P1 - Critical** | Service down, data loss | 4h | 2h | 1h | 15m |
| **P2 - High** | Major feature unavailable | 8h | 4h | 2h | 1h |
| **P3 - Medium** | Feature degraded | 24h | 12h | 8h | 4h |
| **P4 - Low** | Questions, minor issues | 48h | 24h | 12h | 8h |

**Response time** = time to first meaningful response, not resolution.

### 4.3 Severity Definitions

| Severity | Definition |
|----------|------------|
| **P1 - Critical** | Production system down, no workaround, affecting all users |
| **P2 - High** | Major functionality impaired, limited workaround |
| **P3 - Medium** | Functionality impaired, workaround available |
| **P4 - Low** | Minor issue, questions, feature requests |

---

## 5. Data Protection

### 5.1 Backup Commitments

| Plan | Backup Frequency | Retention | PITR |
|------|------------------|-----------|------|
| Free | Daily | 7 days | No |
| Starter | Daily | 7 days | 7 days |
| Pro | Daily | 14 days | 14 days |
| Business | Daily | 30 days | 30 days |
| Enterprise | Hourly | 90 days | 90 days |

**PITR** = Point-in-Time Recovery

### 5.2 Recovery Objectives

| Metric | Target | Description |
|--------|--------|-------------|
| **RPO** (Recovery Point Objective) | 1 hour | Maximum data loss |
| **RTO** (Recovery Time Objective) | 4 hours | Time to restore service |

Enterprise plans may negotiate custom RPO/RTO.

### 5.3 Data Durability

- **Target:** 99.999999999% (11 nines)
- **Method:** Replicated storage, encrypted backups
- **Location:** Switzerland only

---

## 6. Service Credits

### 6.1 Credit Calculation

If we fail to meet uptime commitments, you are eligible for service credits:

| Monthly Uptime | Credit (% of Monthly Fee) |
|----------------|---------------------------|
| 99.0% - 99.5% | 10% |
| 95.0% - 99.0% | 25% |
| 90.0% - 95.0% | 50% |
| < 90.0% | 100% |

### 6.2 Credit Request Process

1. Submit request within 30 days of incident
2. Email: support@starbox-group.com
3. Include: Account ID, incident dates, description
4. Credits applied to next billing cycle
5. Maximum credit: 100% of monthly fee

### 6.3 Credit Exclusions

Credits do not apply when downtime is caused by:
- Scheduled maintenance
- Customer actions or misconfigurations
- Third-party services
- DDoS attacks or security incidents
- Force majeure
- Free tier usage
- Beta or preview features

---

## 7. Monitoring and Reporting

### 7.1 Status Page

Real-time service status available at:
**https://status.vaultbrix.com**

Includes:
- Current system status
- Incident history
- Scheduled maintenance
- Historical uptime metrics

### 7.2 Incident Communication

| Severity | Initial Update | Ongoing Updates | Post-Incident |
|----------|----------------|-----------------|---------------|
| P1 | Within 15 min | Every 30 min | Within 48h |
| P2 | Within 1 hour | Every 2 hours | Within 5 days |
| P3 | Within 4 hours | As needed | On request |

### 7.3 Monthly Reports (Business/Enterprise)

- Uptime percentage
- Incident summary
- Performance metrics
- Support ticket statistics

---

## 8. Customer Responsibilities

To receive SLA coverage, customers must:

1. **Keep contact information current**
2. **Report issues promptly** via proper channels
3. **Provide reasonable cooperation** for troubleshooting
4. **Follow documented best practices**
5. **Maintain secure account credentials**
6. **Not exceed plan limits** without upgrading

---

## 9. Limitations

### 9.1 SLA Does Not Cover

- Free tier services
- Beta or preview features
- Custom integrations built by customer
- Third-party applications
- Customer-managed infrastructure
- Compliance with specific regulations (covered separately)

### 9.2 Maximum Liability

Service credits are the sole and exclusive remedy for SLA failures. Total liability is limited to fees paid in the 12 months preceding the claim.

---

## 10. Changes to SLA

We may modify this SLA with 30 days notice. Changes will not reduce service levels for existing contracts during the current term.

---

## 11. Contact

**Support:** support@starbox-group.com
**Status Page:** https://status.vaultbrix.com
**Account Issues:** billing@starbox-group.com

---

**Document Version:** 1.0
**SOC 2 Reference:** A1.1, A1.2, A1.3, CC7.5
