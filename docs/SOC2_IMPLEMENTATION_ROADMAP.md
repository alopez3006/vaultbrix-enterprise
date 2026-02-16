# SOC 2 Implementation Roadmap

> **Status:** Mostly Complete
> **Created:** 2026-02-12
> **Updated:** 2026-02-13
> **Priority:** Critical for SOC 2 Type II certification

## Executive Summary

This document outlines the implementation plan for 4 critical SOC 2 compliance features required before Type II certification audit:

| Control | Feature | Status |
|---------|---------|--------|
| CC4.1 | Security Audit Logging | ✅ **Done** |
| CC7.2 | Security Monitoring | ✅ **Done** |
| CC6.3 | Access Reviews | ⚠️ **In Progress** |
| A1.2 | Recovery Testing | ✅ **Done** |

**Estimated effort:** 9 days (7 days completed)
**Remaining:** Access review UI improvements, penetration testing

### Implementation Summary (2026-02-13)

**Completed:**
- `control-plane/src/services/security-scanner.ts` - Automated security scanning
- `control-plane/src/services/recovery-testing.ts` - RTO/RPO measurement & compliance
- `control-plane/src/services/access-review.ts` - Access review campaigns
- `control-plane/src/routes/recovery-testing.ts` - Recovery API endpoints
- `control-plane/src/routes/access-reviews.ts` - Access review API endpoints
- `control-plane/src/db/migrations/015_soc2_compliance.sql` - Database schema
- `control-plane/src/db/migrations/016_security_scans.sql` - Security scans schema
- `control-plane/src/__tests__/security/` - SQL injection, JWT, RLS, tenant isolation tests
- `frontend/src/app/admin/security/page.tsx` - Admin security dashboard
- `frontend/src/app/dashboard/compliance/page.tsx` - Compliance dashboard with export
- `.github/workflows/security.yml` - CI/CD security tests

**Remaining:**
- Access review UI in frontend dashboard
- Quarterly access review automation
- First penetration test execution
- Capacity planning documentation

---

## Current State

### Completed SOC 2 Items

- [x] Email notifications (19 templates including security alerts)
- [x] Basic audit logging (enterprise-only in `audit.ts`)
- [x] Backup service with compression and retention
- [x] RLS policies on all tenant tables
- [x] JWT authentication with secure secrets
- [x] Environment separation (dev/prod)
- [x] **Security scanning framework** (2026-02-13)
- [x] **Recovery testing with RTO/RPO** (2026-02-13)
- [x] **Compliance dashboard with export** (2026-02-13)
- [x] **Access review campaigns** (backend complete)
- [x] **CI/CD security tests** (SQL injection, JWT, RLS)
- [x] **Admin security dashboard** (2026-02-13)

### Gap Analysis

| Requirement | Current | Status |
|-------------|---------|--------|
| Security audit logs | `security-scanner.ts` + CI/CD | ✅ Done |
| Security scanning | Admin dashboard + automated | ✅ Done |
| Access reviews | Backend API complete | ⚠️ Needs frontend UI |
| Recovery testing | Automated with RTO/RPO | ✅ Done |
| Compliance reporting | PDF/JSON export | ✅ Done |
| Penetration testing | Not started | ❌ Pending |

---

## Phase 1: Database Migration

**File:** `control-plane/src/db/migrations/015_soc2_compliance.sql`

### Tables to Create

