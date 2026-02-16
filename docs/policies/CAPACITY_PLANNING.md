# Capacity Planning Policy

> **Document ID:** VBX-POL-CAP-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-05-13
> **Owner:** DevOps Team
> **SOC 2 Control:** A1.2 (Capacity Planning)

## 1. Purpose

This policy establishes the framework for capacity planning at Vaultbrix to ensure system availability, performance, and scalability. It defines monitoring thresholds, scaling procedures, and review schedules to meet our 99.5% uptime commitment.

## 2. Scope

This policy applies to:
- Production infrastructure (VPS, databases, storage)
- Development and staging environments
- All Vaultbrix services (API, frontend, database, storage)

## 3. Current Infrastructure

### 3.1 Production Environment (CH-GVA-2)

| Component | Specification | Provider |
|-----------|---------------|----------|
| **VPS** | 4 vCPU, 16 GB RAM, 200 GB SSD | Infomaniak (Geneva) |
| **Database** | PostgreSQL 17 (Docker) | Self-hosted |
| **Object Storage** | S3-compatible (SOS) | Exoscale |
| **CDN/Proxy** | Caddy with auto-TLS | Self-hosted |
| **Redis** | 512 MB (rate limiting) | Self-hosted |

### 3.2 Resource Limits by Plan

| Plan | Database Size | Storage | Connections | Bandwidth |
|------|---------------|---------|-------------|-----------|
| **Free** | 500 MB | 500 MB | 10 | 1 GB/mo |
| **Starter** | 2 GB | 5 GB | 50 | 10 GB/mo |
| **Pro** | 10 GB | 20 GB | 100 | 50 GB/mo |
| **Business** | 50 GB | 100 GB | 200 | 200 GB/mo |
| **Enterprise** | Custom | Custom | Custom | Custom |

### 3.3 System Capacity Summary

| Resource | Current Usage | Capacity | Utilization |
|----------|---------------|----------|-------------|
| CPU | ~20% avg | 4 vCPU | Low |
| Memory | ~8 GB | 16 GB | 50% |
| Disk | ~40 GB | 200 GB | 20% |
| Database connections | ~15 | 100 | 15% |
| Concurrent users | ~50 | 500 | 10% |

## 4. Monitoring & Alerting

### 4.1 Monitoring Tools

| Tool | Purpose | Access |
|------|---------|--------|
| **Status Page** | Public uptime | https://status.vaultbrix.com |
| **Sentry** | Error tracking | Internal dashboard |
| **Docker Stats** | Container metrics | SSH + docker stats |
| **PostgreSQL** | Query performance | pg_stat_statements |

### 4.2 Alert Thresholds

| Metric | Warning | Critical | Action |
|--------|---------|----------|--------|
| **CPU Usage** | > 70% (5 min) | > 85% (5 min) | Scale up |
| **Memory Usage** | > 75% | > 90% | Scale up / investigate |
| **Disk Usage** | > 70% | > 85% | Expand / cleanup |
| **Response Time (p95)** | > 300ms | > 500ms | Optimize / scale |
| **Database Connections** | > 70% pool | > 90% pool | Increase pool |
| **Error Rate** | > 1% | > 5% | Investigate |

### 4.3 Alert Escalation

| Severity | Response Time | Notification | Escalation |
|----------|---------------|--------------|------------|
| **Critical** | 15 minutes | PagerDuty + Slack | Immediate on-call |
| **Warning** | 1 hour | Slack #alerts | Team lead review |
| **Info** | 24 hours | Dashboard only | Weekly review |

## 5. Scaling Triggers

### 5.1 Automatic Scaling Triggers

Currently using manual scaling with the following triggers:

| Trigger | Threshold | Action |
|---------|-----------|--------|
| CPU sustained > 80% for 15 min | Scale up VPS |
| Memory sustained > 85% for 15 min | Scale up VPS |
| Database connections > 80% | Increase pool size |
| Response time p95 > 500ms for 10 min | Investigate/scale |

### 5.2 Manual Scaling Triggers

| Condition | Action Required |
|-----------|-----------------|
| New enterprise customer | Capacity review |
| Major feature launch | Pre-scale resources |
| Marketing campaign | Pre-scale + monitoring |
| Disk > 70% utilized | Plan expansion |

## 6. Scaling Procedures

### 6.1 Vertical Scaling (VPS Upgrade)

**When:** CPU or memory consistently above thresholds

**Procedure:**
1. Create snapshot of current VPS
2. Schedule maintenance window (off-peak)
3. Notify customers via status page
4. Upgrade VPS tier via Infomaniak console
5. Verify services restart correctly
6. Update monitoring dashboards
7. Document in change log

