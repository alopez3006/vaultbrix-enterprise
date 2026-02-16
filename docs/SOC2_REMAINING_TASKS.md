# SOC 2 Remaining Tasks - Implementation Plan

> **Created:** 2026-02-13
> **Last Updated:** 2026-02-13
> **Current Overall Score:** 94%
> **Target:** 95%+ for SOC 2 Type II readiness

## Executive Summary

This document outlines all remaining SOC 2 compliance tasks, prioritized by:
1. **P0 - Critical Blockers** - Must complete before SOC 2 audit
2. **P1 - High Priority** - Required for strong compliance posture
3. **P2 - Medium Priority** - Enhances compliance, not blocking
4. **P3 - Low Priority** - Nice to have, future improvements

---

## P0 - Critical Blockers (Must Complete)

### 1. ~~Access Review Frontend UI (CC6.3)~~ ✅ COMPLETED

**Status:** ✅ COMPLETED (2026-02-13)
**SOC 2 Control:** CC6.3 (Access Removal), CC6.4 (Access Review)

**What was implemented:**
- Full access review dashboard at `/dashboard/access-reviews`
- Campaign management (create, start, complete)
- Review item workflow with decisions (approve/revoke/modify/defer)
- Orphan account detection (90+ days inactive)
- Over-privileged user detection
- UI with Campaigns tab and Detection tab

**Evidence:**
- `frontend/src/app/dashboard/access-reviews/page.tsx` - 745-line UI implementation
- `frontend/src/hooks/useApi.ts` - Access review hooks
- `docs/security/ACCESS_REVIEWS.md` - Full documentation
- `docs/SOC2_COMPLIANCE.md` - Updated CC6.3/CC6.4 status

---

### 2. Penetration Testing (CC7.1)

**Status:** Not started
**Effort:** 1-2 weeks (external vendor)
**SOC 2 Control:** CC7.1 (Vulnerability Detection)

**Why critical:**
- SOC 2 auditors require penetration test evidence
- Validates all security controls work in practice
- Required annually for Type II compliance

**Implementation steps:**
1. **Select vendor** (Options: Cobalt, HackerOne, Bishop Fox)
2. **Define scope:**
   - API endpoints (control-plane)
   - Frontend application
   - Authentication flows
   - Tenant isolation
   - Database access patterns
3. **Schedule test window** (off-peak hours)
4. **Prepare test accounts** with various roles
5. **Execute test** (typically 1-2 weeks)
6. **Remediate findings** (prioritize Critical/High)
7. **Document results** for auditor evidence

**Budget estimate:** $5,000 - $15,000 depending on scope

**Vendor comparison:**
| Vendor | Price Range | Timeline | Notes |
|--------|-------------|----------|-------|
| Cobalt | $10-20K | 2-3 weeks | Crowdsourced, good for APIs |
| HackerOne | $15-30K | 2-4 weeks | Enterprise-grade |
| Synack | $20-40K | 3-4 weeks | Most thorough |
| NCC Group | $15-25K | 2-3 weeks | Swiss-based option |

---

### 3. Capacity Planning Document (A1.2)

**Status:** Not started
**Effort:** 1 day
**SOC 2 Control:** A1.2 (Capacity Planning)

**Implementation steps:**
1. Create `docs/policies/CAPACITY_PLANNING.md`
2. Document current infrastructure:
   - VPS specs (Infomaniak)
   - Database limits
   - Storage quotas
   - Network bandwidth
3. Define scaling triggers:
   - CPU utilization > 80%
   - Memory usage > 85%
   - Disk usage > 75%
   - Response time > 500ms p95
4. Document scaling procedures:
   - Vertical scaling steps
   - Horizontal scaling (when applicable)
   - Database scaling
5. Create capacity monitoring dashboard or alerts

**Template structure:**
```markdown
# Capacity Planning Policy

## Current Infrastructure
## Resource Limits by Tier
## Monitoring & Alerting
## Scaling Triggers
## Scaling Procedures
## Annual Capacity Review
```

---

## P1 - High Priority

### 4. Processing Integrity Improvements (PI1.2, PI1.3)

**Status:** 55% complete (weakest area)
**Effort:** 3-4 days
**SOC 2 Control:** PI1.2 (Processing Completeness), PI1.3 (Processing Timeliness)

**What's missing:**
- Transaction/operation logging
- Processing SLA metrics
- Data quality monitoring

**Implementation:**

**A. Transaction Logging (PI1.2)**
```sql
-- Add to migrations
CREATE TABLE _vaultbrix.operation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id),
  operation_type VARCHAR(50) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id VARCHAR(255),
  status VARCHAR(20) NOT NULL, -- 'started', 'completed', 'failed', 'rolled_back'
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INT,
  input_hash VARCHAR(64),
  output_hash VARCHAR(64),
  error_message TEXT,
  metadata JSONB
);
```

