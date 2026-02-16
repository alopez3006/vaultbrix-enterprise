# Change Management Policy

**Document ID:** POL-SEC-003
**Version:** 1.1
**Effective Date:** February 15, 2026
**Last Review:** February 15, 2026
**Next Review:** February 15, 2027
**Owner:** Founder / CEO
**Classification:** Internal
**SOC 2 Criteria:** CC8.1

---

## 1. Purpose

This policy establishes a structured approach to managing changes to Vaultbrix's information systems, infrastructure, and applications. It ensures changes are properly planned, tested, approved, and documented to minimize risk and maintain system integrity.

---

## 2. Scope

This policy applies to:
- Production infrastructure changes
- Application code deployments
- Database schema modifications
- Configuration changes
- Security control modifications
- Third-party integrations
- Network changes

---

## 3. Organizational Context

> **Important:** Vaultbrix operates as a solo-founder company with AI assistance.
> See [Organizational Structure & Compensating Controls](ORGANIZATIONAL_STRUCTURE.md) for role mappings.

### 3.1 Solo-Founder Change Management

Traditional multi-person approval workflows are replaced with:

| Traditional Approach | Solo-Founder Implementation |
|---------------------|----------------------------|
| Peer code review | AI code review (Claude Code) |
| Manager approval | Documented self-approval |
| Change Advisory Board | Self-assessment with checklist |
| Segregated roles | Automated CI/CD pipeline |

### 3.2 Compensating Controls for Changes

Every change must have:
1. **AI review** - Claude Code analysis for significant changes
2. **Automated testing** - CI/CD pipeline validation
3. **Documentation** - Written justification and plan
4. **Audit trail** - Git history and deployment logs

---

## 4. Change Categories

### 4.1 Standard Changes

Pre-approved, low-risk changes following established procedures.

| Examples | AI Review | Automated Tests | Documentation |
|----------|-----------|-----------------|---------------|
| Dependency updates (patch) | Optional | Required | Commit message |
| Documentation updates | No | N/A | Commit message |
| UI text changes | Optional | Required | Commit message |
| Log level adjustments | No | Required | Commit message |

### 4.2 Normal Changes

Routine changes requiring review and documentation.

| Examples | AI Review | Automated Tests | Documentation |
|----------|-----------|-----------------|---------------|
| New features | Required | Required | PR description |
| Bug fixes | Recommended | Required | PR description |
| Infrastructure changes | Required | Required | Change request |
| Configuration updates | Recommended | Required | Change request |

### 4.3 Emergency Changes

Urgent changes to restore service or address security issues.

| Examples | AI Review | Tests | Documentation |
|----------|-----------|-------|---------------|
| Security patches (critical) | Post-change | Smoke tests | Within 24h |
| Production outage fixes | Post-change | Basic | Within 24h |
| Data breach response | Post-change | As possible | Within 24h |

---

## 5. Change Request Process

### 5.1 Request Documentation

All non-standard changes must document:
- [ ] Description of change
- [ ] Business justification
- [ ] Risk assessment (self-evaluated)
- [ ] Testing plan
- [ ] Rollback plan
- [ ] Impact analysis

### 5.2 Change Request Template

```markdown
## Change Request

**Title:** [Brief description]
**Date:** [YYYY-MM-DD]
**Category:** [Standard/Normal/Emergency]

### Description
[Detailed description of the change]

### Business Justification
[Why is this change needed?]

### Risk Assessment (Self-Evaluated)
- Risk Level: [Low/Medium/High]
- Potential Impact: [Description]
- Mitigation: [How risks will be managed]

### AI Review Summary
[Summary of AI code review findings - paste from Claude Code]

### Testing Plan
1. [Test step 1]
2. [Test step 2]
3. [Test step 3]

### Rollback Plan
1. [Rollback step 1]
2. [Rollback step 2]

### Implementation Schedule
- Start: [Date/Time]
- Duration: [Estimated time]

### Self-Certification
- [ ] AI review completed (for significant changes)
- [ ] All automated tests pass
- [ ] Rollback plan verified
- [ ] Change is justified
```

---

## 6. Review and Approval (Solo-Founder)

### 6.1 Review Requirements

| Change Type | AI Review | Self-Approval Documentation |
|-------------|-----------|---------------------------|
| Standard | Not required | Commit message |
| Normal | Required | Change request + checklist |
| Emergency | Post-implementation | Incident report within 24h |

### 6.2 AI Review Requirements

AI review (Claude Code) required for:
- Authentication/authorization changes
- Encryption or key management changes
- Network or firewall changes
- Access control modifications
- Database schema changes affecting RLS
- API endpoint changes
- Security-sensitive code

### 6.3 Self-Approval Process

For Normal changes, Founder must:
1. Complete change request template
2. Document AI review findings
3. Verify all tests pass
4. Sign off on the change (dated entry in change log)

**Evidence:** Git commit with documented justification + AI review summary

---

## 7. Implementation

### 7.1 Pre-Implementation Checklist

- [ ] AI review completed (if required)
- [ ] All automated tests pass
- [ ] Rollback plan verified
- [ ] Monitoring alerts configured
- [ ] Change documented