**Available Tiers (Infomaniak):**
| Tier | vCPU | RAM | Storage | Monthly Cost |
|------|------|-----|---------|--------------|
| Current | 4 | 16 GB | 200 GB | ~€50 |
| Next | 8 | 32 GB | 400 GB | ~€100 |
| Large | 16 | 64 GB | 800 GB | ~€200 |

### 6.2 Database Scaling

**When:** Database size approaching limits or performance degradation

**Procedure:**
1. Analyze slow queries with pg_stat_statements
2. Add indexes for common query patterns
3. Archive old data (> 1 year) to cold storage
4. If needed, increase container resources
5. Consider read replicas for read-heavy workloads

### 6.3 Storage Scaling

**When:** S3 storage > 70% of quota

**Procedure:**
1. Review large objects per tenant
2. Apply lifecycle policies (archive after 90 days)
3. Compress older backups
4. Increase quota via Exoscale console
5. Update tenant quotas if needed

### 6.4 Horizontal Scaling (Future)

Currently single-node. Future horizontal scaling options:
- Load balancer with multiple API instances
- Read replicas for database
- Distributed Redis cluster
- Edge caching via CDN

## 7. Capacity Review Schedule

### 7.1 Regular Reviews

| Review Type | Frequency | Participants | Output |
|-------------|-----------|--------------|--------|
| **Weekly** | Every Monday | DevOps | Metrics report |
| **Monthly** | 1st of month | DevOps + Engineering | Capacity report |
| **Quarterly** | Jan, Apr, Jul, Oct | All teams | Planning document |
| **Annual** | January | Leadership | Budget planning |

### 7.2 Monthly Capacity Report Template

```markdown
## Monthly Capacity Report - [Month Year]

### Resource Utilization
- CPU: avg ___%, peak ___%
- Memory: avg ___%, peak ___%
- Disk: ___% used (___GB / ___GB)
- Database: ___% connections, ___GB size

### Growth Metrics
- New tenants: ___
- Total active tenants: ___
- Storage growth: +___GB
- API requests: ___/day avg

### Incidents
- Capacity-related incidents: ___
- Resolution time: ___

### Recommendations
- [ ] Scale recommendation 1
- [ ] Scale recommendation 2

### Next Review: [Date]
```

### 7.3 Quarterly Planning

Each quarter, review:
1. Projected growth (tenants, storage, traffic)
2. Feature roadmap impact on resources
3. Budget for infrastructure
4. Scaling timeline and milestones
5. Disaster recovery capacity

## 8. Growth Projections

### 8.1 Current Growth Rate

| Metric | Current | Monthly Growth | 6-Month Projection |
|--------|---------|----------------|-------------------|
| Tenants | 10 | +5 | 40 |
| Storage | 40 GB | +10 GB | 100 GB |
| API Requests | 10K/day | +20% | 30K/day |
| Users | 20 | +10 | 80 |

### 8.2 Scaling Milestones

| Milestone | Trigger | Infrastructure Change |
|-----------|---------|----------------------|
| 50 tenants | Q2 2026 | Upgrade to 8 vCPU / 32 GB |
| 100 tenants | Q3 2026 | Add read replica |
| 500 tenants | Q4 2026 | Multi-region deployment |
| 1000 tenants | 2027 | Kubernetes migration |

## 9. Cost Management

### 9.1 Current Monthly Costs

| Service | Cost | Notes |
|---------|------|-------|
| VPS (Infomaniak) | €50 | 4 vCPU, 16 GB |
| S3 Storage (Exoscale) | €10 | 100 GB |
| Domain + DNS | €5 | vaultbrix.com |
| **Total** | ~€65/mo | |

### 9.2 Cost Optimization

- Use spot instances for non-critical workloads (future)
- Implement lifecycle policies for storage
- Archive old backups to cold storage
- Monitor and right-size resources quarterly

## 10. Disaster Recovery Capacity

### 10.1 Recovery Infrastructure

| Component | Primary | DR Location | Failover Time |
|-----------|---------|-------------|---------------|
| VPS | CH-GVA-2 | DE-FRA-1 (planned) | 4 hours |
| Database | Local Docker | S3 backups | 1-4 hours |
| Storage | Exoscale SOS | Cross-region replication | 15 min |

### 10.2 DR Capacity Requirements

- DR site must support 100% of production load
- Backup retention: 30 days
- Point-in-time recovery: 7 days
- See: [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md)

## 11. Responsibilities

| Role | Responsibility |
|------|----------------|
| **DevOps Lead** | Monitor metrics, execute scaling, maintain docs |
| **Engineering Lead** | Optimize code, review capacity needs |
| **Product** | Forecast feature impact on resources |
| **Finance** | Approve infrastructure budget |

## 12. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | DevOps | Initial document |

## 13. Related Documents

- [SLA.md](./SLA.md) - Service Level Agreement
- [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md) - BCP
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) - IR procedures
- [ENVIRONMENTS.md](../ENVIRONMENTS.md) - Environment setup
