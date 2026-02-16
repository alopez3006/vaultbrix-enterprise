/**
 * Vaultbrix Recovery (PITR) API Routes
 * =====================================
 * RESTful endpoints for point-in-time recovery feature.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { pitrService } from '../services/pitr';
import { sql } from '../db/queries';
import { projectAccessMiddleware } from '../middleware/auth';

/**
 * Get tenant plan from database
 */
async function getTenantPlan(projectId: string): Promise<string> {
  const result = await sql`
    SELECT plan FROM _vaultbrix.tenants
    WHERE id = ${projectId}::uuid
  `;
  return result[0]?.plan || 'free';
}

export const recoveryRouter = new Hono();

// All routes require authentication and project access
recoveryRouter.use('*', projectAccessMiddleware);

// Validation schemas
const createRecoveryPointSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  type: z.enum(['auto', 'manual', 'pre_migration', 'pre_merge']).optional(),
  expires_in_hours: z.number().int().positive().optional(),
});

const restoreSchema = z.object({
  target_time: z.string().datetime().optional(),
  recovery_point_id: z.string().uuid().optional(),
  create_branch: z.boolean().optional(),
  branch_name: z.string().min(1).max(100).optional(),
  tables: z.array(z.string()).optional(),
}).refine(
  data => data.target_time || data.recovery_point_id,
  { message: 'Either target_time or recovery_point_id must be provided' }
);

// GET /api/v1/projects/:projectId/recovery/window - Get recovery window
recoveryRouter.get('/window', async (c) => {
  const projectId = c.req.param('projectId')!;

  const [window, plan] = await Promise.all([
    pitrService.getRecoveryWindow(projectId),
    getTenantPlan(projectId),
  ]);

  return c.json({
    success: true,
    window,
    config: pitrService.getPitrConfig(plan),
  });
});

// POST /api/v1/projects/:projectId/recovery/points - Create recovery point
recoveryRouter.post('/points', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json().catch(() => ({}));
    const data = createRecoveryPointSchema.parse(body);

    const point = await pitrService.createRecoveryPoint(projectId, data);

    return c.json({ success: true, recovery_point: point }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// GET /api/v1/projects/:projectId/recovery/points - List recovery points
recoveryRouter.get('/points', async (c) => {
  const projectId = c.req.param('projectId')!;
  const type = c.req.query('type') as any;
  const limit = parseInt(c.req.query('limit') || '50', 10);

  const points = await pitrService.listRecoveryPoints(projectId, { type, limit });

  return c.json({
    success: true,
    recovery_points: points,
    count: points.length,
  });
});

// GET /api/v1/projects/:projectId/recovery/points/:pointId - Get point
recoveryRouter.get('/points/:pointId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const pointId = c.req.param('pointId')!;

  const point = await pitrService.getRecoveryPoint(projectId, pointId);

  if (!point) {
    return c.json({ error: 'Recovery point not found' }, 404);
  }

  return c.json({ success: true, recovery_point: point });
});

// DELETE /api/v1/projects/:projectId/recovery/points/:pointId - Delete point
recoveryRouter.delete('/points/:pointId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const pointId = c.req.param('pointId')!;

  const success = await pitrService.deleteRecoveryPoint(projectId, pointId);

  if (!success) {
    return c.json({ error: 'Recovery point not found or cannot be deleted' }, 404);
  }

  return c.json({ success: true, message: 'Recovery point deleted' });
});

// POST /api/v1/projects/:projectId/recovery/restore - Restore to point
recoveryRouter.post('/restore', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json();
    const options = restoreSchema.parse(body);

    // Convert target_time string to Date if provided
    const restoreOptions = {
      ...options,
      target_time: options.target_time ? new Date(options.target_time) : undefined,
    };

    const result = await pitrService.restoreToPoint(projectId, restoreOptions);

    return c.json({
      success: true,
      message: 'Restore completed successfully',
      result,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('Cannot restore before')) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});
