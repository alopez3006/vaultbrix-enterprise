# Vaultbrix Compliance Automation

> **Document Purpose:** Guide for automated SOC 2 compliance monitoring and tasks
>
> **Last Updated:** 2026-02-14
>
> **Classification:** Internal

---

## Overview

This document describes the automated compliance systems implemented for SOC 2 requirements. The automation reduces manual effort and ensures consistent execution of required security controls.

### Automation Components

```
┌─────────────────────────────────────────────────────────────────┐
│                 COMPLIANCE AUTOMATION STACK                      │
│                                                                 │
│  ┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐│
│  │    SCRIPTS      │   │   CONTROL PLANE │   │   DATABASE      ││
│  │                 │   │                 │   │                 ││
│  │ check-security- │   │ scheduledTasks  │   │ scheduled_tasks ││
│  │ headers.sh      │   │ Service         │   │ task_logs       ││
│  │                 │   │                 │   │ notifications   ││
│  │ check-ssl.sh    │   │ API Routes      │   │                 ││
│  │                 │   │ /scheduled-tasks│   │                 ││
│  │ generate-       │   │                 │   │                 ││
│  │ compliance-     │   │                 │   │                 ││
│  │ report.sh       │   │                 │   │                 ││
│  └────────┬────────┘   └────────┬────────┘   └────────┬────────┘│
│           │                     │                     │         │
│           └─────────────────────┴─────────────────────┘         │
│                                 │                               │
│                    ┌────────────┴────────────┐                  │
│                    │   SCHEDULING OPTIONS    │                  │
│                    │                         │                  │
│                    │ • pg_cron (PostgreSQL)  │                  │
│                    │ • systemd timers        │                  │
│                    │ • crontab               │                  │
│                    │ • CI/CD pipelines       │                  │
│                    └─────────────────────────┘                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Scripts

### 1. Security Headers Check (`scripts/check-security-headers.sh`)

**Purpose:** Verify security headers on all domains (SOC 2 CC6.6, CC7.2)

**Schedule:** Daily

**Usage:**
```bash
# Basic check (console output)
./scripts/check-security-headers.sh

# JSON output for CI/CD
./scripts/check-security-headers.sh --json

# With Slack alerts
SLACK_WEBHOOK_URL="https://hooks.slack.com/..." ./scripts/check-security-headers.sh --slack

# Fail build if required headers missing
./scripts/check-security-headers.sh --fail-on-missing
```

**Required Headers Checked:**
| Header | SOC 2 Control |
|--------|---------------|
| `Strict-Transport-Security` | CC6.6, CC6.7 |
| `X-Content-Type-Options` | CC6.6 |
| `X-Frame-Options` | CC6.6 |
| `Referrer-Policy` | CC6.7 |

**Recommended Headers:**
| Header | Purpose |
|--------|---------|
| `Content-Security-Policy` | XSS protection |
| `Permissions-Policy` | Feature restrictions |
| `Cross-Origin-Opener-Policy` | Cross-origin isolation |
| `Cross-Origin-Resource-Policy` | Resource protection |

**Output:**
- Console report with pass/fail status
- JSON report saved to `docs/security/reports/security-headers-YYYY-MM-DD.json`
- Optional Slack notification

**Exit Codes:**
| Code | Meaning |
|------|---------|
| 0 | All checks passed |
| 1 | Required headers missing (with `--fail-on-missing`) |

---

### 2. SSL Certificate Monitor (`scripts/check-ssl.sh`)

**Purpose:** Monitor SSL certificate expiry (SOC 2 CC6.7)

**Schedule:** Daily

**Usage:**
```bash
# Basic check
./scripts/check-ssl.sh

# Custom thresholds
./scripts/check-ssl.sh --warn-days 30 --crit-days 7

# JSON output
./scripts/check-ssl.sh --json