**B. Processing SLA Metrics (PI1.3)**
```typescript
// control-plane/src/services/sla-metrics.ts
export class SLAMetricsService {
  // Track API response times
  async recordApiLatency(endpoint: string, durationMs: number): Promise<void>;

  // Track database query times
  async recordQueryLatency(queryType: string, durationMs: number): Promise<void>;

  // Generate SLA compliance report
  async generateSLAReport(tenantId: string, period: 'day' | 'week' | 'month'): Promise<SLAReport>;
}
```

**C. Data Quality Monitoring**
- Add checksums on critical operations
- Implement data validation hooks
- Create data integrity alerts

---

### 5. Vendor Assessment (CC9.1)

**Status:** Not started
**Effort:** 2-3 days
**SOC 2 Control:** CC9.1 (Vendor Management)

**Implementation:**

1. **Create vendor assessment template:**
   - `docs/policies/VENDOR_ASSESSMENT_TEMPLATE.md`

2. **Assess all vendors:**
   | Vendor | Service | Priority |
   |--------|---------|----------|
   | Infomaniak | VPS, Infrastructure | Critical |
   | Stripe | Payments | Critical |
   | Resend | Email | High |
   | GitHub | Source Control | High |
   | Vercel/Cloudflare | CDN (if used) | Medium |
   | Snipara | AI Context | Medium |

3. **Document SOC 2 / security certifications**

4. **Create vendor register:**
   - `docs/compliance/VENDOR_REGISTER.md`

**Template structure:**
```markdown
# Vendor Assessment: [Vendor Name]

## Basic Information
- Service provided
- Contract dates
- Data processed

## Security Assessment
- SOC 2 certification?
- Data encryption
- Access controls
- Incident response

## GDPR Compliance
- Data processing agreement
- Data location
- Sub-processors

## Risk Rating
- Overall: Low/Medium/High

## Review Schedule
- Annual / Bi-annual
```

---

### 6. Quarterly Access Review Automation (CC6.4)

**Status:** Manual process only
**Effort:** 1-2 days
**SOC 2 Control:** CC6.4 (Access Review)

**Implementation:**
1. Add scheduled job to create quarterly campaigns automatically
2. Send email notifications to reviewers
3. Escalate overdue reviews
4. Generate compliance evidence reports

```typescript
// Add to scheduler.ts
scheduler.addJob('access:quarterly-campaign', '0 0 1 */3 *', async () => {
  // Every quarter on the 1st
  const tenants = await getEnterpriseTenants();
  for (const tenant of tenants) {
    await accessReviewService.createAutoCampaign(tenant.id);
  }
});
```

---

## P2 - Medium Priority

### 7. Security Training Program (CC1.4)

**Status:** Not started
**Effort:** 2-3 days
**SOC 2 Control:** CC1.4 (Commitment to Competence)

**Deliverables:**
- `docs/training/SECURITY_AWARENESS.md` - Training content
- `docs/training/DEVELOPER_SECURITY.md` - Dev-specific training
- Training completion tracking (can be spreadsheet initially)

**Topics to cover:**
- Password security
- Phishing awareness
- Data handling
- Incident reporting
- OWASP Top 10 (for developers)

---

### 8. Code of Conduct (CC1.1)

**Status:** Not started
**Effort:** 1 day
**SOC 2 Control:** CC1.1 (Integrity and Ethical Values)

**Deliverable:**
- `docs/policies/CODE_OF_CONDUCT.md`

**Sections:**
- Expected behavior
- Unacceptable behavior
- Reporting violations
- Consequences
- Scope

---

### 9. Change Management Procedures (CC8.2)

**Status:** Partial (Branch protection exists)
**Effort:** 1 day
**SOC 2 Control:** CC8.2 (Configuration Baseline)

**Deliverables:**
- `docs/policies/CHANGE_MANAGEMENT.md`
- Document current baseline
- Define change categories (standard, normal, emergency)
- Document approval workflows

---

### 10. Monitoring Procedures Documentation (CC4.1)

**Status:** Monitoring exists, procedures not documented
**Effort:** 1 day
**SOC 2 Control:** CC4.1 (Ongoing Monitoring)

**Deliverable:**
- `docs/operations/MONITORING_PROCEDURES.md`

**Content:**
- Alert thresholds
- Escalation paths
- On-call procedures
- Incident classification

---

### 11. DSAR Workflow (P Privacy)

**Status:** Manual process
**Effort:** 2-3 days
**SOC 2 Control:** Privacy (P8.1)

**Implementation:**
- Create DSAR request form/endpoint
- Automate data export
- Track request status
- Document in privacy policy