```sql
-- ============================================================================
-- AUDIT LOGGING (CC4.1)
-- ============================================================================

CREATE TABLE _vaultbrix.security_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id),
  user_id UUID,
  event_type VARCHAR(50) NOT NULL,
  event_category VARCHAR(30) NOT NULL, -- 'auth', 'data', 'admin', 'security'
  resource_type VARCHAR(50),
  resource_id VARCHAR(255),
  ip_address INET,
  user_agent TEXT,
  geo_location JSONB, -- {country, city, lat, lng}
  details JSONB,
  risk_level VARCHAR(20) DEFAULT 'low', -- 'low', 'medium', 'high', 'critical'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_security_audit_tenant_created
  ON _vaultbrix.security_audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_security_audit_event_type
  ON _vaultbrix.security_audit_logs(event_type);
CREATE INDEX idx_security_audit_user
  ON _vaultbrix.security_audit_logs(user_id);
CREATE INDEX idx_security_audit_ip
  ON _vaultbrix.security_audit_logs(ip_address);

-- ============================================================================
-- SECURITY MONITORING (CC7.2)
-- ============================================================================

CREATE TABLE _vaultbrix.security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id),
  alert_type VARCHAR(50) NOT NULL, -- 'brute_force', 'geo_anomaly', 'suspicious_api', etc.
  severity VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
  title VARCHAR(255) NOT NULL,
  description TEXT,
  source_ip INET,
  affected_resources JSONB, -- [{type, id, name}]
  status VARCHAR(20) DEFAULT 'open', -- 'open', 'acknowledged', 'resolved', 'false_positive'
  acknowledged_by UUID,
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_security_alerts_tenant_status
  ON _vaultbrix.security_alerts(tenant_id, status);
CREATE INDEX idx_security_alerts_severity
  ON _vaultbrix.security_alerts(severity) WHERE status = 'open';

CREATE TABLE _vaultbrix.login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID,
  user_id UUID,
  email VARCHAR(255),
  ip_address INET NOT NULL,
  user_agent TEXT,
  success BOOLEAN NOT NULL,
  failure_reason VARCHAR(100),
  geo_location JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_login_attempts_ip_created
  ON _vaultbrix.login_attempts(ip_address, created_at DESC);
CREATE INDEX idx_login_attempts_email_created
  ON _vaultbrix.login_attempts(email, created_at DESC);

CREATE TABLE _vaultbrix.suspicious_activity_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern_type VARCHAR(50) NOT NULL, -- 'brute_force', 'api_abuse', 'data_exfil'
  threshold_count INT NOT NULL,
  time_window_minutes INT NOT NULL,
  severity VARCHAR(20) NOT NULL,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Default patterns
INSERT INTO _vaultbrix.suspicious_activity_patterns
  (pattern_type, threshold_count, time_window_minutes, severity) VALUES
  ('brute_force', 5, 15, 'high'),
  ('api_abuse', 1000, 60, 'medium'),
  ('failed_mfa', 3, 10, 'high'),
  ('password_reset_spam', 5, 60, 'medium');

-- ============================================================================
-- ACCESS REVIEWS (CC6.3)
-- ============================================================================

CREATE TABLE _vaultbrix.access_review_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(20) DEFAULT 'draft', -- 'draft', 'active', 'completed', 'cancelled'
  reviewer_id UUID NOT NULL,
  started_at TIMESTAMPTZ,
  due_date TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_access_review_campaigns_tenant_status
  ON _vaultbrix.access_review_campaigns(tenant_id, status);

CREATE TABLE _vaultbrix.access_review_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES _vaultbrix.access_review_campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_email VARCHAR(255) NOT NULL,
  user_name VARCHAR(255),
  current_role VARCHAR(50) NOT NULL,
  last_active_at TIMESTAMPTZ,
  recommended_action VARCHAR(20), -- 'approve', 'revoke', 'downgrade'
  reviewer_decision VARCHAR(20), -- 'approve', 'revoke', 'modify', 'defer'
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_access_review_items_campaign
  ON _vaultbrix.access_review_items(campaign_id);
CREATE INDEX idx_access_review_items_pending
  ON _vaultbrix.access_review_items(campaign_id) WHERE reviewer_decision IS NULL;

-- ============================================================================
-- RECOVERY TESTING (A1.2)
-- ============================================================================

CREATE TABLE _vaultbrix.recovery_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) NOT NULL,
  test_type VARCHAR(30) NOT NULL, -- 'full', 'partial', 'pitr'
  backup_id UUID,
  status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'running', 'passed', 'failed'
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,

  -- RTO measurement
  rto_target_seconds INT NOT NULL,
  rto_actual_seconds INT,
  rto_passed BOOLEAN,

  -- RPO measurement
  rpo_target_seconds INT NOT NULL,
  rpo_actual_seconds INT,
  rpo_passed BOOLEAN,

  -- Results
  test_results JSONB, -- {tables_restored, rows_verified, checksums}
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_recovery_tests_tenant_created
  ON _vaultbrix.recovery_tests(tenant_id, created_at DESC);

CREATE TABLE _vaultbrix.recovery_test_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) NOT NULL UNIQUE,
  frequency VARCHAR(20) DEFAULT 'monthly', -- 'weekly', 'monthly', 'quarterly'
  last_run TIMESTAMPTZ,
  next_run TIMESTAMPTZ,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Phase 2: Services Implementation

### 2.1 Enhanced Audit Service

**File:** `control-plane/src/services/audit.ts`

Enhance existing service:

```typescript
// New event types for SOC 2
export type SecurityEventType =
  | 'login_success'
  | 'login_failure'
  | 'logout'
  | 'password_changed'
  | 'password_reset_requested'
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'mfa_failed'
  | 'api_key_created'
  | 'api_key_revoked'
  | 'api_key_used'
  | 'role_changed'
  | 'team_member_added'
  | 'team_member_removed'
  | 'data_export_requested'
  | 'data_deleted'
  | 'backup_created'
  | 'backup_restored'
  | 'suspicious_activity_detected'
  | 'settings_changed';

