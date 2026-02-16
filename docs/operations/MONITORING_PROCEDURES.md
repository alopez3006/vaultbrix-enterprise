# Monitoring Procedures

> **Document ID:** VBX-OPS-MON-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-05-13
> **Owner:** DevOps Team
> **SOC 2 Control:** CC4.1 (Ongoing Monitoring), CC7.2 (Security Monitoring)

## 1. Purpose

This document defines the monitoring procedures for Vaultbrix production systems, including metrics collection, alerting thresholds, escalation paths, and on-call responsibilities.

## 2. Monitoring Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    MONITORING STACK                          │
│                                                              │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐        │
│  │   Sentry    │   │   Docker    │   │  PostgreSQL │        │
│  │   Errors    │   │   Stats     │   │   Metrics   │        │
│  └──────┬──────┘   └──────┬──────┘   └──────┬──────┘        │
│         │                 │                 │                │
│         └─────────────────┼─────────────────┘                │
│                           ▼                                  │
│                   ┌─────────────┐                            │
│                   │   Alerts    │                            │
│                   │   (Slack)   │                            │
│                   └──────┬──────┘                            │
│                          │                                   │
│                          ▼                                   │
│                   ┌─────────────┐                            │
│                   │  On-Call    │                            │
│                   │   Team      │                            │
│                   └─────────────┘                            │
│                                                              │
│  External:                                                   │
│  ┌─────────────────────────────────────────┐                │
│  │  status.vaultbrix.com (Public Status)   │                │
│  └─────────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────────┘
```

## 3. Monitoring Tools

### 3.1 Error Tracking - Sentry

| Setting | Value |
|---------|-------|
| **URL** | https://sentry.io (Vaultbrix project) |
| **Environments** | production, staging, development |
| **Sample Rate** | 100% errors, 10% transactions |
| **PII Scrubbing** | Enabled |

**Integration:** `control-plane/src/lib/sentry.ts`

**Alerts configured:**
- New issue: Slack #alerts
- Issue spike: Slack #alerts-critical
- Regression: Slack #alerts

### 3.2 Infrastructure Metrics - Docker Stats

| Metric | Collection Method |
|--------|-------------------|
| CPU | `docker stats --no-stream` |
| Memory | `docker stats --no-stream` |
| Network I/O | `docker stats --no-stream` |
| Disk | `df -h` |

**Collection frequency:** Every 5 minutes (cron)

### 3.3 Database Monitoring - PostgreSQL

| Metric | Query/Method |
|--------|--------------|
| Active connections | `pg_stat_activity` |
| Query performance | `pg_stat_statements` |
| Table sizes | `pg_total_relation_size()` |
| Lock waits | `pg_stat_activity WHERE wait_event_type = 'Lock'` |

### 3.4 Public Status Page

| URL | https://status.vaultbrix.com |
|-----|------------------------------|
| **Provider** | (Self-hosted / Instatus) |
| **Components** | API, Dashboard, Database, Auth |
| **Update method** | Manual + automated health checks |

## 4. Alert Thresholds

### 4.1 Infrastructure Alerts

| Metric | Warning | Critical | Check Interval |
|--------|---------|----------|----------------|
| CPU Usage | > 70% (5m) | > 85% (5m) | 1 min |
| Memory Usage | > 75% | > 90% | 1 min |
| Disk Usage | > 70% | > 85% | 5 min |
| Disk I/O | > 80% util | > 95% util | 1 min |

### 4.2 Application Alerts

| Metric | Warning | Critical | Check Interval |
|--------|---------|----------|----------------|
| API Response Time (p95) | > 300ms | > 500ms | 1 min |
| Error Rate (5xx) | > 1% | > 5% | 1 min |
| Request Rate Drop | > 50% drop | > 80% drop | 5 min |
| Failed Health Checks | 2 consecutive | 3 consecutive | 30 sec |

### 4.3 Database Alerts

| Metric | Warning | Critical | Check Interval |
|--------|---------|----------|----------------|
| Connection Pool | > 70% | > 90% | 1 min |
| Long Queries | > 10s | > 30s | 1 min |
| Lock Waits | > 5 | > 10 | 1 min |
| Replication Lag | > 1s | > 5s | 30 sec |

### 4.4 Security Alerts

| Event | Severity | Notification |
|-------|----------|--------------|
| Failed login (5+ in 15m) | Warning | Slack |
| Unauthorized access attempt | Critical | Slack + Email |
| JWT validation failure spike | Warning | Slack |
| RLS policy violation | Critical | Slack + Email |
| SQL injection attempt | Critical | Slack + Email |

## 5. Alert Notification Channels

### 5.1 Slack Channels

| Channel | Purpose | Members |
|---------|---------|---------|
| `#alerts` | All alerts (warning+) | All engineers |
| `#alerts-critical` | Critical only | On-call + Leads |
| `#status-updates` | Public status changes | All |

### 5.2 Email Notifications

| Recipient | Events |
|-----------|--------|
| devops@starbox-group.com | Critical infrastructure |
| security@starbox-group.com | Security incidents |
| oncall@starbox-group.com | All critical alerts |

### 5.3 Alert Format

```
🔴 CRITICAL: [Component] - [Issue]
📊 Metric: [Value] (threshold: [Threshold])
🕐 Time: [Timestamp]
🔗 Dashboard: [Link]
📝 Runbook: [Link]
```

## 6. Escalation Procedures

### 6.1 Escalation Matrix

