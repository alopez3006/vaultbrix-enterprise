# Incident Response Plan

> **SOC 2 Reference:** CC7.3 (Incident Management), CC7.4 (Incident Response)
>
> This document defines the incident response procedures for Vaultbrix.

## Overview

This Incident Response Plan (IRP) establishes procedures for detecting, responding to, and recovering from security incidents affecting Vaultbrix infrastructure, data, or services.

## Incident Classification

### Severity Levels

| Level | Name | Description | Response Time | Examples |
|-------|------|-------------|---------------|----------|
| **P1** | Critical | Service down, data breach, active attack | 15 minutes | Database compromised, DDoS attack, ransomware |
| **P2** | High | Significant degradation, potential breach | 1 hour | Auth failures, data exposure risk, SSL issues |
| **P3** | Medium | Limited impact, no data at risk | 4 hours | Performance degradation, minor outage |
| **P4** | Low | Minimal impact, cosmetic issues | 24 hours | UI bugs, non-critical errors |

### Incident Categories

| Category | Description | Lead |
|----------|-------------|------|
| **Security** | Unauthorized access, data breach, malware | Security Lead |
| **Availability** | Service outage, performance degradation | DevOps Lead |
| **Data** | Data loss, corruption, unauthorized modification | Database Lead |
| **Compliance** | Policy violation, audit finding | Compliance Lead |

## Incident Response Team

### Roles and Responsibilities

| Role | Responsibilities | Primary | Backup |
|------|------------------|---------|--------|
| **Incident Commander** | Overall coordination, decisions, communication | TBD | TBD |
| **Security Lead** | Security analysis, containment, forensics | TBD | TBD |
| **DevOps Lead** | Infrastructure, recovery, deployment | TBD | TBD |
| **Communications Lead** | Customer/stakeholder communication | TBD | TBD |

### Contact Information

| Role | Name | Phone | Email |
|------|------|-------|-------|
| Incident Commander | TBD | TBD | incident@starbox-group.com |
| Security Lead | TBD | TBD | security@starbox-group.com |
| DevOps Lead | TBD | TBD | devops@starbox-group.com |

## Response Procedures

### Phase 1: Detection & Triage (0-15 minutes)

```
┌─────────────────────────────────────────────────────────────────┐
│  DETECTION & TRIAGE CHECKLIST                                   │
├─────────────────────────────────────────────────────────────────┤
│  □ Incident detected (monitoring/user report/automated alert)   │
│  □ Initial severity assessment (P1-P4)                          │
│  □ Incident Commander notified                                  │
│  □ Incident ticket created with:                                │
│    - Date/time of detection                                     │
│    - How incident was detected                                  │
│    - Initial assessment of impact                               │
│    - Systems/data potentially affected                          │
│  □ Response team assembled based on severity                    │
└─────────────────────────────────────────────────────────────────┘
```

**Detection Sources:**
- Monitoring alerts (uptime, error rates)
- Security scanning (TruffleHog, Semgrep)
- User reports
- Automated anomaly detection
- Third-party notifications

### Phase 2: Containment (15-60 minutes)

```
┌─────────────────────────────────────────────────────────────────┐
│  CONTAINMENT ACTIONS BY INCIDENT TYPE                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  UNAUTHORIZED ACCESS:                                           │
│  □ Revoke compromised credentials immediately                   │
│  □ Block suspicious IPs at firewall                             │
│  □ Rotate affected API keys                                     │
│  □ Enable enhanced logging                                      │
│                                                                 │
│  DATA BREACH:                                                   │
│  □ Isolate affected systems                                     │
│  □ Preserve evidence (logs, snapshots)                          │
│  □ Assess scope of exposure                                     │
│  □ Notify legal/compliance                                      │
│                                                                 │
│  SERVICE OUTAGE:                                                │
│  □ Identify root cause                                          │
│  □ Implement temporary fix if possible                          │
│  □ Scale resources if needed                                    │
│  □ Enable maintenance mode if necessary                         │
│                                                                 │
│  MALWARE/RANSOMWARE:                                            │
│  □ Isolate infected systems immediately                         │
│  □ Do NOT pay ransom                                            │
│  □ Preserve infected systems for forensics                      │
│  □ Begin recovery from clean backups                            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Containment Commands:**

```bash
# Block IP at Caddy/firewall level
ssh ubuntu@84.234.19.42 "sudo ufw deny from <IP>"

# Revoke all JWT tokens (rotate secret)
./scripts/rotate-secrets.sh --apply --deploy

