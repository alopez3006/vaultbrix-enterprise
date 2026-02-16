/**
 * Users Routes
 * ============
 * Manage users within a project/tenant.
 */

import { Hono } from 'hono';
import '../types/hono';
import { z } from 'zod';
import { usersService } from '../services/users';
import { jwtMiddleware, requireRole, tenantMiddleware } from '../middleware/auth';

export const usersRouter = new Hono();

// All routes require JWT authentication
usersRouter.use('*', jwtMiddleware);
usersRouter.use('*', tenantMiddleware);

// Validation schemas
const inviteUserSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'developer', 'viewer']),
  displayName: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['admin', 'developer', 'viewer']).optional(),
  displayName: z.string().optional(),
  status: z.enum(['active', 'suspended']).optional(),
  metadata: z.record(z.unknown()).optional(),
});

// GET /users - List users in project
usersRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId');
  const status = c.req.query('status');
  const role = c.req.query('role') as any;

  const users = await usersService.listUsers(tenantId, { status, role });

  return c.json({
    success: true,
    users,
    count: users.length,
  });
});

// POST /users/invite - Invite a user
usersRouter.post('/invite', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const payload = c.get('jwtPayload');

  try {
    const body = await c.req.json();
    const data = inviteUserSchema.parse(body);

    const user = await usersService.inviteUser(tenantId, data, payload.sub);

    return c.json({
      success: true,
      user,
      message: `Invitation sent to ${data.email}`,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('already invited')) {
      return c.json({ error: error.message }, 409);
    }
    throw error;
  }
});

// GET /users/:userId - Get user details
usersRouter.get('/:userId', async (c) => {
  const tenantId = c.get('tenantId');
  const userId = c.req.param('userId');

  const user = await usersService.getUser(tenantId, userId);

  if (!user) {
    return c.json({ error: 'User not found' }, 404);
  }

  return c.json({
    success: true,
    user,
  });
});

// PATCH /users/:userId - Update user
usersRouter.patch('/:userId', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const userId = c.req.param('userId');

  try {
    const body = await c.req.json();
    const data = updateUserSchema.parse(body);

    const user = await usersService.updateUser(tenantId, userId, data);

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    return c.json({
      success: true,
      user,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// DELETE /users/:userId - Remove user from project
usersRouter.delete('/:userId', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const userId = c.req.param('userId');

  try {
    const success = await usersService.removeUser(tenantId, userId);

    if (!success) {
      return c.json({ error: 'User not found' }, 404);
    }

    return c.json({
      success: true,
      message: 'User removed from project',
    });
  } catch (error: any) {
    if (error.message?.includes('Cannot remove')) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});

// POST /users/transfer-ownership - Transfer project ownership
usersRouter.post('/transfer-ownership', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const payload = c.get('jwtPayload');

  try {
    const body = await c.req.json();
    const { newOwnerId } = z.object({
      newOwnerId: z.string().uuid(),
    }).parse(body);

    await usersService.transferOwnership(tenantId, payload.sub, newOwnerId);

    return c.json({
      success: true,
      message: 'Ownership transferred successfully',
    });
  } catch (error: any) {
    if (error.message?.includes('not the owner') || error.message?.includes('not found')) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});

// GET /users/count - Get user count
usersRouter.get('/count', async (c) => {
  const tenantId = c.get('tenantId');

  const count = await usersService.getUserCount(tenantId);

  return c.json({
    success: true,
    count,
  });
});