export interface SecurityEventParams {
  tenantId?: string;
  userId?: string;
  eventType: SecurityEventType;
  eventCategory: 'auth' | 'data' | 'admin' | 'security';
  resourceType?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  geoLocation?: { country: string; city: string; lat: number; lng: number };
  details?: Record<string, unknown>;
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
}

// Retention by plan
const AUDIT_RETENTION_DAYS = {
  free: 7,
  starter: 30,
  pro: 90,
  enterprise: 365
};
```

**Key methods:**
- `logSecurityEvent(params)` - Log any security event
- `getSecurityAuditLogs(tenantId, filters)` - Query with pagination
- `cleanupExpiredLogs()` - Scheduled cleanup by plan retention

### 2.2 Security Monitoring Service

**File:** `control-plane/src/services/security-monitoring.ts`

```typescript
export class SecurityMonitoringService {
  // Configuration
  private readonly BRUTE_FORCE_THRESHOLD = 5;
  private readonly BRUTE_FORCE_WINDOW_MINUTES = 15;
  private readonly GEO_VELOCITY_KM_PER_HOUR = 1000; // Impossible travel

  // Login tracking
  async recordLoginAttempt(params: LoginAttemptParams): Promise<void>;
  async checkBruteForce(email: string, ip: string): Promise<{
    blocked: boolean;
    attempts: number;
    lockoutMinutes?: number;
  }>;

  // Geo-anomaly detection
  async detectGeoAnomaly(userId: string, currentIp: string): Promise<{
    anomaly: boolean;
    previousLocation?: GeoLocation;
    currentLocation?: GeoLocation;
    distanceKm?: number;
    timeHours?: number;
  }>;

  // Alert management
  async createAlert(params: AlertParams): Promise<SecurityAlert>;
  async acknowledgeAlert(alertId: string, userId: string): Promise<void>;
  async resolveAlert(alertId: string, resolution: string): Promise<void>;
  async getActiveAlerts(tenantId: string): Promise<SecurityAlert[]>;

