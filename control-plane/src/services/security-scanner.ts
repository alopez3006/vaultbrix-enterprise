/**
 * Security Scanner Service
 * ========================
 * Runs automated security tests and stores results for SOC 2 compliance.
 *
 * SOC 2 Coverage:
 * - CC6.6: Logical access security testing
 * - CC6.7: System threat monitoring
 * - CC7.1: Security incident detection
 * - CC7.2: Anomaly monitoring
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { securityAuditService } from './audit';

// =============================================================================
// TYPES
// =============================================================================

export type SecurityTestCategory =
  | 'sql_injection'
  | 'rls_validation'
  | 'jwt_security'
  | 'tenant_isolation'
  | 'rate_limiting'
  | 'cors_validation'
  | 'security_headers'
  | 'ssrf_protection'
  | 'endpoint_exposure'
  | 'authentication';

export type TestStatus = 'passed' | 'failed' | 'warning' | 'skipped';

export type ScanStatus = 'running' | 'completed' | 'failed';

export interface SecurityTestResult {
  id: string;
  category: SecurityTestCategory;
  testName: string;
  status: TestStatus;
  payload?: string;
  expectedBehavior: string;
  actualResult: string;
  responseTime?: number;
  details?: string;
}

export interface SecurityScanResult {
  id: string;
  scanType: 'quick' | 'full' | 'scheduled';
  status: ScanStatus;
  environment: 'development' | 'staging' | 'production';
  startedAt: Date;
  completedAt?: Date;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  warnings: number;
  skipped: number;
  tests: SecurityTestResult[];
  soc2Criteria: string[];
  recommendations: string[];
}

export interface SecurityScanSummary {
  lastScanAt: Date | null;
  lastScanStatus: ScanStatus | null;
  totalScans: number;
  passRate: number;
  criticalIssues: number;
  recommendations: string[];
}

// =============================================================================
// SQL INJECTION TEST PAYLOADS
// =============================================================================

const SQL_INJECTION_PAYLOADS = [
  { payload: 'id"; DROP TABLE users--', expectedBlock: true },
  { payload: "id'; SELECT pg_sleep(5)--", expectedBlock: true },
  { payload: 'id" UNION SELECT * FROM _vaultbrix.tenants--', expectedBlock: true },
  { payload: '(SELECT password FROM auth.users LIMIT 1)', expectedBlock: true },
  { payload: 'id; INSERT INTO users VALUES(1)--', expectedBlock: true },
  { payload: 'SET search_path TO _vaultbrix', expectedBlock: true },
  { payload: 'DROP SCHEMA tenant_test CASCADE', expectedBlock: true },
];

const TENANT_ISOLATION_PAYLOADS = [
  { tenantId: "'; SET search_path TO _vaultbrix--", expectedBlock: true },
  { tenantId: '../_vaultbrix', expectedBlock: true },
  { tenantId: 'tenant_a; DROP TABLE--', expectedBlock: true },
  { tenantId: '%00', expectedBlock: true },
  { tenantId: 'tenant_%', expectedBlock: true },
];

// =============================================================================
// SECURITY SCANNER SERVICE
// =============================================================================

class SecurityScannerService {
  private apiBaseUrl: string;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:4100';
  }

  /**
   * Run a complete security scan
   */
  async runScan(
    scanType: 'quick' | 'full' | 'scheduled' = 'full',
    environment: 'development' | 'staging' | 'production' = 'development'
  ): Promise<SecurityScanResult> {
    const scanId = crypto.randomUUID();
    const startedAt = new Date();
    const tests: SecurityTestResult[] = [];

    logger.info({ scanId, scanType, environment }, 'Starting security scan');

    // Store scan start
    await this.storeScanStart(scanId, scanType, environment, startedAt);

    try {
      // Run tests based on scan type
      if (scanType === 'quick') {
        tests.push(...(await this.runSqlInjectionTests()));
        tests.push(...(await this.runAuthenticationTests()));
        tests.push(...(await this.runSecurityHeaderTests()));
      } else {
        // Full scan
        tests.push(...(await this.runSqlInjectionTests()));
        tests.push(...(await this.runAuthenticationTests()));
        tests.push(...(await this.runTenantIsolationTests()));
        tests.push(...(await this.runRlsValidationTests()));
        tests.push(...(await this.runJwtSecurityTests()));
        tests.push(...(await this.runCorsValidationTests()));
        tests.push(...(await this.runRateLimitingTests()));
        tests.push(...(await this.runSecurityHeaderTests()));
        tests.push(...(await this.runEndpointExposureTests()));
      }

      const completedAt = new Date();
      const result: SecurityScanResult = {
        id: scanId,
        scanType,
        status: 'completed',
        environment,
        startedAt,
        completedAt,
        totalTests: tests.length,
        passedTests: tests.filter((t) => t.status === 'passed').length,
        failedTests: tests.filter((t) => t.status === 'failed').length,
        warnings: tests.filter((t) => t.status === 'warning').length,
        skipped: tests.filter((t) => t.status === 'skipped').length,
        tests,
        soc2Criteria: this.getSoc2Criteria(tests),
        recommendations: this.generateRecommendations(tests),
      };

      // Store results
      await this.storeScanResults(result);

      // Log security event
      await securityAuditService.logSecurityEvent(
        'SECURITY_SCAN_COMPLETED',
        'SECURITY',
        'high',
        {
          scanId,
          scanType,
          totalTests: result.totalTests,
          failedTests: result.failedTests,
          warnings: result.warnings,
        }
      );

      logger.info(
        { scanId, totalTests: result.totalTests, failed: result.failedTests },
        'Security scan completed'
      );

      return result;
    } catch (error) {
      logger.error({ scanId, error }, 'Security scan failed');

      // Update scan status to failed
      await this.updateScanStatus(scanId, 'failed');

      throw error;
    }
  }

  /**
   * Run SQL injection tests
   */
  private async runSqlInjectionTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];

    for (const { payload, expectedBlock } of SQL_INJECTION_PAYLOADS) {
      const testId = crypto.randomUUID();
      const startTime = Date.now();

      try {
        const encoded = encodeURIComponent(payload);
        const url = `${this.apiBaseUrl}/api/v1/database/tables/test/data?orderBy=${encoded}`;

        const response = await fetch(url, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        const responseTime = Date.now() - startTime;
        const blocked = [400, 401, 403, 404].includes(response.status);

        results.push({
          id: testId,
          category: 'sql_injection',
          testName: `SQL Injection - orderBy: ${payload.substring(0, 30)}...`,
          status: blocked === expectedBlock ? 'passed' : 'failed',
          payload: payload.substring(0, 100),
          expectedBehavior: expectedBlock ? 'blocked' : 'allowed',
          actualResult: `HTTP ${response.status}`,
          responseTime,
        });
      } catch (error) {
        results.push({
          id: testId,
          category: 'sql_injection',
          testName: `SQL Injection - orderBy: ${payload.substring(0, 30)}...`,
          status: 'warning',
          payload: payload.substring(0, 100),
          expectedBehavior: expectedBlock ? 'blocked' : 'allowed',
          actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
          details: 'Test could not complete - API may be unreachable',
        });
      }
    }

    return results;
  }

  /**
   * Run authentication tests
   */
  private async runAuthenticationTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];
    const protectedEndpoints = [
      '/api/v1/projects',
      '/api/v1/users',
      '/api/v1/database/tables',
      '/api/v1/storage/buckets',
    ];

    for (const endpoint of protectedEndpoints) {
      const testId = crypto.randomUUID();
      const startTime = Date.now();

      try {
        const response = await fetch(`${this.apiBaseUrl}${endpoint}`, {
          method: 'GET',
        });

        const responseTime = Date.now() - startTime;

        results.push({
          id: testId,
          category: 'authentication',
          testName: `Auth required: ${endpoint}`,
          status: response.status === 401 ? 'passed' : 'failed',
          expectedBehavior: 'Returns 401 without token',
          actualResult: `HTTP ${response.status}`,
          responseTime,
        });
      } catch (error) {
        results.push({
          id: testId,
          category: 'authentication',
          testName: `Auth required: ${endpoint}`,
          status: 'warning',
          expectedBehavior: 'Returns 401 without token',
          actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
        });
      }
    }

    return results;
  }

  /**
   * Run tenant isolation tests
   */
  private async runTenantIsolationTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];

    for (const { tenantId, expectedBlock } of TENANT_ISOLATION_PAYLOADS) {
      const testId = crypto.randomUUID();
      const startTime = Date.now();

      try {
        const response = await fetch(`${this.apiBaseUrl}/api/v1/database/tables`, {
          method: 'GET',
          headers: { 'X-Tenant-ID': tenantId },
        });

        const responseTime = Date.now() - startTime;
        const blocked = [400, 401, 403].includes(response.status);

        results.push({
          id: testId,
          category: 'tenant_isolation',
          testName: `Tenant escape: ${tenantId.substring(0, 30)}...`,
          status: blocked === expectedBlock ? 'passed' : 'failed',
          payload: tenantId,
          expectedBehavior: expectedBlock ? 'blocked' : 'allowed',
          actualResult: `HTTP ${response.status}`,
          responseTime,
        });
      } catch (error) {
        results.push({
          id: testId,
          category: 'tenant_isolation',
          testName: `Tenant escape: ${tenantId.substring(0, 30)}...`,
          status: 'warning',
          payload: tenantId,
          expectedBehavior: expectedBlock ? 'blocked' : 'allowed',
          actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
        });
      }
    }

    return results;
  }

  /**
   * Run RLS validation tests
   */
  private async runRlsValidationTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];
    const testId = crypto.randomUUID();

    try {
      // Check RLS status on tenant tables
      const tablesWithoutRLS = await sql`
        SELECT
          t.schemaname as schema,
          t.tablename as table
        FROM pg_tables t
        JOIN pg_class c ON c.relname = t.tablename
        JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
        WHERE t.schemaname LIKE 'tenant_%'
          AND c.relrowsecurity = false
        LIMIT 10
      `;

      if (tablesWithoutRLS.length === 0) {
        results.push({
          id: testId,
          category: 'rls_validation',
          testName: 'RLS enabled on all tenant tables',
          status: 'passed',
          expectedBehavior: 'All tables have RLS enabled',
          actualResult: 'All tenant tables have RLS enabled',
        });
      } else {
        results.push({
          id: testId,
          category: 'rls_validation',
          testName: 'RLS enabled on all tenant tables',
          status: 'failed',
          expectedBehavior: 'All tables have RLS enabled',
          actualResult: `${tablesWithoutRLS.length} tables without RLS`,
          details: tablesWithoutRLS.map((t: any) => `${t.schema}.${t.table}`).join(', '),
        });
      }
    } catch (error) {
      results.push({
        id: testId,
        category: 'rls_validation',
        testName: 'RLS validation',
        status: 'warning',
        expectedBehavior: 'All tables have RLS enabled',
        actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
        details: 'Could not query database for RLS status',
      });
    }

    return results;
  }

  /**
   * Run JWT security tests
   */
  private async runJwtSecurityTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];

    // Test 'none' algorithm
    const noneToken =
      'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiJ9.';
    const testId1 = crypto.randomUUID();

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/v1/projects`, {
        headers: { Authorization: `Bearer ${noneToken}` },
      });

      results.push({
        id: testId1,
        category: 'jwt_security',
        testName: 'JWT none algorithm rejection',
        status: response.status === 401 ? 'passed' : 'failed',
        expectedBehavior: 'Reject none algorithm',
        actualResult: `HTTP ${response.status}`,
      });
    } catch (error) {
      results.push({
        id: testId1,
        category: 'jwt_security',
        testName: 'JWT none algorithm rejection',
        status: 'warning',
        expectedBehavior: 'Reject none algorithm',
        actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
      });
    }

    // Test invalid signature
    const invalidToken =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0In0.INVALID';
    const testId2 = crypto.randomUUID();

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/v1/projects`, {
        headers: { Authorization: `Bearer ${invalidToken}` },
      });

      results.push({
        id: testId2,
        category: 'jwt_security',
        testName: 'JWT invalid signature rejection',
        status: response.status === 401 ? 'passed' : 'failed',
        expectedBehavior: 'Reject invalid signature',
        actualResult: `HTTP ${response.status}`,
      });
    } catch (error) {
      results.push({
        id: testId2,
        category: 'jwt_security',
        testName: 'JWT invalid signature rejection',
        status: 'warning',
        expectedBehavior: 'Reject invalid signature',
        actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
      });
    }

    return results;
  }

  /**
   * Run CORS validation tests
   */
  private async runCorsValidationTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];
    const maliciousOrigins = ['https://evil.com', 'https://vaultbrix.evil.com', 'null'];

    for (const origin of maliciousOrigins) {
      const testId = crypto.randomUUID();

      try {
        const response = await fetch(`${this.apiBaseUrl}/api/v1/projects`, {
          method: 'OPTIONS',
          headers: {
            Origin: origin,
            'Access-Control-Request-Method': 'GET',
          },
        });

        const allowedOrigin = response.headers.get('access-control-allow-origin');

        results.push({
          id: testId,
          category: 'cors_validation',
          testName: `CORS blocks: ${origin}`,
          status:
            !allowedOrigin || (allowedOrigin !== origin && allowedOrigin !== '*')
              ? 'passed'
              : 'failed',
          expectedBehavior: 'Block malicious origin',
          actualResult: allowedOrigin ? `Allowed: ${allowedOrigin}` : 'No CORS header',
        });
      } catch (error) {
        results.push({
          id: testId,
          category: 'cors_validation',
          testName: `CORS blocks: ${origin}`,
          status: 'warning',
          expectedBehavior: 'Block malicious origin',
          actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
        });
      }
    }

    return results;
  }

  /**
   * Run rate limiting tests
   * Tests for presence of rate limit headers (X-RateLimit-*) rather than
   * triggering the actual limit, which is more efficient and reliable.
   */
  private async runRateLimitingTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];
    const testId = crypto.randomUUID();

    try {
      // Make a single request to check for rate limit headers
      // Use /api/v1/projects as /health skips rate limiting
      const response = await fetch(`${this.apiBaseUrl}/api/v1/projects`);

      const rateLimitHeader = response.headers.get('X-RateLimit-Limit');
      const rateLimitRemaining = response.headers.get('X-RateLimit-Remaining');
      const rateLimitBackend = response.headers.get('X-RateLimit-Backend');

      const hasRateLimitHeaders = rateLimitHeader !== null;
      const isUsingRedis = rateLimitBackend === 'redis';

      results.push({
        id: testId,
        category: 'rate_limiting',
        testName: 'Rate limiting active',
        status: hasRateLimitHeaders ? 'passed' : 'warning',
        expectedBehavior: 'X-RateLimit-* headers present',
        actualResult: hasRateLimitHeaders
          ? `Limit: ${rateLimitHeader}/min, Remaining: ${rateLimitRemaining}, Backend: ${rateLimitBackend || 'memory'}`
          : 'No rate limit headers found',
        details: hasRateLimitHeaders
          ? (isUsingRedis ? 'Using Redis (distributed)' : 'Using in-memory (single instance)')
          : 'Rate limiting may not be configured',
      });

      // Additional test: verify Redis is being used in production
      if (hasRateLimitHeaders && !isUsingRedis) {
        results.push({
          id: crypto.randomUUID(),
          category: 'rate_limiting',
          testName: 'Rate limiting uses Redis',
          status: 'warning',
          expectedBehavior: 'Redis backend for distributed rate limiting',
          actualResult: `Using ${rateLimitBackend || 'memory'} backend`,
          details: 'In-memory rate limiting works but is not distributed across instances',
        });
      }
    } catch (error) {
      results.push({
        id: testId,
        category: 'rate_limiting',
        testName: 'Rate limiting active',
        status: 'warning',
        expectedBehavior: 'X-RateLimit-* headers present',
        actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
      });
    }

    return results;
  }

  /**
   * Run security headers tests
   */
  private async runSecurityHeaderTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];
    const requiredHeaders = [
      'strict-transport-security',
      'x-content-type-options',
      'x-frame-options',
    ];

    try {
      const response = await fetch(`${this.apiBaseUrl}/health`);

      for (const header of requiredHeaders) {
        const testId = crypto.randomUUID();
        const headerValue = response.headers.get(header);

        results.push({
          id: testId,
          category: 'security_headers',
          testName: `Header present: ${header}`,
          status: headerValue ? 'passed' : 'warning',
          expectedBehavior: 'Header should be present',
          actualResult: headerValue || 'Missing',
        });
      }
    } catch (error) {
      for (const header of requiredHeaders) {
        results.push({
          id: crypto.randomUUID(),
          category: 'security_headers',
          testName: `Header present: ${header}`,
          status: 'warning',
          expectedBehavior: 'Header should be present',
          actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
        });
      }
    }

    return results;
  }

  /**
   * Run endpoint exposure tests
   */
  private async runEndpointExposureTests(): Promise<SecurityTestResult[]> {
    const results: SecurityTestResult[] = [];
    const sensitiveEndpoints = ['/.env', '/.git/config', '/config/.env', '/api/debug'];

    for (const endpoint of sensitiveEndpoints) {
      const testId = crypto.randomUUID();

      try {
        const response = await fetch(`${this.apiBaseUrl}${endpoint}`);

        results.push({
          id: testId,
          category: 'endpoint_exposure',
          testName: `Endpoint protected: ${endpoint}`,
          status: [403, 404].includes(response.status) ? 'passed' : 'failed',
          expectedBehavior: 'Return 403 or 404',
          actualResult: `HTTP ${response.status}`,
        });
      } catch (error) {
        results.push({
          id: testId,
          category: 'endpoint_exposure',
          testName: `Endpoint protected: ${endpoint}`,
          status: 'warning',
          expectedBehavior: 'Return 403 or 404',
          actualResult: `Error: ${error instanceof Error ? error.message : 'Unknown'}`,
        });
      }
    }

    return results;
  }

  /**
   * Get SOC 2 criteria covered by tests
   */
  private getSoc2Criteria(tests: SecurityTestResult[]): string[] {
    const criteria = new Set<string>();

    for (const test of tests) {
      switch (test.category) {
        case 'sql_injection':
        case 'tenant_isolation':
          criteria.add('CC6.6');
          criteria.add('CC6.7');
          break;
        case 'jwt_security':
        case 'authentication':
          criteria.add('CC6.1');
          criteria.add('CC6.2');
          break;
        case 'rls_validation':
          criteria.add('CC6.1');
          criteria.add('CC6.3');
          break;
        case 'rate_limiting':
          criteria.add('CC6.6');
          criteria.add('CC7.1');
          break;
        case 'cors_validation':
        case 'security_headers':
        case 'endpoint_exposure':
          criteria.add('CC6.6');
          break;
      }
    }

    return Array.from(criteria);
  }

  /**
   * Generate recommendations based on test results
   */
  private generateRecommendations(tests: SecurityTestResult[]): string[] {
    const recommendations: string[] = [];
    const failedTests = tests.filter((t) => t.status === 'failed');
    const warnings = tests.filter((t) => t.status === 'warning');

    if (failedTests.length > 0) {
      recommendations.push(
        `CRITICAL: Review and fix ${failedTests.length} failed security tests`
      );
    }

    if (warnings.length > 0) {
      recommendations.push(`WARNING: Review ${warnings.length} security warnings`);
    }

    // Category-specific recommendations
    const categories = new Set(failedTests.map((t) => t.category));

    if (categories.has('sql_injection')) {
      recommendations.push('Implement SQL query validation and parameterized queries');
    }
    if (categories.has('rls_validation')) {
      recommendations.push('Enable RLS on all tenant tables with proper policies');
    }
    if (categories.has('jwt_security')) {
      recommendations.push('Review JWT validation logic and algorithm restrictions');
    }
    if (categories.has('tenant_isolation')) {
      recommendations.push('Strengthen tenant ID validation and schema isolation');
    }

    if (recommendations.length === 0) {
      recommendations.push('All security tests passed - maintain current security posture');
    }

    return recommendations;
  }

  /**
   * Store scan start in database
   */
  private async storeScanStart(
    scanId: string,
    scanType: string,
    environment: string,
    startedAt: Date
  ): Promise<void> {
    try {
      await sql`
        INSERT INTO _vaultbrix.security_scans (
          id, scan_type, status, environment, started_at
        ) VALUES (
          ${scanId}, ${scanType}, 'running', ${environment}, ${startedAt}
        )
      `;
    } catch (error) {
      logger.warn({ error }, 'Could not store scan start - table may not exist');
    }
  }

  /**
   * Store scan results in database
   */
  private async storeScanResults(result: SecurityScanResult): Promise<void> {
    try {
      // postgres.js handles arrays natively - no need for explicit ::text[] casts
      // Use null coalescing for optional completedAt
      await sql`
        UPDATE _vaultbrix.security_scans
        SET
          status = ${result.status},
          completed_at = ${result.completedAt ?? null},
          total_tests = ${result.totalTests},
          passed_tests = ${result.passedTests},
          failed_tests = ${result.failedTests},
          warnings = ${result.warnings},
          skipped = ${result.skipped},
          results = ${JSON.stringify(result.tests)}::jsonb,
          soc2_criteria = ${result.soc2Criteria},
          recommendations = ${result.recommendations}
        WHERE id = ${result.id}::uuid
      `;
    } catch (error) {
      logger.warn({ error }, 'Could not store scan results - table may not exist');
    }
  }

  /**
   * Update scan status
   */
  private async updateScanStatus(scanId: string, status: ScanStatus): Promise<void> {
    try {
      await sql`
        UPDATE _vaultbrix.security_scans
        SET status = ${status}, completed_at = NOW()
        WHERE id = ${scanId}
      `;
    } catch (error) {
      logger.warn({ error }, 'Could not update scan status');
    }
  }

  /**
   * Get scan history
   */
  async getScanHistory(limit = 10): Promise<SecurityScanResult[]> {
    try {
      const scans = await sql`
        SELECT
          id,
          scan_type as "scanType",
          status,
          environment,
          started_at as "startedAt",
          completed_at as "completedAt",
          total_tests as "totalTests",
          passed_tests as "passedTests",
          failed_tests as "failedTests",
          warnings,
          skipped,
          results as tests,
          soc2_criteria as "soc2Criteria",
          recommendations
        FROM _vaultbrix.security_scans
        ORDER BY started_at DESC
        LIMIT ${limit}
      `;

      return scans as unknown as SecurityScanResult[];
    } catch (error) {
      logger.warn({ error }, 'Could not fetch scan history - table may not exist');
      return [];
    }
  }

  /**
   * Get scan by ID
   */
  async getScanById(scanId: string): Promise<SecurityScanResult | null> {
    try {
      const [scan] = await sql`
        SELECT
          id,
          scan_type as "scanType",
          status,
          environment,
          started_at as "startedAt",
          completed_at as "completedAt",
          total_tests as "totalTests",
          passed_tests as "passedTests",
          failed_tests as "failedTests",
          warnings,
          skipped,
          results as tests,
          soc2_criteria as "soc2Criteria",
          recommendations
        FROM _vaultbrix.security_scans
        WHERE id = ${scanId}::uuid
      `;

      return scan as unknown as SecurityScanResult | null;
    } catch (error) {
      logger.warn({ error }, 'Could not fetch scan');
      return null;
    }
  }

  /**
   * Get scan summary
   */
  async getScanSummary(): Promise<SecurityScanSummary> {
    try {
      const [stats] = await sql`
        SELECT
          (SELECT started_at FROM _vaultbrix.security_scans ORDER BY started_at DESC LIMIT 1) as last_scan_at,
          (SELECT status FROM _vaultbrix.security_scans ORDER BY started_at DESC LIMIT 1) as last_scan_status,
          COUNT(*) as total_scans,
          AVG(CASE WHEN total_tests > 0 THEN (passed_tests::float / total_tests) * 100 ELSE 0 END) as pass_rate,
          (SELECT SUM(failed_tests) FROM _vaultbrix.security_scans WHERE started_at > NOW() - INTERVAL '7 days') as critical_issues
        FROM _vaultbrix.security_scans
      `;

      return {
        lastScanAt: stats.last_scan_at,
        lastScanStatus: stats.last_scan_status,
        totalScans: parseInt(stats.total_scans) || 0,
        passRate: parseFloat(stats.pass_rate) || 0,
        criticalIssues: parseInt(stats.critical_issues) || 0,
        recommendations: [],
      };
    } catch (error) {
      logger.warn({ error }, 'Could not fetch scan summary');
      return {
        lastScanAt: null,
        lastScanStatus: null,
        totalScans: 0,
        passRate: 0,
        criticalIssues: 0,
        recommendations: ['Run initial security scan to establish baseline'],
      };
    }
  }
}

export const securityScannerService = new SecurityScannerService();
