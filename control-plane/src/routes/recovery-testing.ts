/**
 * Vaultbrix Recovery Testing API Routes (SOC 2 A1.2)
 * ===================================================
 * RESTful endpoints for disaster recovery testing and compliance.
 *
 * SOC 2 Controls:
 * - A1.2: Recovery testing and business continuity
 * - A1.3: Recovery documentation and reporting
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { recoveryTestingService } from '../services/recovery-testing';
import { jwtMiddleware, tenantMiddleware, TenantInfo } from '../middleware/auth';
import { requireFeature } from '../middleware/featureGate';
import type { TestType, TestStatus } from '../services/recovery-testing';

export const recoveryTestingRouter = new Hono();

// All routes require authentication and tenant access
recoveryTestingRouter.use('*', jwtMiddleware);
recoveryTestingRouter.use('*', tenantMiddleware);

// All recovery testing routes require Business+ plan
recoveryTestingRouter.use('*', requireFeature('recovery_testing'));

// Helper to get tenant ID from context
const getTenantId = (c: any): string => {
  const tenant = c.get('tenant') as TenantInfo | undefined;
  if (!tenant?.id) {
    throw new Error('Tenant context not available');
  }
  return tenant.id;
};

// =============================================================================
// RECOVERY TESTS
// =============================================================================

// POST /api/v1/projects/:projectId/recovery/test - Start a recovery test
// Accept both legacy API names and database enum values
const startTestSchema = z.object({
  testType: z.enum([
    // Legacy API names (mapped in service)
    'full_restore', 'partial_restore', 'point_in_time', 'verification_only',
    // Database enum values
    'full', 'partial', 'pitr', 'schema_only',
  ]).default('verification_only'),
  backupId: z.string().uuid().optional(),
});

recoveryTestingRouter.post('/test', async (c) => {
  const projectId = getTenantId(c);
  const jwtPayload = c.get('jwtPayload');
  const triggeredBy = jwtPayload?.sub || 'unknown';

  try {
    const body = await c.req.json().catch(() => ({}));
    const data = startTestSchema.parse(body);

    const test = await recoveryTestingService.startTest({
      tenantId: projectId,
      testType: data.testType, // Service will map to database enum
      backupId: data.backupId,
      triggeredBy,
    });

    return c.json({ success: true, test }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// GET /api/v1/projects/:projectId/recovery/tests - List test results
recoveryTestingRouter.get('/tests', async (c) => {
  const projectId = getTenantId(c);
  const status = c.req.query('status') as TestStatus | undefined;
  const limit = parseInt(c.req.query('limit') || '50', 10);

  const tests = await recoveryTestingService.getTestResults(projectId, {
    status,
    limit: Math.min(limit, 100),
  });

  return c.json({
    success: true,
    tests,
    count: tests.length,
  });
});

// GET /api/v1/projects/:projectId/recovery/tests/:testId - Get test details
recoveryTestingRouter.get('/tests/:testId', async (c) => {
  const testId = c.req.param('testId')!;

  const test = await recoveryTestingService.getTest(testId);

  if (!test) {
    return c.json({ error: 'Test not found' }, 404);
  }

  return c.json({
    success: true,
    test,
  });
});

// GET /api/v1/projects/:projectId/recovery/tests/latest - Get latest test
recoveryTestingRouter.get('/latest', async (c) => {
  const projectId = getTenantId(c);

  const test = await recoveryTestingService.getLatestTest(projectId);

  return c.json({
    success: true,
    test, // May be null if no tests run yet
  });
});

// =============================================================================
// SCHEDULING
// =============================================================================

// GET /api/v1/projects/:projectId/recovery/schedule - Get test schedule
recoveryTestingRouter.get('/schedule', async (c) => {
  const projectId = getTenantId(c);

  const schedule = await recoveryTestingService.getSchedule(projectId);

  return c.json({
    success: true,
    schedule, // May be null if not configured
  });
});

// PUT /api/v1/projects/:projectId/recovery/schedule - Update test schedule
const scheduleSchema = z.object({
  frequency: z.enum(['weekly', 'monthly', 'quarterly']),
  enabled: z.boolean(),
});

recoveryTestingRouter.put('/schedule', async (c) => {
  const projectId = getTenantId(c);

  try {
    const body = await c.req.json();
    const data = scheduleSchema.parse(body);

    const schedule = await recoveryTestingService.updateSchedule({
      tenantId: projectId,
      frequency: data.frequency,
      enabled: data.enabled,
    });

    return c.json({
      success: true,
      schedule,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// =============================================================================
// COMPLIANCE REPORTING
// =============================================================================

// GET /api/v1/projects/:projectId/recovery/compliance-report
// Additional check for compliance reports feature
recoveryTestingRouter.get('/compliance-report', requireFeature('compliance_reports'), async (c) => {
  const projectId = getTenantId(c);
  const startDate = c.req.query('startDate');
  const endDate = c.req.query('endDate');

  const report = await recoveryTestingService.generateComplianceReport(
    projectId,
    startDate ? new Date(startDate) : undefined,
    endDate ? new Date(endDate) : undefined
  );

  return c.json({
    success: true,
    report,
  });
});

// =============================================================================
// RTO/RPO TARGETS
// =============================================================================

// GET /api/v1/projects/:projectId/recovery/targets - Get RTO/RPO targets
recoveryTestingRouter.get('/targets', async (c) => {
  const projectId = getTenantId(c);

  // Get tenant plan
  const { sql } = await import('../db/queries');
  const [tenant] = await sql`
    SELECT plan FROM _vaultbrix.tenants WHERE id = ${projectId}::uuid
  `;

  const plan = tenant?.plan || 'starter';

  return c.json({
    success: true,
    targets: {
      plan,
      rtoTargetSeconds: recoveryTestingService.getRtoTarget(plan),
      rpoTargetSeconds: recoveryTestingService.getRpoTarget(plan),
      testFrequencyDays: recoveryTestingService.getTestFrequency(plan),
      rtoTargetFormatted: formatSeconds(recoveryTestingService.getRtoTarget(plan)),
      rpoTargetFormatted: formatSeconds(recoveryTestingService.getRpoTarget(plan)),
    },
  });
});

/**
 * Format seconds to human-readable string
 */
function formatSeconds(seconds: number): string {
  if (seconds === 0) return 'N/A';
  if (seconds < 60) return `${seconds} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  return `${Math.round(seconds / 86400)} days`;
}
