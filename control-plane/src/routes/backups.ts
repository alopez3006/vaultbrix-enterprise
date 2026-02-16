/**
 * Vaultbrix Backup API Routes
 * ============================
 * RESTful endpoints for backup/restore feature.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { backupService } from '../services/backup';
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

export const backupsRouter = new Hono();

// All routes require authentication and project access
backupsRouter.use('*', projectAccessMiddleware);

// Validation schemas
const createBackupSchema = z.object({
  backup_type: z.enum(['manual', 'scheduled', 'continuous', 'pre_migration']).optional(),
  branch_id: z.string().uuid().optional(),
  include_tables: z.array(z.string()).optional(),
  exclude_tables: z.array(z.string()).optional(),
  retention_hours: z.number().int().positive().optional(),
  compress: z.boolean().optional(),
  encrypt: z.boolean().optional(),
});

const restoreBackupSchema = z.object({
  create_branch: z.boolean().optional(),
  branch_name: z.string().min(1).max(100).optional(),
});

const scheduleSchema = z.object({
  schedule_type: z.enum(['hourly', 'daily', 'weekly', 'custom']).optional(),
  cron_expression: z.string().max(100).optional(),
  retention_hours: z.number().int().positive().optional(),
  enabled: z.boolean().optional(),
});

// POST /api/v1/projects/:projectId/backups - Create backup
backupsRouter.post('/', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json().catch(() => ({}));
    const data = createBackupSchema.parse(body);

    const backup = await backupService.createBackup(projectId, data);

    return c.json({ success: true, backup }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// GET /api/v1/projects/:projectId/backups - List backups
backupsRouter.get('/', async (c) => {
  const projectId = c.req.param('projectId')!;
  const status = c.req.query('status') as any;
  const limit = parseInt(c.req.query('limit') || '50', 10);

  const backups = await backupService.listBackups(projectId, { status, limit });

  return c.json({
    success: true,
    backups,
    count: backups.length,
  });
});

// GET /api/v1/projects/:projectId/backups/:backupId - Get backup
backupsRouter.get('/:backupId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const backupId = c.req.param('backupId')!;

  const backup = await backupService.getBackup(projectId, backupId);

  if (!backup) {
    return c.json({ error: 'Backup not found' }, 404);
  }

  return c.json({ success: true, backup });
});

// POST /api/v1/projects/:projectId/backups/:backupId/restore - Restore backup
backupsRouter.post('/:backupId/restore', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const backupId = c.req.param('backupId')!;
    const body = await c.req.json().catch(() => ({}));
    const data = restoreBackupSchema.parse(body);

    // Convert snake_case to camelCase for service
    const options = {
      createBranch: data.create_branch,
      branchName: data.branch_name,
    };

    const result = await backupService.restoreBackup(projectId, backupId, options);

    return c.json({
      success: true,
      message: 'Backup restored successfully',
      result,
    });
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
});

// DELETE /api/v1/projects/:projectId/backups/:backupId - Delete backup
backupsRouter.delete('/:backupId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const backupId = c.req.param('backupId')!;

  const success = await backupService.deleteBackup(projectId, backupId);

  if (!success) {
    return c.json({ error: 'Backup not found' }, 404);
  }

  return c.json({ success: true, message: 'Backup deleted' });
});

// GET /api/v1/projects/:projectId/backups/schedule - Get schedule
backupsRouter.get('/schedule', async (c) => {
  const projectId = c.req.param('projectId')!;

  const [schedule, plan] = await Promise.all([
    backupService.getSchedule(projectId),
    getTenantPlan(projectId),
  ]);

  return c.json({
    success: true,
    schedule,
    retention_policy: backupService.getRetentionPolicy(plan),
  });
});

// PUT /api/v1/projects/:projectId/backups/schedule - Update schedule
backupsRouter.put('/schedule', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json();
    const data = scheduleSchema.parse(body);

    const schedule = await backupService.upsertSchedule(projectId, data);

    return c.json({ success: true, schedule });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});
