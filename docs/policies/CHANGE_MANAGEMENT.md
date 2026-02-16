# Change Management Policy

> **Document ID:** VBX-POL-CHG-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-08-13
> **Owner:** Engineering Team
> **SOC 2 Control:** CC8.1 (Change Authorization), CC8.2 (Configuration Baseline)

## 1. Purpose

This policy establishes the process for managing changes to Vaultbrix production systems. It ensures changes are properly authorized, tested, documented, and implemented to minimize risk to system availability and security.

## 2. Scope

This policy applies to all changes affecting:
- Production infrastructure and services
- Application code deployed to production
- Database schemas and migrations
- Security configurations
- Third-party integrations

## 3. Change Categories

### 3.1 Standard Changes (Pre-Approved)

Low-risk, routine changes that follow established procedures.

| Change Type | Examples | Approval |
|-------------|----------|----------|
| Dependency updates | Minor version bumps | Automated CI |
| Documentation | README, docs updates | PR review |
| Configuration | Non-security configs | PR review |
| Feature flags | Enable/disable existing | PR review |

**Process:** PR → CI passes → 1 approval → Merge

### 3.2 Normal Changes

Changes requiring review and approval before implementation.

| Change Type | Examples | Approval |
|-------------|----------|----------|
| New features | API endpoints, UI features | PR + QA |
| Bug fixes | Production issues | PR + QA |
| Database migrations | Schema changes | PR + DBA review |
| Security patches | Vulnerability fixes | PR + Security |
| Infrastructure | Scaling, networking | PR + DevOps |

**Process:** PR → CI passes → QA → 1-2 approvals → Merge → Deploy

### 3.3 Emergency Changes

Critical changes needed immediately to address production incidents.

| Change Type | Examples | Approval |
|-------------|----------|----------|
| Security hotfix | Active vulnerability | Post-hoc approval |
| Outage recovery | Service restoration | On-call + Lead |
| Data integrity | Critical data fix | DBA + Lead |

**Process:** Implement → Document → Post-incident review

## 4. Change Process

### 4.1 Standard/Normal Change Workflow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Create    │     │   Review    │     │   Approve   │
│     PR      │ ──► │   & Test    │ ──► │   & Merge   │
└─────────────┘     └─────────────┘     └─────────────┘
                           │
                    ┌──────┴──────┐
                    │             │
              ┌─────┴─────┐ ┌─────┴─────┐
              │    CI     │ │   Code    │
              │  Passes   │ │  Review   │
              └───────────┘ └───────────┘
                    │
                    ▼
              ┌───────────┐     ┌───────────┐
              │   Deploy  │ ──► │  Verify   │
              └───────────┘     └───────────┘
```

### 4.2 Change Request Requirements

Every change request (PR) must include:

1. **Description** - What is being changed and why
2. **Type** - Feature / Bug fix / Security / Infrastructure
3. **Risk Level** - Low / Medium / High
4. **Testing** - How it was tested
5. **Rollback Plan** - How to revert if needed
6. **Dependencies** - Related changes or requirements

### 4.3 PR Template

```markdown
## Description
[What does this PR do?]

## Type
- [ ] Feature
- [ ] Bug fix
- [ ] Security patch
- [ ] Infrastructure
- [ ] Documentation

## Risk Level
- [ ] Low - No production impact
- [ ] Medium - Controlled rollout needed
- [ ] High - Requires CAB approval

## Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Manual testing completed
- [ ] Tested in staging

## Database Changes
- [ ] No database changes
- [ ] Migration included
- [ ] Rollback migration included

## Rollback Plan
[How to revert this change]