# With Slack alerts
SLACK_WEBHOOK_URL="https://hooks.slack.com/..." ./scripts/check-ssl.sh --slack
```

**Domains Checked:**
- `vaultbrix.com`
- `www.vaultbrix.com`
- `app.vaultbrix.com`
- `api.vaultbrix.com`

**Checks Performed:**
| Check | Details |
|-------|---------|
| Days until expiry | Warning at 30d, Critical at 7d |
| TLS version | Flags outdated TLS versions |
| Certificate chain | Verifies chain completeness |
| Cipher suite | Reports cipher in use |

**Output:**
- Console report with certificate details
- JSON report saved to `docs/security/reports/ssl-check-YYYY-MM-DD.json`
- Optional Slack notification on warnings/critical

**Exit Codes:**
| Code | Meaning |
|------|---------|
| 0 | All certificates valid |
| 1 | Warning (expiry within 30 days) |
| 2 | Critical (expiry within 7 days or expired) |

---

### 3. Compliance Report Generator (`scripts/generate-compliance-report.sh`)

**Purpose:** Generate quarterly compliance status reports

**Schedule:** First day of each quarter

**Usage:**
```bash
# Generate current quarter report
./scripts/generate-compliance-report.sh

# Specific quarter
./scripts/generate-compliance-report.sh --quarter Q1 --year 2026

# JSON only
./scripts/generate-compliance-report.sh --json

# Send via email
REPORT_EMAIL="security@starbox-group.com" ./scripts/generate-compliance-report.sh --email
```

**Report Contents:**
- Executive summary
- SOC 2 Trust Service Criteria status
- Security controls summary
- Monitoring status
- Action items
- Evidence file locations

**Output:**
- Markdown report: `docs/security/reports/quarterly/compliance-report-YYYY-QN.md`
- JSON data: `docs/security/reports/quarterly/compliance-report-YYYY-QN.json`

---

## Scheduled Tasks Service

### API Endpoints

Base URL: `/api/v1/admin/scheduled-tasks`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | List all scheduled tasks |
| GET | `/logs` | Get execution history |
| GET | `/notifications` | Get active notifications |
| POST | `/run/quarterly` | Run all quarterly tasks |
| POST | `/run/daily` | Run all daily tasks |
| POST | `/run/access-review` | Create access review campaign |
| POST | `/run/ir-drill-reminder` | Create IR drill reminder |
| POST | `/run/monthly-metrics` | Generate monthly metrics |
| POST | `/notifications/:id/dismiss` | Dismiss notification |
| PATCH | `/:taskName` | Enable/disable task |

### Task Definitions

| Task | Schedule | SOC 2 Control |
|------|----------|---------------|
| `quarterly_access_review` | Jan 1, Apr 1, Jul 1, Oct 1 | CC6.2 |
| `quarterly_ir_drill_reminder` | Week 1 of each quarter | CC7.4 |
| `daily_overdue_check` | Daily 8:00 AM | CC7.2 |
| `daily_ssl_check` | Daily 6:00 AM | CC6.7 |
| `monthly_metrics` | 1st of each month | CC4.1 |

---

## Scheduling Options

### Option 1: pg_cron (Recommended for Production)

Add to PostgreSQL configuration:

```sql
-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule daily compliance check
SELECT cron.schedule(
    'daily-compliance-check',
    '0 8 * * *',  -- 8 AM daily
    $$
    SELECT net.http_post(
        url := 'http://control-plane:4100/api/v1/admin/scheduled-tasks/run/daily',
        headers := '{"Authorization": "Bearer YOUR_API_KEY"}'::jsonb
    );
    $$
);

-- Schedule quarterly access review
SELECT cron.schedule(
    'quarterly-access-review',
    '0 0 1 1,4,7,10 *',  -- First day of each quarter
    $$
    SELECT net.http_post(
        url := 'http://control-plane:4100/api/v1/admin/scheduled-tasks/run/quarterly',
        headers := '{"Authorization": "Bearer YOUR_API_KEY"}'::jsonb
    );
    $$
);
```

### Option 2: systemd Timers

Create `/etc/systemd/system/vaultbrix-compliance.timer`:

```ini
[Unit]
Description=Vaultbrix Daily Compliance Check