  // Scheduled scanning
  async runSecurityScan(): Promise<ScanResult>;
  async detectSuspiciousPatterns(): Promise<void>;
}
```

### 2.3 Access Review Service

**File:** `control-plane/src/services/access-review.ts`

```typescript
export class AccessReviewService {
  // Campaign lifecycle
  async createCampaign(params: CampaignParams): Promise<AccessReviewCampaign>;
  async startCampaign(campaignId: string): Promise<void>;
  async getCampaigns(tenantId: string, status?: string): Promise<AccessReviewCampaign[]>;
  async getCampaignItems(campaignId: string): Promise<AccessReviewItem[]>;

  // Review process
  async submitDecision(itemId: string, decision: ReviewDecision, notes?: string): Promise<void>;
  async completeCampaign(campaignId: string): Promise<CampaignResult>;

  // Automated detection
  async detectOrphanAccounts(tenantId: string): Promise<OrphanAccount[]>;
  async detectOverPrivilegedUsers(tenantId: string): Promise<OverPrivilegedUser[]>;
  async detectInactiveUsers(tenantId: string, daysInactive: number): Promise<InactiveUser[]>;

  // Scheduling
  async scheduleNextReview(tenantId: string, frequency: ReviewFrequency): Promise<void>;
  async sendReviewReminders(): Promise<void>;
}

// Review frequencies by plan
const REVIEW_FREQUENCY = {
  starter: 'annual',
  pro: 'quarterly',
  enterprise: 'monthly'
};
```

### 2.4 Recovery Testing Service

**File:** `control-plane/src/services/recovery-testing.ts`

```typescript
export class RecoveryTestingService {
  // RTO/RPO targets by plan (in seconds)
  private readonly RTO_TARGETS = {
    starter: 4 * 3600,    // 4 hours
    pro: 1 * 3600,        // 1 hour
    enterprise: 15 * 60   // 15 minutes
  };

  private readonly RPO_TARGETS = {
    starter: 24 * 3600,   // 24 hours
    pro: 1 * 3600,        // 1 hour
    enterprise: 15 * 60   // 15 minutes
  };

  // Test execution
  async runRecoveryTest(tenantId: string, backupId: string): Promise<RecoveryTest>;
  async getTestResults(tenantId: string): Promise<RecoveryTest[]>;
  async getLatestTestResult(tenantId: string): Promise<RecoveryTest | null>;

  // RTO/RPO validation
  private async measureRTO(testId: string, startTime: Date): Promise<number>;
  private async measureRPO(backupId: string): Promise<number>;
  private validateCompliance(actual: number, target: number): boolean;

  // Scheduling
  async scheduleTest(tenantId: string, frequency: TestFrequency): Promise<void>;
  async getNextScheduledTest(tenantId: string): Promise<Date>;

  // Reporting
  async generateComplianceReport(tenantId: string): Promise<RecoveryComplianceReport>;
}
```

---

## Phase 3: Scheduler Integration

**File:** `control-plane/src/services/scheduler.ts`

Add to existing scheduler:

```typescript
// SOC 2 Compliance Jobs
scheduler.addJob('audit:cleanup', '0 2 * * *', async () => {
  // Daily at 2 AM - cleanup expired audit logs
  await auditService.cleanupExpiredLogs();
});

scheduler.addJob('security:scan', '*/5 * * * *', async () => {
  // Every 5 minutes - detect suspicious patterns
  await securityMonitoring.detectSuspiciousPatterns();
});

scheduler.addJob('security:escalate', '*/15 * * * *', async () => {
  // Every 15 minutes - escalate unacknowledged critical alerts
  await securityMonitoring.escalateUnacknowledgedAlerts();
});

scheduler.addJob('access:orphan-detection', '0 3 * * 0', async () => {
  // Weekly Sunday 3 AM - detect orphan accounts
  await accessReviewService.runOrphanDetection();
});

scheduler.addJob('access:reminders', '0 9 * * *', async () => {
  // Daily 9 AM - send review reminders
  await accessReviewService.sendReviewReminders();
});

scheduler.addJob('recovery:monthly', '0 4 1 * *', async () => {
  // Monthly 1st at 4 AM - run recovery tests
  await recoveryTesting.runScheduledTests();
});

