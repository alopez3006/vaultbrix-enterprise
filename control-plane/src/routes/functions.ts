/**
 * Edge Functions Routes
 * =====================
 * Deploy and manage serverless edge functions.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { functionsService } from '../services/functions';
import { jwtMiddleware, tenantMiddleware } from '../middleware/auth';

export const functionsRouter = new Hono();

// All routes require JWT authentication
functionsRouter.use('*', jwtMiddleware);
functionsRouter.use('*', tenantMiddleware);

// Validation schemas
const deployFunctionSchema = z.object({
  name: z.string().min(1).max(63),
  entrypoint: z.string().optional().default('index.ts'),
  importMapPath: z.string().optional(),
  verifyJwt: z.boolean().optional().default(true),
  files: z.array(z.object({
    name: z.string(),
    content: z.string(),
  })).min(1),
  envVars: z.record(z.string()).optional(),
});

const updateFunctionSchema = z.object({
  verifyJwt: z.boolean().optional(),
  status: z.enum(['active', 'disabled']).optional(),
  envVars: z.record(z.string()).optional(),
});

// GET /functions - List all functions
functionsRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId');

  const functions = await functionsService.listFunctions(tenantId);

  return c.json({
    success: true,
    functions,
    count: functions.length,
  });
});

// POST /functions - Deploy a new function
functionsRouter.post('/', async (c) => {
  const tenantId = c.get('tenantId');
  const jwtPayload = c.get('jwtPayload');
  const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || undefined;

  try {
    const body = await c.req.json();
    const data = deployFunctionSchema.parse(body);

    const func = await functionsService.deployFunction(tenantId, data);

    // SOC 2 CC7.2: Log deployment for audit trail
    await functionsService.logAudit({
      functionId: func.id,
      tenantId,
      action: 'deploy',
      actorId: jwtPayload?.email || jwtPayload?.sub || 'unknown',
      actorIp: clientIp,
      functionName: func.name,
      functionVersion: func.version,
      status: 'success',
      details: {
        entrypoint: data.entrypoint,
        verifyJwt: data.verifyJwt,
        fileCount: data.files.length,
      },
    });

    return c.json({
      success: true,
      function: func,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('Maximum')) {
      return c.json({ error: error.message }, 409);
    }
    throw error;
  }
});

// GET /functions/:functionId - Get function details
functionsRouter.get('/:functionId', async (c) => {
  const tenantId = c.get('tenantId');
  const functionId = c.req.param('functionId');

  const func = await functionsService.getFunction(tenantId, functionId);

  if (!func) {
    return c.json({ error: 'Function not found' }, 404);
  }

  return c.json({
    success: true,
    function: func,
  });
});

// GET /functions/by-slug/:slug - Get function by slug
functionsRouter.get('/by-slug/:slug', async (c) => {
  const tenantId = c.get('tenantId');
  const slug = c.req.param('slug');

  const func = await functionsService.getFunctionBySlug(tenantId, slug);

  if (!func) {
    return c.json({ error: 'Function not found' }, 404);
  }

  return c.json({
    success: true,
    function: func,
  });
});

// PATCH /functions/:functionId - Update function settings
functionsRouter.patch('/:functionId', async (c) => {
  const tenantId = c.get('tenantId');
  const functionId = c.req.param('functionId');
  const jwtPayload = c.get('jwtPayload');
  const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || undefined;

  try {
    const body = await c.req.json();
    const data = updateFunctionSchema.parse(body);

    const func = await functionsService.updateFunction(tenantId, functionId, data);

    if (!func) {
      return c.json({ error: 'Function not found' }, 404);
    }

    // SOC 2 CC7.2: Log update for audit trail
    const action = data.envVars ? 'env_update' : 'update';
    await functionsService.logAudit({
      functionId,
      tenantId,
      action,
      actorId: jwtPayload?.email || jwtPayload?.sub || 'unknown',
      actorIp: clientIp,
      functionName: func.name,
      functionVersion: func.version,
      status: 'success',
      details: {
        changes: Object.keys(data),
        newStatus: data.status,
        verifyJwtChanged: data.verifyJwt !== undefined,
      },
    });

    return c.json({
      success: true,
      function: func,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// DELETE /functions/:functionId - Delete a function
functionsRouter.delete('/:functionId', async (c) => {
  const tenantId = c.get('tenantId');
  const functionId = c.req.param('functionId');
  const jwtPayload = c.get('jwtPayload');
  const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || undefined;

  // Get function details before deletion for audit log
  const func = await functionsService.getFunction(tenantId, functionId);
  if (!func) {
    return c.json({ error: 'Function not found' }, 404);
  }

  const success = await functionsService.deleteFunction(tenantId, functionId);

  if (success) {
    // SOC 2 CC7.2: Log deletion for audit trail
    await functionsService.logAudit({
      functionId,
      tenantId,
      action: 'delete',
      actorId: jwtPayload?.email || jwtPayload?.sub || 'unknown',
      actorIp: clientIp,
      functionName: func.name,
      functionVersion: func.version,
      status: 'success',
      details: {
        finalVersion: func.version,
        totalInvocations: func.invocationCount,
      },
    });
  }

  return c.json({
    success: true,
    message: 'Function deleted',
  });
});

// GET /functions/:functionId/versions - Get function versions
functionsRouter.get('/:functionId/versions', async (c) => {
  const tenantId = c.get('tenantId');
  const functionId = c.req.param('functionId');

  const versions = await functionsService.getVersions(tenantId, functionId);

  return c.json({
    success: true,
    versions,
  });
});

// POST /functions/:functionId/rollback - Rollback to a previous version
functionsRouter.post('/:functionId/rollback', async (c) => {
  const tenantId = c.get('tenantId');
  const functionId = c.req.param('functionId');
  const jwtPayload = c.get('jwtPayload');
  const clientIp = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || undefined;

  try {
    const body = await c.req.json();
    const { version } = z.object({
      version: z.number().int().positive(),
    }).parse(body);

    // Get current version before rollback for audit
    const currentFunc = await functionsService.getFunction(tenantId, functionId);
    const previousVersion = currentFunc?.version || 0;

    const func = await functionsService.rollbackToVersion(tenantId, functionId, version);

    if (!func) {
      return c.json({ error: 'Function not found' }, 404);
    }

    // SOC 2 CC7.2: Log rollback for audit trail
    await functionsService.logAudit({
      functionId,
      tenantId,
      action: 'rollback',
      actorId: jwtPayload?.email || jwtPayload?.sub || 'unknown',
      actorIp: clientIp,
      functionName: func.name,
      functionVersion: version,
      status: 'success',
      details: {
        previousVersion,
        targetVersion: version,
      },
    });

    return c.json({
      success: true,
      function: func,
      message: `Rolled back to version ${version}`,
    });
  } catch (error: any) {
    if (error.message?.includes('not found')) {
      return c.json({ error: error.message }, 404);
    }
    throw error;
  }
});

// GET /functions/:functionId/logs - Get invocation logs
functionsRouter.get('/:functionId/logs', async (c) => {
  const tenantId = c.get('tenantId');
  const functionId = c.req.param('functionId');
  const limit = parseInt(c.req.query('limit') || '100', 10);

  const invocations = await functionsService.getInvocations(tenantId, functionId, limit);

  return c.json({
    success: true,
    invocations,
  });
});

// GET /functions/:functionId/env - Get environment variables
functionsRouter.get('/:functionId/env', async (c) => {
  const functionId = c.req.param('functionId');

  const envVars = await functionsService.getEnvVars(functionId);

  // Mask sensitive values
  const maskedVars: Record<string, string> = {};
  for (const [key, value] of Object.entries(envVars)) {
    maskedVars[key] = value.length > 4
      ? value.slice(0, 2) + '***' + value.slice(-2)
      : '****';
  }

  return c.json({
    success: true,
    envVars: maskedVars,
    count: Object.keys(envVars).length,
  });
});
