/**
 * Vaultbrix Branch API Routes
 * ===========================
 * RESTful endpoints for database branching feature.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { branchingService } from '../services/branching';
import { projectAccessMiddleware } from '../middleware/auth';

export const branchesRouter = new Hono();

// All routes require authentication and project access
branchesRouter.use('*', projectAccessMiddleware);

// Validation schemas
const createBranchSchema = z.object({
  name: z.string().min(1).max(100),
  parent_branch_id: z.string().uuid().optional(),
  git_ref: z.string().max(200).optional(),
  pr_number: z.number().int().positive().optional(),
  auto_delete: z.boolean().optional(),
  ttl_hours: z.number().int().positive().optional(),
  include_data: z.boolean().optional(),
  metadata: z.record(z.unknown()).optional(),
});

const mergeBranchSchema = z.object({
  target_branch_id: z.string().uuid().optional(),
  delete_after_merge: z.boolean().optional(),
});

// POST /api/v1/projects/:projectId/branches - Create branch
branchesRouter.post('/', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json();
    const data = createBranchSchema.parse(body);

    const branch = await branchingService.createBranch(projectId, data);

    return c.json({ success: true, branch }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('duplicate key')) {
      return c.json({ error: 'Branch name already exists' }, 409);
    }
    throw error;
  }
});

// GET /api/v1/projects/:projectId/branches - List branches
branchesRouter.get('/', async (c) => {
  const projectId = c.req.param('projectId')!;
  const status = c.req.query('status') as any;

  const branches = await branchingService.listBranches(projectId, status);

  return c.json({
    success: true,
    branches,
    count: branches.length,
  });
});

// GET /api/v1/projects/:projectId/branches/:branchId - Get branch
branchesRouter.get('/:branchId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const branchId = c.req.param('branchId')!;

  const branch = await branchingService.getBranch(projectId, branchId);

  if (!branch) {
    return c.json({ error: 'Branch not found' }, 404);
  }

  return c.json({ success: true, branch });
});

// GET /api/v1/projects/:projectId/branches/:branchId/diff - Get diff
branchesRouter.get('/:branchId/diff', async (c) => {
  const projectId = c.req.param('projectId')!;
  const branchId = c.req.param('branchId')!;
  const targetBranchId = c.req.query('target');

  const diff = await branchingService.diffBranches(projectId, branchId, targetBranchId);

  return c.json({ success: true, diff });
});

// POST /api/v1/projects/:projectId/branches/:branchId/merge - Merge branch
branchesRouter.post('/:branchId/merge', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const branchId = c.req.param('branchId')!;
    const body = await c.req.json().catch(() => ({}));
    const data = mergeBranchSchema.parse(body);

    const diff = await branchingService.mergeBranch(projectId, branchId, data);

    return c.json({
      success: true,
      message: 'Branch merged successfully',
      diff,
    });
  } catch (error: any) {
    if (error.message?.includes('breaking changes')) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});

// POST /api/v1/projects/:projectId/branches/:branchId/reset - Reset branch
branchesRouter.post('/:branchId/reset', async (c) => {
  const projectId = c.req.param('projectId')!;
  const branchId = c.req.param('branchId')!;

  try {
    const branch = await branchingService.resetBranch(projectId, branchId);
    return c.json({
      success: true,
      message: 'Branch reset to parent state',
      branch,
    });
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
});

// DELETE /api/v1/projects/:projectId/branches/:branchId - Delete branch
branchesRouter.delete('/:branchId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const branchId = c.req.param('branchId')!;

  const success = await branchingService.deleteBranch(projectId, branchId);

  if (!success) {
    return c.json({ error: 'Branch not found or already deleted' }, 404);
  }

  return c.json({ success: true, message: 'Branch deleted' });
});