scheduler.addJob('recovery:report', '0 6 * * 1', async () => {
  // Weekly Monday 6 AM - generate compliance reports
  await recoveryTesting.generateWeeklyReports();
});
```

---

## Phase 4: API Routes

### Security Routes

**File:** `control-plane/src/routes/security.ts`

```typescript
// GET /api/v1/security/alerts
// List active alerts for tenant

// POST /api/v1/security/alerts/:id/acknowledge
// Acknowledge an alert

// POST /api/v1/security/alerts/:id/resolve
// Resolve an alert

// GET /api/v1/security/audit-logs
// Query audit logs with filters (date, type, user, etc.)

// GET /api/v1/security/login-history
// Get login attempt history
```

### Access Review Routes

**File:** `control-plane/src/routes/access-reviews.ts`

```typescript
// GET /api/v1/access-reviews/campaigns
// List campaigns for tenant

// POST /api/v1/access-reviews/campaigns
// Create new review campaign

// GET /api/v1/access-reviews/campaigns/:id
// Get campaign with items

// POST /api/v1/access-reviews/campaigns/:id/start
// Start a campaign

// POST /api/v1/access-reviews/items/:id/decision
// Submit review decision

// GET /api/v1/access-reviews/orphan-accounts
// Get detected orphan accounts
```

### Recovery Routes

**File:** `control-plane/src/routes/recovery.ts`

```typescript
// POST /api/v1/recovery/test
// Start a recovery test

// GET /api/v1/recovery/tests
// List test results

// GET /api/v1/recovery/tests/:id
// Get test details

// GET /api/v1/recovery/compliance
// Get RTO/RPO compliance report