[Timer]
OnCalendar=*-*-* 08:00:00
Persistent=true

[Install]
WantedBy=timers.target
```

Create `/etc/systemd/system/vaultbrix-compliance.service`:

```ini
[Unit]
Description=Vaultbrix Compliance Check
After=network.target

[Service]
Type=oneshot
WorkingDirectory=/opt/vaultbrix
ExecStart=/opt/vaultbrix/scripts/check-security-headers.sh --slack
ExecStart=/opt/vaultbrix/scripts/check-ssl.sh --slack
User=vaultbrix
Environment="SLACK_WEBHOOK_URL=https://hooks.slack.com/..."

[Install]
WantedBy=multi-user.target
```

Enable:
```bash
sudo systemctl enable vaultbrix-compliance.timer
sudo systemctl start vaultbrix-compliance.timer
```

### Option 3: Crontab

```crontab
# Vaultbrix Compliance Automation
# Daily checks at 6:00 AM
0 6 * * * /opt/vaultbrix/scripts/check-ssl.sh --slack >> /var/log/vaultbrix/ssl-check.log 2>&1
0 6 * * * /opt/vaultbrix/scripts/check-security-headers.sh --slack >> /var/log/vaultbrix/headers-check.log 2>&1

# Quarterly report (first day of quarter)
0 0 1 1,4,7,10 * /opt/vaultbrix/scripts/generate-compliance-report.sh --email >> /var/log/vaultbrix/quarterly-report.log 2>&1

# Quarterly tasks via API
0 0 1 1,4,7,10 * curl -X POST -H "Authorization: Bearer $API_KEY" http://localhost:4100/api/v1/admin/scheduled-tasks/run/quarterly >> /var/log/vaultbrix/quarterly-tasks.log 2>&1
```

### Option 4: GitHub Actions (CI/CD)

```yaml
# .github/workflows/compliance-checks.yml
name: Compliance Checks

on:
  schedule:
    - cron: '0 6 * * *'  # Daily at 6 AM UTC
  workflow_dispatch:  # Manual trigger

jobs:
  security-headers:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Check Security Headers
        run: ./scripts/check-security-headers.sh --fail-on-missing
        env:
          SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}

  ssl-certificates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Check SSL Certificates
        run: ./scripts/check-ssl.sh --slack
        env:
          SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
```

---

## Notifications

### Notification Types

| Type | Priority | Description |
|------|----------|-------------|
| `compliance_reminder` | high | Upcoming compliance deadline |
| `compliance_alert` | critical | Overdue compliance item |
| `ssl_warning` | high | Certificate expiring soon |
| `ssl_critical` | critical | Certificate expires within 7 days |
| `security_header_fail` | high | Required header missing |

### Viewing Notifications

Via API:
```bash
curl -H "Authorization: Bearer $API_KEY" \
  http://localhost:4100/api/v1/admin/scheduled-tasks/notifications
```

Via Admin Dashboard:
- Navigate to Admin > Compliance
- Notifications appear in the header/sidebar

### Dismissing Notifications

```bash
curl -X POST -H "Authorization: Bearer $API_KEY" \
  http://localhost:4100/api/v1/admin/scheduled-tasks/notifications/{id}/dismiss
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `SLACK_WEBHOOK_URL` | No | Slack webhook for alerts |
| `REPORT_EMAIL` | No | Email for compliance reports |
| `API_URL` | No | Control plane URL (default: localhost:4100) |
| `API_KEY` | Yes* | API key for authenticated requests |
| `DOMAINS` | No | Space-separated domains to check |

*Required for API-based scheduling

---

## Compliance Mapping