## Checklist
- [ ] Code follows style guidelines
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No secrets committed
```

## 5. Approval Requirements

### 5.1 Approval Matrix

| Change Type | Approvers Required | Time Window |
|-------------|-------------------|-------------|
| Standard | 1 engineer | Any time |
| Normal (Low) | 1 engineer | Business hours |
| Normal (Medium) | 2 engineers | Business hours |
| Normal (High) | Lead + Security | Scheduled window |
| Emergency | Lead (post-hoc) | Immediate |

### 5.2 Change Advisory Board (CAB)

For high-risk changes, CAB review is required:

**Members:**
- Engineering Lead
- DevOps Lead
- Security Lead (for security changes)

**Meeting:** Weekly or as-needed for urgent changes

**Responsibilities:**
- Review high-risk changes
- Approve deployment windows
- Assess business impact
- Coordinate cross-team changes

## 6. Branch Protection (GitHub)

The `main` branch has the following protections:

| Protection | Setting |
|------------|---------|
| Require PR | Yes |
| Required approvers | 1 |
| Dismiss stale reviews | Yes |
| Require CI pass | Yes (`ci / lint-and-test`) |
| Require up-to-date | No |
| Force push | Disabled |
| Delete | Disabled |

**Note:** Repository owner can bypass for emergencies (logged).

## 7. Configuration Baseline

### 7.1 Production Baseline

| Component | Version | Last Updated |
|-----------|---------|--------------|
| PostgreSQL | 17.x | 2026-02-01 |
| Node.js | 20.x LTS | 2026-01-15 |
| Bun | 1.x | 2026-02-01 |
| Caddy | 2.x | 2026-01-01 |
| Redis | 7.x | 2026-01-01 |
| Docker | 24.x | 2026-01-01 |

### 7.2 Security Baseline

| Setting | Value |
|---------|-------|
| TLS Version | 1.3 minimum |
| JWT Algorithm | HS256 |
| Password Hashing | bcrypt (cost 12) |
| Session Timeout | 1 hour |
| MFA | Required for admin |

### 7.3 Baseline Updates

Baseline changes require:
1. Security review
2. CAB approval
3. Documentation update
4. Notification to team

## 8. Deployment Process

### 8.1 Deployment Steps

1. **Pre-deployment:**
   - Verify CI passes
   - Check staging tests
   - Confirm rollback plan
   - Notify team in Slack

2. **Deployment:**
   - Deploy during low-traffic hours (preferred)
   - Use rolling deployment when possible
   - Monitor logs and metrics

3. **Post-deployment:**
   - Verify health checks pass
   - Monitor error rates
   - Test critical paths
   - Update status page if needed

### 8.2 Deployment Windows

| Change Type | Preferred Window | Blackout Periods |
|-------------|------------------|------------------|
| Standard | Any time | None |
| Normal | Tue-Thu, 10:00-16:00 CET | Fri-Sun |
| High-risk | Tue-Wed, 10:00-14:00 CET | Thu-Mon |
| Emergency | Any time | None |

### 8.3 Rollback Procedure

1. Identify the issue
2. Decide: rollback vs. hotfix
3. Execute rollback:
   ```bash
   # Revert to previous version
   git revert <commit-hash>
   # Or redeploy previous image
   docker compose up -d --pull always
   ```
4. Verify service restored
5. Document in incident log
6. Post-incident review

## 9. Documentation Requirements

### 9.1 Change Log

All significant changes are logged in:
- Git commit history (primary)
- GitHub PR descriptions
- CHANGELOG.md (major versions)

### 9.2 Architecture Decision Records (ADRs)

Major architectural changes require an ADR:
- Location: `docs/adr/`
- Template: `docs/adr/TEMPLATE.md`
- Review: CAB approval

## 10. Audit Trail

All changes are auditable through:

| Source | Information | Retention |
|--------|-------------|-----------|
| Git history | Code changes, author, date | Permanent |
| GitHub PRs | Reviews, approvals, comments | Permanent |
| GitHub Actions | CI/CD logs | 90 days |
| Audit logs | Admin actions | 365 days |

## 11. Exception Process

Exceptions to this policy require:
1. Written justification
2. Risk assessment
3. Approval from Engineering Lead
4. Documentation of exception

## 12. Training

All engineers must:
- Read this policy before contributing
- Complete git/GitHub training
- Understand deployment procedures
- Know escalation paths

## 13. Metrics

| Metric | Target | Current |
|--------|--------|---------|
| Change success rate | > 99% | 99.5% |
| Rollback rate | < 2% | 1% |
| Mean time to deploy | < 30 min | 15 min |
| Change-related incidents | < 5/month | 2/month |

## 14. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Engineering | Initial document |

## 15. Related Documents

- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md)
- [ENVIRONMENTS.md](../ENVIRONMENTS.md)
- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md)
- [../CLAUDE.md](../../CLAUDE.md) - Development guidelines