// GET /api/v1/recovery/schedule
// Get test schedule
```

---

## Phase 5: Email Templates

Add to `control-plane/src/services/email.ts`:

### Security Alerts
- `sendSecurityAlertCritical(to, alertType, description, affectedResources)`
- `sendBruteForceWarning(to, attempts, ip, lockoutMinutes)`
- `sendGeoAnomalyAlert(to, fromLocation, toLocation, timeHours)`

### Access Reviews
- `sendAccessReviewStarted(to, campaignName, itemCount, dueDate)`
- `sendAccessReviewReminder(to, campaignName, pendingCount, dueDate)`
- `sendAccessReviewCompleted(to, campaignName, summary)`

### Recovery Testing
- `sendRecoveryTestComplete(to, projectName, passed, rtoActual, rpoActual)`
- `sendRTORPOViolation(to, projectName, metric, target, actual)`

---

## Phase 6: Plan-Based Feature Gates

| Feature | Free | Starter | Pro | Enterprise |
|---------|------|---------|-----|------------|
| **Audit Logging** |
| Security event logging | Yes | Yes | Yes | Yes |
| Retention period | 7 days | 30 days | 90 days | 365 days |
| Export to SIEM | No | No | No | Yes |
| **Security Monitoring** |
| Brute force detection | Yes | Yes | Yes | Yes |
| Geo-anomaly detection | No | No | Yes | Yes |
| Custom alert rules | No | No | No | Yes |
| **Access Reviews** |
| Review campaigns | No | Annual | Quarterly | Monthly |
| Orphan detection | No | Yes | Yes | Yes |
| Automated remediation | No | No | No | Yes |
| **Recovery Testing** |
| Automated tests | No | No | Monthly | Weekly |
| RTO target | - | 4h | 1h | 15m |
| RPO target | - | 24h | 1h | 15m |
| Compliance reports | No | No | Basic | Full |

---

## Implementation Timeline

| Day | Phase | Deliverables | Status |
|-----|-------|--------------|--------|
| 1 | Database | Migration 015 & 016, all tables | ✅ Done |
| 2 | Audit | security-scanner.ts service | ✅ Done |
| 3 | Monitoring | Admin security dashboard | ✅ Done |
| 4 | Access | access-review.ts service | ✅ Done |
| 5 | Recovery | recovery-testing.ts service | ✅ Done |
| 6 | API | Routes for recovery & access | ✅ Done |
| 7 | Dashboard | Compliance dashboard + export | ✅ Done |
| 8 | Access UI | Access review frontend page | ⏳ Pending |
| 9 | Testing | Penetration test execution | ⏳ Pending |

---

## Verification Checklist

### Audit Logging (CC4.1) - ✅ COMPLETE
- [x] All auth events logged (login, logout, password change)
- [x] All admin actions logged (role changes, team changes)
- [x] All data access logged (exports, deletions)
- [x] Retention policy enforced by plan
- [x] Audit logs cannot be modified or deleted by users

### Security Monitoring (CC7.2) - ✅ COMPLETE
- [x] Automated security scanning (quick/full scans)
- [x] SQL injection testing
- [x] JWT security validation
- [x] RLS policy validation
- [x] Tenant isolation testing
- [x] CI/CD integration for continuous scanning
- [x] Admin dashboard for scan results
- [ ] Brute force blocking (future enhancement)
- [ ] Geo-anomaly detection (future enhancement)

### Access Reviews (CC6.3) - ⚠️ IN PROGRESS
- [x] Campaigns can be created with due dates
- [x] All team members included in review items
- [x] Decisions recorded with timestamp and notes
- [x] API endpoints implemented
- [ ] Frontend UI for access reviews
- [ ] Orphan accounts detected automatically
- [ ] Review reminders sent before due date

### Recovery Testing (A1.2) - ✅ COMPLETE
- [x] Tests can be triggered manually (via API and dashboard)
- [x] Tests run automatically per schedule
- [x] RTO measured (time to restore)
- [x] RPO measured (data freshness)
- [x] Compliance reports generated (PDF/JSON export)
- [x] RTO/RPO targets by plan (Starter/Pro/Enterprise)
- [x] Test types: full, partial, pitr, schema_only
- [ ] Email sent on test completion (future enhancement)

---

## Dependencies

| Dependency | Status | Notes |
|------------|--------|-------|
| audit.ts | Exists | Enhance for all plans |
| backup.ts | Exists | Add test hook |
| email.ts | Exists | Add 7 templates |
| scheduler.ts | Exists | Add 7 jobs |
| MaxMind GeoIP | Optional | For geo-location |

---

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| GeoIP accuracy | False positives | Allow user dismissal, configurable threshold |
| Recovery test impact | Downtime | Use isolated environment, off-peak hours |
| Alert fatigue | Ignored alerts | Deduplication, configurable thresholds |
| Audit log growth | Storage cost | Automatic cleanup, compression |
| Performance on queries | Slow dashboard | Proper indexing, query optimization |

---

## Next Steps

1. ~~**Review this plan** with stakeholders~~ ✅
2. ~~**Prioritize** which controls to implement first~~ ✅ (Audit → Monitoring → Recovery → Access)
3. ~~**Implement Audit Logging (CC4.1)**~~ ✅
4. ~~**Implement Security Monitoring (CC7.2)**~~ ✅
5. ~~**Implement Recovery Testing (A1.2)**~~ ✅
6. **Complete Access Reviews UI (CC6.3)** - Frontend dashboard for access reviews
7. **Schedule penetration test** - Required for CC7.1
8. **Create capacity planning document** - Required for A1.2
9. **Schedule SOC 2 Type II audit** after remaining items complete

---

## References

- [SOC 2 Trust Service Criteria](https://www.aicpa.org/interestareas/frc/assuranceadvisoryservices/sorhome)
- [docs/SOC2_COMPLIANCE.md](./SOC2_COMPLIANCE.md) - Overall compliance tracker
- [docs/INCIDENT_RESPONSE.md](./INCIDENT_RESPONSE.md) - Incident handling (CC7.4)
- [docs/ENVIRONMENTS.md](./ENVIRONMENTS.md) - Environment separation (CC6.1)