| Severity | Initial Response | Escalation (15 min) | Escalation (30 min) |
|----------|------------------|---------------------|---------------------|
| Critical | On-call | Engineering Lead | CTO |
| Warning | On-call | Team Lead | Engineering Lead |
| Info | Next business day | - | - |

### 6.2 Escalation Triggers

| Trigger | Action |
|---------|--------|
| No ack in 15 minutes | Escalate to Lead |
| No resolution in 30 min | Escalate to CTO |
| Customer impact | Update status page |
| Data breach suspected | Invoke IR plan |

### 6.3 Contact Information

| Role | Primary | Backup |
|------|---------|--------|
| On-call | Rotating schedule | - |
| Engineering Lead | [Name] | [Backup] |
| DevOps Lead | [Name] | [Backup] |
| Security Lead | security@starbox-group.com | Engineering Lead |

## 7. On-Call Procedures

### 7.1 On-Call Responsibilities

1. **Acknowledge alerts** within 5 minutes
2. **Triage** severity and impact
3. **Investigate** root cause
4. **Mitigate** - restore service ASAP
5. **Communicate** - update status page, Slack
6. **Document** - incident log entry
7. **Escalate** if needed

### 7.2 On-Call Rotation

| Week | Primary | Backup |
|------|---------|--------|
| Current | See schedule | See schedule |

**Rotation:** Weekly, Monday 09:00 CET

**Handoff:**
- Brief outgoing on active issues
- Review recent incidents
- Confirm contact info current

### 7.3 On-Call Tools

| Tool | Purpose | Access |
|------|---------|--------|
| Slack | Alert notifications | Mobile app |
| SSH | Server access | VPN if needed |
| GitHub | Code access | Mobile app |
| Sentry | Error details | Web/mobile |
| Status Page | Public updates | Admin access |

## 8. Health Checks

### 8.1 Endpoint Health Checks

| Endpoint | Expected | Interval | Timeout |
|----------|----------|----------|---------|
| `/health` | 200 OK | 30 sec | 5 sec |
| `/api/v1/health` | 200 + DB check | 30 sec | 10 sec |
| `/` (frontend) | 200 OK | 1 min | 10 sec |

### 8.2 Health Check Response

```json
{
  "status": "healthy",
  "timestamp": "2026-02-13T10:00:00Z",
  "version": "1.0.0",
  "checks": {
    "database": "connected",
    "redis": "connected",
    "storage": "available"
  }
}
```

### 8.3 Synthetic Monitoring

| Test | Frequency | Locations |
|------|-----------|-----------|
| Login flow | 5 min | EU, US |
| API CRUD | 5 min | EU |
| Dashboard load | 5 min | EU |

## 9. Runbooks

### 9.1 High CPU Usage

**Symptoms:** CPU > 85% sustained

**Steps:**
1. Check `docker stats` for container CPU
2. Identify process: `top` or `htop`
3. Check for runaway queries: `pg_stat_activity`
4. If queries: Kill long-running queries
5. If application: Check for infinite loops, restart container
6. If persistent: Scale up VPS

### 9.2 High Memory Usage

**Symptoms:** Memory > 90%

**Steps:**
1. Check `docker stats` for memory hogs
2. Check for memory leaks: increasing RSS
3. Restart offending container
4. If database: Check for bloat, run `VACUUM`
5. If persistent: Scale up VPS

### 9.3 Database Connection Pool Exhausted

**Symptoms:** Connection refused, pool at 100%

**Steps:**
1. Check active connections: `pg_stat_activity`
2. Identify long-running transactions
3. Kill idle transactions if safe
4. Increase pool size if needed
5. Check for connection leaks in code

### 9.4 High Error Rate

**Symptoms:** 5xx errors > 5%

**Steps:**
1. Check Sentry for error details
2. Check recent deployments
3. Check database connectivity
4. Check external service status
5. If deployment: Consider rollback
6. If external: Implement circuit breaker

### 9.5 Service Unreachable

**Symptoms:** Health checks failing

**Steps:**
1. Check container status: `docker compose ps`
2. Check container logs: `docker compose logs -f`
3. Restart container: `docker compose restart <service>`
4. Check VPS status in Infomaniak console
5. If VPS down: Contact Infomaniak support

## 10. Metrics Dashboard

### 10.1 Key Metrics (Daily Review)

| Metric | Target | Source |
|--------|--------|--------|
| Uptime | 99.5% | Status page |
| p95 latency | < 200ms | Sentry |
| Error rate | < 0.1% | Sentry |
| Active users | Trending | Analytics |
| API requests/day | Trending | Logs |

### 10.2 Weekly Report

Generate weekly report including:
- Uptime percentage
- Incident summary
- Error trends
- Performance metrics
- Capacity utilization
- Action items

## 11. Security Monitoring

### 11.1 Security Scans

| Scan | Frequency | Tool |
|------|-----------|------|
| Dependency audit | Daily (CI) | npm audit, CodeQL |
| SAST | On PR | Semgrep |
| Secret scanning | On PR | secretlint |
| SQL injection | Weekly | Security scanner |
| Penetration test | Annual | External vendor |

### 11.2 Security Alerts (Admin Dashboard)

Access: `/admin/security`

Features:
- Run quick/full security scans
- View scan history
- SOC 2 criteria mapping
- Recommendations

See: [admin.ts:557-813](../../control-plane/src/routes/admin.ts)

## 12. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | DevOps | Initial document |

## 13. Related Documents

- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md)
- [CAPACITY_PLANNING.md](../policies/CAPACITY_PLANNING.md)
- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md)