---

### 12. Brute Force Detection (CC7.2)

**Status:** Not implemented
**Effort:** 1-2 days
**SOC 2 Control:** CC7.2 (Security Monitoring)

**Implementation:**
```typescript
// Add to security-monitoring.ts
async checkBruteForce(email: string, ip: string): Promise<{
  blocked: boolean;
  attempts: number;
  lockoutMinutes?: number;
}> {
  // Check login_attempts table
  // Block after 5 failed attempts in 15 minutes
}
```

---

### 13. Geo-anomaly Detection (CC7.2)

**Status:** Not implemented
**Effort:** 2-3 days
**SOC 2 Control:** CC7.2 (Security Monitoring)

**Implementation:**
- Integrate MaxMind GeoIP
- Track user login locations
- Alert on impossible travel (>1000 km/h)
- Add to security alerts

---

### 14. Recovery Test Email Notifications (A1.2)

**Status:** Not implemented
**Effort:** 0.5 days
**SOC 2 Control:** A1.2 (Recovery Operations)

**Implementation:**
- Add email template for test completion
- Send summary with RTO/RPO results
- Alert on failures

---

## P3 - Low Priority (Future)

### 15. Orphan Account Detection

**Effort:** 1 day
**Implementation:** Add to access review service to detect accounts with no recent activity.

### 16. Access Review Reminders

**Effort:** 0.5 days
**Implementation:** Add email reminders before campaign due date.

### 17. Automated Data Purging

**Effort:** 1-2 days
**Implementation:** Scheduled job to purge expired data per retention policy.

### 18. SIEM Export

**Effort:** 2-3 days
**Implementation:** Export audit logs to external SIEM (enterprise only).

---

## Implementation Timeline

### Week 1 (P0 - Critical)
| Day | Task | Owner |
|-----|------|-------|
| 1-2 | Access Review UI - Dashboard & Campaign List | Frontend |
| 3 | Access Review UI - Campaign Detail & Decisions | Frontend |
| 3 | Capacity Planning Document | DevOps |
| 4-5 | Penetration Test Vendor Selection & Scheduling | Security |

### Week 2 (P1 - High)
| Day | Task | Owner |
|-----|------|-------|
| 1-2 | Processing Integrity - Transaction Logging | Backend |
| 2-3 | Processing Integrity - SLA Metrics | Backend |
| 4 | Vendor Assessment Template | Admin |
| 5 | Vendor Assessments (Critical vendors) | Admin |

### Week 3 (P1/P2)
| Day | Task | Owner |
|-----|------|-------|
| 1 | Quarterly Access Review Automation | Backend |
| 2 | Change Management Procedures | Admin |
| 3 | Monitoring Procedures Documentation | DevOps |
| 4-5 | Security Training Content | Admin |

### Week 4 (P2)
| Day | Task | Owner |
|-----|------|-------|
| 1 | Code of Conduct | Admin |
| 2 | DSAR Workflow Design | Backend |
| 3-4 | Brute Force Detection | Backend |
| 5 | Recovery Test Notifications | Backend |

### Ongoing
- Penetration Test Execution (external, 1-2 weeks)
- Geo-anomaly Detection (after pen test)
- Remaining vendor assessments

---

## Success Metrics

| Metric | Current | Target | Status |
|--------|---------|--------|--------|
| Overall SOC 2 Score | 94% | 95%+ | ⬆️ +6% |
| Security (CC) | 100% | 98% | ✅ Exceeded |
| Availability (A) | 98% | 98% | ✅ Met |
| Processing Integrity (PI) | 55% | 85% | In Progress |
| Confidentiality (C) | 95% | 95% | ✅ Met |
| Privacy (P) | 95% | 98% | In Progress |

---

## Dependencies

| Task | Depends On |
|------|------------|
| ~~Access Review UI~~ | ~~Backend API~~ ✅ Complete |
| Penetration Test | Vendor selection, test accounts |
| Geo-anomaly Detection | MaxMind license |
| SIEM Export | Enterprise customer request |

---

## Budget Summary

| Item | Estimated Cost |
|------|----------------|
| Penetration Test | $10,000 - $20,000 |
| MaxMind GeoIP License | $100/month |
| Security Training Platform | $0 (internal docs) |
| **Total** | ~$12,000 - $22,000 |

---

## Related Documents

- [SOC2_COMPLIANCE.md](./SOC2_COMPLIANCE.md) - Overall tracker
- [SOC2_IMPLEMENTATION_ROADMAP.md](./SOC2_IMPLEMENTATION_ROADMAP.md) - Technical roadmap
- [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) - Security posture
- [INCIDENT_RESPONSE.md](./INCIDENT_RESPONSE.md) - IR procedures
