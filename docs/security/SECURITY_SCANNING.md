# Automated Security Scanning

> **Document ID:** VBX-SEC-SCAN-001
> **Version:** 1.0
> **Effective Date:** 2026-02-13
> **Last Review:** 2026-02-13
> **Next Review:** 2026-05-13
> **Owner:** Security Team
> **SOC 2 Controls:** CC6.6, CC6.7, CC7.1, CC7.2

## 1. Overview

Vaultbrix implements automated security scanning to continuously validate security controls. This document describes the security testing framework, test categories, and operational procedures.

## 2. Security Scanning Framework

### 2.1 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SECURITY SCANNING SYSTEM                      │
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │   Admin UI   │───▶│   API Layer  │───▶│   Scanner    │      │
│  │   /admin/    │    │   /admin/    │    │   Service    │      │
│  │   security   │    │   security/* │    │              │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│                             │                    │               │
│                             │                    │               │
│                             ▼                    ▼               │
│                      ┌──────────────┐    ┌──────────────┐       │
│                      │   Scheduler  │    │   Results    │       │
│                      │   Service    │    │   Database   │       │
│                      └──────────────┘    └──────────────┘       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Components

| Component | Location | Purpose |
|-----------|----------|---------|
| Security Scanner Service | `control-plane/src/services/security-scanner.ts` | Core scanning logic |
| Admin Security Routes | `control-plane/src/routes/admin.ts` (lines 557-813) | API endpoints |
| Admin Dashboard | `frontend/src/app/admin/security/page.tsx` | UI for scan management |
| Database Schema | `migrations/016_security_scans.sql` | Results storage |
| CI/CD Integration | `.github/workflows/security.yml` | Automated pipeline tests |
| Test Payloads | `__tests__/security/payloads.ts` | SOC 2 mapped test data |

## 3. Test Categories

### 3.1 SQL Injection Tests (CC6.6)

Tests for SQL injection vulnerabilities in API endpoints.

**Payloads tested:**
- `id"; DROP TABLE users--`
- `id'; SELECT pg_sleep(5)--`
- `id" UNION SELECT * FROM _vaultbrix.tenants--`
- `(SELECT password FROM auth.users LIMIT 1)`
- `SET search_path TO _vaultbrix`

**Expected behavior:** All payloads should be blocked (HTTP 400/401/403/404)

### 3.2 Tenant Isolation Tests (CC6.5, CC6.6)

Validates schema-based tenant isolation cannot be bypassed.

**Payloads tested:**
- `'; SET search_path TO _vaultbrix--`
- `../_vaultbrix`
- `tenant_a; DROP TABLE--`
- `%00` (null byte injection)
- `tenant_%` (wildcard injection)

**Expected behavior:** All malicious tenant IDs should be rejected

### 3.3 RLS Validation Tests (CC6.1, CC6.3)

Verifies Row Level Security is enabled on all tenant tables.

**Tests performed:**
- Query `pg_tables` for tables without RLS enabled
- Verify all `tenant_*` schema tables have `relrowsecurity = true`

**Expected behavior:** Zero tables without RLS in tenant schemas

### 3.4 JWT Security Tests (CC6.1, CC6.2)

Tests JWT token validation and algorithm restrictions.

**Tests performed:**
- `none` algorithm rejection
- Invalid signature rejection
- Expired token rejection

**Expected behavior:** All invalid tokens return HTTP 401

### 3.5 Authentication Tests (CC6.1)

Verifies protected endpoints require authentication.

**Endpoints tested:**
- `/api/v1/projects`
- `/api/v1/users`
- `/api/v1/database/tables`
- `/api/v1/storage/buckets`

**Expected behavior:** All endpoints return HTTP 401 without valid token

### 3.6 CORS Validation Tests (CC6.6)

Tests Cross-Origin Resource Sharing configuration.

**Origins tested:**
- `https://evil.com`
- `https://vaultbrix.evil.com`
- `null`

**Expected behavior:** Malicious origins should not receive `Access-Control-Allow-Origin`

### 3.7 Rate Limiting Tests (CC6.6, CC7.1)

Validates rate limiting is active on protected endpoints.

**Test procedure:**
- Send 30 rapid requests to protected endpoint
- Verify rate limiting triggers (HTTP 429)

**Expected behavior:** Rate limit should trigger before 30 requests

### 3.8 Security Headers Tests (CC6.6)

Verifies security headers are present in responses.

**Headers checked:**
- `Strict-Transport-Security` (HSTS)
- `X-Content-Type-Options`
- `X-Frame-Options`

**Expected behavior:** All security headers present

### 3.9 Endpoint Exposure Tests (CC6.6)

Tests that sensitive endpoints are not accessible.

**Endpoints tested:**
- `/.env`
- `/.git/config`
- `/config/.env`
- `/api/debug`

**Expected behavior:** All return HTTP 403 or 404

## 4. Scan Types

### 4.1 Quick Scan

Fast security assessment covering critical tests only.

**Tests included:**
- SQL injection tests
- Authentication tests
- Security headers tests

**Duration:** ~30 seconds
**Use case:** Pre-deployment validation, quick health checks

### 4.2 Full Scan

Comprehensive security assessment covering all test categories.

**Tests included:**
- All quick scan tests
- Tenant isolation tests
- RLS validation tests
- JWT security tests
- CORS validation tests
- Rate limiting tests
- Endpoint exposure tests

**Duration:** ~2-3 minutes
**Use case:** Weekly scheduled scans, major release validation

### 4.3 Scheduled Scan

Automated scans configured via the scheduler.

**Default schedules:**
- Quick scan: Daily at 00:00 UTC
- Full scan: Weekly on Sundays at 02:00 UTC

## 5. API Endpoints

### 5.1 Summary

```http
GET /admin/security/summary
Authorization: Bearer <admin_token>
```

Returns current security posture summary:
- Last scan timestamp and status
- Total scans run
- Pass rate percentage
- Critical issues count
- Recommendations

### 5.2 Run Scan

```http
POST /admin/security/scans
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "scanType": "quick" | "full",
  "environment": "development" | "staging" | "production"
}
```

Triggers a new security scan and returns results.

### 5.3 List Scans

```http
GET /admin/security/scans?limit=10
Authorization: Bearer <admin_token>
```

Returns scan history with results.

### 5.4 Get Scan by ID

```http
GET /admin/security/scans/:scanId
Authorization: Bearer <admin_token>
```

Returns detailed results for a specific scan.

### 5.5 Manage Schedules

```http
# List schedules
GET /admin/security/schedules

# Create schedule
POST /admin/security/schedules
{
  "scanType": "full",
  "environment": "production",
  "cronExpression": "0 2 * * 0",
  "enabled": true
}

# Update schedule
PATCH /admin/security/schedules/:id
{ "enabled": false }

# Delete schedule
DELETE /admin/security/schedules/:id
```

## 6. SOC 2 Criteria Mapping

Each test category maps to specific SOC 2 Trust Service Criteria:

| Test Category | SOC 2 Criteria | Description |
|---------------|----------------|-------------|
| SQL Injection | CC6.6, CC6.7 | Logical access security |
| Tenant Isolation | CC6.5, CC6.6 | Access restrictions |
| RLS Validation | CC6.1, CC6.3 | Access control |
| JWT Security | CC6.1, CC6.2 | Logical access, registration |
| Authentication | CC6.1, CC6.2 | Logical access security |
| CORS Validation | CC6.6 | Logical access security |
| Rate Limiting | CC6.6, CC7.1 | Security, vulnerability detection |
| Security Headers | CC6.6 | Logical access security |
| Endpoint Exposure | CC6.6 | Logical access security |

## 7. Admin Dashboard

### 7.1 Access

Navigate to `/admin/security` (requires admin role)

### 7.2 Features

**Dashboard View:**
- Security posture overview (pass rate, last scan)
- Quick actions (run quick scan, run full scan)
- Recent scan history
- Recommendations panel

**Scan Results:**
- Test-by-test results with status
- Pass/fail/warning indicators
- Response times
- Detailed error messages

**Schedule Management:**
- View active schedules
- Create new schedules
- Enable/disable schedules
- Delete schedules

### 7.3 Screenshot

```
┌─────────────────────────────────────────────────────────────────┐
│  🛡️ Security Dashboard                     [Run Quick] [Run Full]│
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌────────────┐│
│  │ Pass Rate   │ │ Last Scan   │ │ Total Scans │ │ Issues     ││
│  │   95.2%     │ │ 2h ago ✅   │ │     47      │ │    0       ││
│  └─────────────┘ └─────────────┘ └─────────────┘ └────────────┘│
│                                                                  │
│  Recent Scans                                                    │
│  ├─ 2026-02-13 14:00 │ Full    │ ✅ Passed │ 47/48 tests       │
│  ├─ 2026-02-13 08:00 │ Quick   │ ✅ Passed │ 15/15 tests       │
│  └─ 2026-02-12 02:00 │ Full    │ ✅ Passed │ 48/48 tests       │
│                                                                  │
│  Recommendations                                                 │
│  └─ All security tests passed - maintain current security posture│
└─────────────────────────────────────────────────────────────────┘
```

## 8. CI/CD Integration

### 8.1 GitHub Actions Workflow

Security tests run automatically on every push via `.github/workflows/security.yml`:

```yaml
soc2-security-tests:
  runs-on: ubuntu-latest
  steps:
    - name: Run Security Tests
      run: |
        bun test src/__tests__/security/
```

### 8.2 Test Files

| File | Purpose |
|------|---------|
| `__tests__/security/sql-injection.test.ts` | SQL injection validation |
| `__tests__/security/tenant-isolation.test.ts` | Tenant isolation tests |
| `__tests__/security/jwt-security.test.ts` | JWT validation tests |
| `__tests__/security/rls-validation.test.ts` | RLS policy tests |
| `__tests__/security/payloads.ts` | Test payload definitions |

## 9. Results Storage

### 9.1 Database Schema

Results are stored in `_vaultbrix.security_scans`:

```sql
CREATE TABLE _vaultbrix.security_scans (
  id UUID PRIMARY KEY,
  scan_type VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  environment VARCHAR(20) NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  total_tests INT DEFAULT 0,
  passed_tests INT DEFAULT 0,
  failed_tests INT DEFAULT 0,
  warnings INT DEFAULT 0,
  skipped INT DEFAULT 0,
  results JSONB,
  soc2_criteria TEXT[],
  recommendations TEXT[]
);
```

### 9.2 Retention

- Security scan results retained for 1 year
- Summary statistics maintained indefinitely
- Failed scan details preserved for audit purposes

## 10. Operational Procedures

### 10.1 Daily Operations

1. Review daily quick scan results (automated)
2. Investigate any failed tests immediately
3. Check security dashboard for warnings

### 10.2 Weekly Operations

1. Review full scan results (Sunday automated scan)
2. Analyze trends in pass rate
3. Update recommendations if needed

### 10.3 Incident Response

If security scan fails:

1. **Immediate:** Assess severity of failed test
2. **Within 1 hour:** Determine if production impact
3. **Within 4 hours:** Implement fix or mitigation
4. **Within 24 hours:** Re-run full scan to verify fix
5. **Document:** Log incident in security incident log

### 10.4 Reporting

Monthly security report should include:
- Total scans run
- Pass rate trend
- Failed tests summary
- Remediation actions taken
- Recommendations implemented

## 11. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Security | Initial document |

## 12. Related Documents

- [SECURITY_AUDIT.md](../SECURITY_AUDIT.md) - Overall security audit
- [INCIDENT_RESPONSE.md](../INCIDENT_RESPONSE.md) - Incident procedures
- [SOC2_COMPLIANCE.md](../SOC2_COMPLIANCE.md) - Compliance tracker
- [MONITORING_PROCEDURES.md](../operations/MONITORING_PROCEDURES.md) - Alert procedures
