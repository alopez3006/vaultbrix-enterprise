# Security Incident Log

> **Purpose**: Track all security incidents for SOC 2 compliance
> **Retention**: 5 years

---

## Incident Template

```markdown
## INC-YYYY-NNN: [Brief Title]

**Reported**: YYYY-MM-DD HH:MM UTC
**Severity**: P1/P2/P3/P4
**Status**: [ ] Open | [ ] Investigating | [ ] Resolved | [ ] Closed
**Incident Commander**: [Name]

### Summary
[Brief description of the incident]

### Timeline
| Time (UTC) | Event |
|------------|-------|
| HH:MM | Initial detection |
| HH:MM | Triage started |
| HH:MM | Containment |
| HH:MM | Resolution |

### Impact
- **Systems Affected**: [List]
- **Customers Affected**: [Number/None]
- **Data Compromised**: [Yes/No - Details]
- **Downtime**: [Duration]

### Root Cause
[Description of what caused the incident]

### Resolution
[Steps taken to resolve]

### Lessons Learned
1. [Lesson 1]
2. [Lesson 2]

### Follow-up Actions
| Action | Owner | Due Date | Status |
|--------|-------|----------|--------|
| [Action 1] | [Name] | YYYY-MM-DD | [ ] |

### Sign-off
**Closed by**: ____________________  **Date**: __________
```

---

## 2026 Incidents

### Summary

| Month | P1 | P2 | P3 | P4 | Total |
|-------|----|----|----|----|-------|
| January | 0 | 0 | 0 | 0 | 0 |
| February | 0 | 0 | 1 | 0 | 1 |

---

## INC-2026-001: Stripe Webhook Secret Leaked in Git Commit

**Reported**: 2026-02-10 17:50 UTC
**Severity**: P3 (Medium - Secret exposed but no exploitation detected)
**Status**: [x] Resolved
**Incident Commander**: Alexandre Lopez

### Summary
Stripe webhook secret (`whsec_...`) was accidentally committed to Git in documentation file `docs/PRODUCTION_READINESS_AUDIT_COMPLETED.md`. GitGuardian detected the leak and alerted immediately.

### Timeline
| Time (UTC) | Event |
|------------|-------|
| 2026-02-09 21:57 | Commit b7fdd76 pushed with secrets in documentation |
| 2026-02-10 17:50 | GitGuardian alert received |
| 2026-02-10 17:55 | Triage started, identified leaked secret |
| 2026-02-10 18:00 | Webhook secret rotated in Stripe Dashboard |
| 2026-02-10 18:02 | Documentation redacted, git history cleaned via rebase |
| 2026-02-10 18:04 | VPS updated with new webhook secret, control-plane restarted |
| 2026-02-10 18:05 | Force push completed, old history removed |

### Impact
- **Systems Affected**: Stripe webhook endpoint
- **Customers Affected**: None
- **Data Compromised**: No - secret rotated before any exploitation
- **Downtime**: None
- **Financial Impact**: None

### Root Cause
Documentation file included actual environment variable values (including secrets) instead of placeholder values. This was an oversight during the Production Readiness Audit documentation.

### Resolution
1. Immediately rotated Stripe webhook secret in Dashboard
2. Redacted documentation file to use placeholder values
3. Used `git rebase -i` to edit the original commit and replace file content
4. Force-pushed to GitHub to remove leaked secret from history
5. Updated VPS `.env` with new webhook secret
6. Restarted control-plane to pick up new secret

### Lessons Learned
1. Never include actual secret values in documentation - always use placeholders
2. Pre-commit hooks should scan for secret patterns
3. GitGuardian integration is effective for detection

### Follow-up Actions
| Action | Owner | Due Date | Status |
|--------|-------|----------|--------|
| Add pre-commit hook for secret detection | Alexandre | 2026-02-17 | [x] |
| Review all documentation for leaked secrets | Alexandre | 2026-02-12 | [x] |
| Update CLAUDE.md to emphasize no secrets in docs | Claude | 2026-02-10 | [x] |

### Sign-off
**Resolved by**: Alexandre Lopez + Claude  **Date**: 2026-02-10

---

## Incident Response Metrics

### Target vs Actual Response Times

| Severity | Target | Average Actual |
|----------|--------|----------------|
| P1 | 15 min | N/A |
| P2 | 1 hour | N/A |
| P3 | 4 hours | N/A |
| P4 | 24 hours | N/A |

---

## Annual Summary

### 2026

- **Total Incidents**: 1
- **MTTR (Mean Time to Resolve)**: 15 minutes
- **Customer-Impacting**: 0
- **Data Breaches**: 0

---

*This log is confidential and maintained for compliance purposes.*