| Automation | SOC 2 Control | Evidence |
|------------|---------------|----------|
| Security header checks | CC6.6, CC7.2 | `docs/security/reports/security-headers-*.json` |
| SSL certificate monitoring | CC6.7 | `docs/security/reports/ssl-check-*.json` |
| Access review campaigns | CC6.2 | Database: `_vaultbrix.access_review_campaigns` |
| IR drill reminders | CC7.4 | Database: `_vaultbrix.notifications` |
| Compliance metrics | CC4.1 | Database: `_vaultbrix.compliance_metrics` |
| Quarterly reports | All | `docs/security/reports/quarterly/` |

---

## Troubleshooting

### Script Fails with Permission Denied

```bash
chmod +x scripts/check-security-headers.sh
chmod +x scripts/check-ssl.sh
chmod +x scripts/generate-compliance-report.sh
```

### Slack Notifications Not Sending

1. Verify `SLACK_WEBHOOK_URL` is set correctly
2. Test webhook: `curl -X POST -H 'Content-type: application/json' --data '{"text":"test"}' $SLACK_WEBHOOK_URL`
3. Check for network/firewall issues

### SSL Check Shows Wrong Expiry

macOS and Linux use different date parsing. The script handles both, but if issues persist:
```bash
# Verify date parsing
openssl s_client -connect vaultbrix.com:443 </dev/null 2>/dev/null | openssl x509 -noout -dates
```

### Scheduled Tasks Not Running

1. Check task is enabled: `GET /scheduled-tasks`
2. View logs: `GET /scheduled-tasks/logs?task=task_name`
3. Manual trigger: `POST /scheduled-tasks/run/daily`

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-14 | Claude | Initial compliance automation documentation |
| 1.1 | 2026-02-15 | Claude | Added auth middleware to scheduled-tasks API, fixed scripts for Bash 4+ compatibility, added toggle for security scan schedules |
| 1.2 | 2026-02-15 | Claude | Fixed JWT token persistence in frontend API client - tokens now stored in localStorage for pages using direct fetch calls |

---

## Admin Dashboard

### Accessing the Scheduled Tasks UI

1. Navigate to **Admin > Scheduled Tasks** (requires super admin role)
2. URL: `https://app.vaultbrix.com/admin/compliance/scheduled-tasks`

### Features

| Feature | Description |
|---------|-------------|
| Task List | View all configured scheduled tasks with status |
| Enable/Disable | Toggle tasks on/off via toggle button |
| Manual Trigger | Run any task manually via play button |
| Execution History | View logs of past executions |
| Notifications | See and dismiss compliance notifications |

### Screenshots

```
┌─────────────────────────────────────────────────────────────────┐
│  Admin > Scheduled Tasks                           [Refresh] [▶ Run Quarterly] │
├─────────────────────────────────────────────────────────────────┤
│  🔔 Active Notifications (1)                                    │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ ⚠ Schedule Q1 2026 IR Drill                          [HIGH] ││
│  │ No incident response drill is scheduled for Q1 2026...     ││
│  └─────────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────────┤
│  ⚙ Task Configuration                                          │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ quarterly access review         [Enabled] Quarterly   [▶][⚙]││
│  │ Create quarterly access review campaign                    ││
│  ├─────────────────────────────────────────────────────────────┤│
│  │ quarterly ir drill reminder     [Enabled] Quarterly   [▶][⚙]││
│  │ Remind to schedule quarterly IR drill                      ││
│  ├─────────────────────────────────────────────────────────────┤│
│  │ daily overdue check             [Enabled] Daily 8AM   [▶][⚙]││
│  │ Check for overdue compliance items                         ││
│  └─────────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────────┤
│  📜 Execution History (20)                                      │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ ✓ quarterly access review    Created campaign: Q1 2026...  ││
│  │ ✓ ssl certificate check      SSL check completed           ││
│  │ ✓ overdue compliance check   Found 0 overdue items         ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

---

## Related Documents

- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md) - SOC 2 compliance tracker
- [MONITORING_PROCEDURES.md](../policies/MONITORING_PROCEDURES.md) - Monitoring requirements
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) - IR procedures