# Take database snapshot before changes
ssh ubuntu@84.234.19.42 "docker exec supabase-db pg_dump -U postgres > /tmp/incident_backup_$(date +%Y%m%d_%H%M%S).sql"

# Enable verbose logging
ssh ubuntu@84.234.19.42 "docker logs -f supabase-kong > /tmp/kong_incident.log &"
```

### Phase 3: Eradication (1-4 hours)

```
┌─────────────────────────────────────────────────────────────────┐
│  ERADICATION CHECKLIST                                          │
├─────────────────────────────────────────────────────────────────┤
│  □ Root cause identified and documented                         │
│  □ Vulnerability patched or mitigated                           │
│  □ Malicious code/access removed                                │
│  □ All compromised credentials rotated                          │
│  □ Affected systems rebuilt if necessary                        │
│  □ Security controls enhanced to prevent recurrence             │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 4: Recovery (4-24 hours)

```
┌─────────────────────────────────────────────────────────────────┐
│  RECOVERY CHECKLIST                                             │
├─────────────────────────────────────────────────────────────────┤
│  □ Systems restored from clean backups                          │
│  □ Data integrity verified                                      │
│  □ Services gradually restored                                  │
│  □ Monitoring enhanced for anomalies                            │
│  □ User access restored with new credentials                    │
│  □ Performance baseline re-established                          │
└─────────────────────────────────────────────────────────────────┘
```

**Recovery Commands:**

```bash
# Restore from backup
./scripts/test-backup-restore.sh --restore /path/to/backup.sql

# Verify database integrity
ssh ubuntu@84.234.19.42 "docker exec supabase-db psql -U postgres -c 'SELECT count(*) FROM _vaultbrix.tenants;'"

# Restart services
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix && docker compose restart"

# Verify health endpoints
curl -s https://api.vaultbrix.com/health | jq
curl -s https://app.vaultbrix.com/api/health | jq
```

### Phase 5: Post-Incident (24-72 hours)

```
┌─────────────────────────────────────────────────────────────────┐
│  POST-INCIDENT ACTIVITIES                                       │
├─────────────────────────────────────────────────────────────────┤
│  □ Incident timeline documented                                 │
│  □ Root cause analysis completed                                │
│  □ Lessons learned documented                                   │
│  □ Process improvements identified                              │
│  □ Security controls updated                                    │
│  □ Customer communication completed (if required)               │
│  □ Regulatory notifications filed (if required)                 │
│  □ Incident report finalized and stored                         │
└─────────────────────────────────────────────────────────────────┘
```

## Communication Templates

### Internal Escalation (Slack/Email)

```
INCIDENT ALERT - [P1/P2/P3/P4]

**Summary:** [Brief description]
**Detected:** [Date/Time]
**Impact:** [Users/services affected]
**Status:** [Investigating/Contained/Resolved]

**Incident Commander:** [Name]
**War Room:** [Link if applicable]

**Next Update:** [Time]
```

### Customer Communication (P1/P2 Only)

```
Subject: [Service Name] - Service Incident

Dear Vaultbrix Customer,

We are currently experiencing [brief description of issue].

**Status:** [Investigating/Working on fix/Resolved]
**Impact:** [What customers may experience]
**ETA:** [If known, otherwise "We will update within X hours"]

We apologize for any inconvenience. Our team is working to resolve
this as quickly as possible.

For real-time updates, please check: https://status.vaultbrix.com

Best regards,
Vaultbrix Team
```

### Regulatory Notification (GDPR/LPD)

> **Note:** Under GDPR, data breaches affecting EU citizens must be reported
> to the relevant supervisory authority within 72 hours.

```
To: [Supervisory Authority]
From: Starbox Group GmbH
Date: [Date]

NOTIFICATION OF PERSONAL DATA BREACH

1. Nature of breach: [Description]
2. Categories of data affected: [PII types]
3. Approximate number of data subjects: [Number]
4. Contact person: [DPO contact]
5. Likely consequences: [Assessment]
6. Measures taken: [Response actions]

[Signature]
```

## Runbooks

### Runbook: Database Compromise

```bash
# 1. Immediately revoke all database credentials
ssh ubuntu@84.234.19.42 << 'EOF'
docker exec supabase-db psql -U postgres << 'SQL'
-- Terminate all active connections except our own
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
WHERE datname = 'postgres' AND pid <> pg_backend_pid();

-- Rotate passwords (run for each user)
ALTER USER postgres WITH PASSWORD 'new_secure_password_here';
ALTER USER supabase_admin WITH PASSWORD 'new_secure_password_here';
ALTER USER authenticator WITH PASSWORD 'new_secure_password_here';
SQL
EOF

# 2. Update environment variables
# Edit .env files with new passwords

# 3. Restart all services
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix && docker compose down && docker compose up -d"

# 4. Verify connectivity
curl -s https://api.vaultbrix.com/health
```