### 7.2 Deployment Pipeline

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│ Development │ ──► │   CI/CD     │ ──► │ Production  │
└─────────────┘     └─────────────┘     └─────────────┘
      │                   │                   │
      ▼                   ▼                   ▼
 AI Code Review      Automated Tests     Smoke Tests
 Local Tests         Security Scan       Monitoring
 Lint/Format         Build Validation    Alerting
```

### 7.3 Automated Gates (Compensating Control)

The CI/CD pipeline enforces:
- All tests must pass
- No security vulnerabilities detected
- Build succeeds
- Linting passes

**These gates cannot be bypassed** - this provides separation of duties equivalent.

---

## 8. Testing Requirements

### 8.1 Required Testing

| Environment | Tests Required |
|-------------|----------------|
| Development | Unit tests, linting |
| CI/CD | Integration tests, security scan |
| Production | Smoke tests, health checks |

### 8.2 Test Coverage

- Minimum 80% code coverage for new code
- All critical paths tested
- Security tests for auth changes
- Performance tests for scale changes

---

## 9. Rollback Procedures

### 9.1 Rollback Triggers

Initiate rollback when:
- Critical functionality broken
- Security vulnerability introduced
- Performance degradation > 20%
- Data integrity issues
- Customer-impacting errors

### 9.2 Rollback Methods

| Change Type | Rollback Method | Time |
|-------------|-----------------|------|
| Code deployment | Revert to previous image | < 5 min |
| Database migration | Run down migration | < 15 min |
| Configuration | Restore previous config | < 5 min |
| Infrastructure | Terraform rollback | < 30 min |

### 9.3 Rollback Documentation

After rollback:
1. Document failure reason
2. Create incident report
3. Update change request with outcome
4. Plan remediation

---

## 10. Code Review (AI-Assisted)

### 10.1 AI Code Review Process

For significant changes:

1. **Submit code to Claude Code**
   - Include context and requirements
   - Request security analysis
   - Ask for architecture review

2. **Document AI findings**
   - Copy key recommendations
   - Address raised concerns
   - Note any overridden suggestions

3. **Include in commit**
   - Add `Co-Authored-By: Claude` when AI contributed
   - Reference AI review in PR description

### 10.2 When AI Review Disagreement Occurs

If Founder overrides AI recommendation:
- Document the reason
- Assess and accept the risk
- Include in change documentation
- Review decision quarterly

### 10.3 Review Criteria

AI reviews evaluate:
- Code quality and standards
- Security considerations
- Test coverage
- Performance impact
- Documentation accuracy

---

## 11. Monitoring and Validation

### 11.1 Post-Deployment Monitoring

| Metric | Threshold | Alert |
|--------|-----------|-------|
| Error rate | > 1% increase | Immediate |
| Response time | > 20% increase | 5 minutes |
| CPU usage | > 80% | 10 minutes |
| Memory usage | > 85% | 10 minutes |
| Failed requests | > 0.5% | Immediate |

### 11.2 Validation Period

Changes are monitored for:
- Standard changes: 1 hour
- Normal changes: 24 hours
- Major changes: 72 hours

---

## 12. Emergency Change Procedure

### 12.1 Emergency Process

1. **Identify** emergency situation
2. **Implement** minimal required change
3. **Verify** issue resolved
4. **Document** within 24 hours
5. **Conduct** self-review of decision

### 12.2 Emergency Contacts

| Resource | Contact | Availability |
|----------|---------|--------------|
| Infomaniak Support | Support portal | 24/7 |
| GitHub Status | status.github.com | 24/7 |
| Stripe Support | Dashboard | Business hours |

### 12.3 Post-Emergency Documentation

Required within 24 hours:
- What happened
- What was changed
- Why emergency process was used
- What tests were skipped
- Remediation of any issues

---

## 13. Compliance

This policy supports:
- **SOC 2 CC8.1:** Change management
- **GDPR Article 32:** Security of processing
- **ISO 27001 A.12.1.2:** Change management

---

## 14. Metrics and Reporting

### 14.1 Key Metrics (Self-Tracked)

- Change success rate
- Mean time to deploy
- Rollback frequency
- Emergency change frequency
- Change-related incidents

### 14.2 Monthly Self-Review

Monthly review of:
- All changes made
- Any rollbacks or failures
- Process improvements needed
- AI review effectiveness

---

## 15. Change Log

Maintain a change log documenting:
- Date of change
- Description
- Category (Standard/Normal/Emergency)
- AI review performed (Y/N)
- Outcome (Success/Rollback)
- Notes

---

## 16. Related Documents

- [Organizational Structure](ORGANIZATIONAL_STRUCTURE.md)
- [Information Security Policy](INFORMATION_SECURITY_POLICY.md)
- [Incident Response Plan](../../INCIDENT_RESPONSE.md)

---

## 17. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Feb 15, 2026 | Founder + AI | Initial release |
| 1.1 | Feb 15, 2026 | Founder + AI | Adapted for solo-founder + AI structure |

---

*This policy is reviewed annually or when significant changes occur.*