### Runbook: Suspected Data Exfiltration

```bash
# 1. Enable query logging
ssh ubuntu@84.234.19.42 << 'EOF'
docker exec supabase-db psql -U postgres << 'SQL'
ALTER SYSTEM SET log_statement = 'all';
ALTER SYSTEM SET log_min_duration_statement = 0;
SELECT pg_reload_conf();
SQL
EOF

# 2. Capture current connections
ssh ubuntu@84.234.19.42 "docker exec supabase-db psql -U postgres -c \"
SELECT pid, usename, client_addr, state, query
FROM pg_stat_activity
WHERE datname = 'postgres';
\""

# 3. Block suspicious IPs
ssh ubuntu@84.234.19.42 "sudo ufw deny from <SUSPICIOUS_IP>"

# 4. Export audit logs for analysis
ssh ubuntu@84.234.19.42 "docker logs supabase-db --since 24h > /tmp/db_audit_$(date +%Y%m%d).log"
```

### Runbook: Service Outage

```bash
# 1. Check service health
ssh ubuntu@84.234.19.42 << 'EOF'
echo "=== Docker Container Status ==="
docker ps -a

echo "=== Kong Health ==="
curl -s http://localhost:8000/health || echo "Kong DOWN"

echo "=== Auth Health ==="
curl -s http://localhost:9999/health || echo "Auth DOWN"

echo "=== Database Health ==="
docker exec supabase-db pg_isready -U postgres || echo "Database DOWN"

echo "=== Disk Space ==="
df -h

echo "=== Memory ==="
free -h

echo "=== Recent Errors ==="
docker logs supabase-kong --since 10m 2>&1 | grep -i error | tail -20
EOF

# 2. Restart failed services
ssh ubuntu@84.234.19.42 "docker compose restart <service_name>"

# 3. If full restart needed
ssh ubuntu@84.234.19.42 "cd /opt/vaultbrix && docker compose down && docker compose up -d"
```

## Incident Log Template

```markdown
# Incident Report: [INC-YYYY-MM-DD-001]

## Summary
- **Severity:** P1/P2/P3/P4
- **Status:** Open/Contained/Resolved/Closed
- **Duration:** [Start time] - [End time]
- **Impact:** [Users/services affected]

## Timeline
| Time (UTC) | Event |
|------------|-------|
| HH:MM | Incident detected |
| HH:MM | Response team assembled |
| HH:MM | Containment actions taken |
| HH:MM | Root cause identified |
| HH:MM | Service restored |
| HH:MM | Incident closed |

## Root Cause
[Detailed explanation of what caused the incident]

## Impact Assessment
- Users affected: [Number]
- Data affected: [Yes/No, details]
- Financial impact: [Estimate]
- Reputation impact: [Assessment]

## Response Actions
1. [Action taken]
2. [Action taken]
3. [Action taken]

## Lessons Learned
- What went well:
- What could be improved:
- Action items:

## Follow-up Actions
| Action | Owner | Due Date | Status |
|--------|-------|----------|--------|
| [Action] | [Name] | [Date] | Open |

## Approvals
- [ ] Incident Commander: [Name] [Date]
- [ ] Security Lead: [Name] [Date]
```

## Testing & Drills

### Quarterly Incident Response Drill

| Quarter | Scenario | Date | Participants |
|---------|----------|------|--------------|
| Q1 | Database compromise | TBD | Full team |
| Q2 | DDoS attack | TBD | DevOps + Security |
| Q3 | Data breach | TBD | Full team |
| Q4 | Ransomware | TBD | Full team |

### Drill Evaluation Criteria

- [ ] Detection time met SLA
- [ ] Correct escalation path followed
- [ ] Containment effective
- [ ] Communication timely and accurate
- [ ] Recovery successful
- [ ] Documentation complete

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Claude | Initial IRP |

---

**Related Documents:**
- [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) - Security audit findings
- [ENVIRONMENTS.md](./ENVIRONMENTS.md) - Environment policy
- [../scripts/rotate-secrets.sh](../scripts/rotate-secrets.sh) - Secret rotation
- [../scripts/test-backup-restore.sh](../scripts/test-backup-restore.sh) - Backup testing
