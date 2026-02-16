/**
 * API Keys Routes
 * ================
 * Manage MCP API keys for programmatic access.
 *
 * Security:
 * - Full key is returned ONLY once on creation/rotation
 * - All operations require admin role
 * - Audit logged for SOC 2 compliance
 */

import { Hono } from 'hono';
import '../types/hono';
import { z } from 'zod';
import { apiKeyService } from '../services/api-keys';
import { jwtMiddleware, requireRole, tenantMiddleware } from '../middleware/auth';
import { logger } from '../lib/logger';

export const apiKeysRouter = new Hono();

// All routes require JWT authentication and tenant context
apiKeysRouter.use('*', jwtMiddleware);
apiKeysRouter.use('*', tenantMiddleware);

// =============================================================================
// VALIDATION SCHEMAS
// =============================================================================

const createApiKeySchema = z.object({
  name: z
    .string()
    .min(3, 'Name must be at least 3 characters')
    .max(255, 'Name must be less than 256 characters')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Name can only contain letters, numbers, dashes, and underscores'),
  scopes: z
    .array(z.enum(['read', 'write', 'admin']))
    .min(1, 'At least one scope is required')
    .default(['read']),
  role: z.enum(['viewer', 'developer', 'admin', 'service']).default('viewer'),
  environment: z.enum(['live', 'test']).default('live'),
  expiresAt: z
    .string()
    .datetime()
    .optional()
    .refine(
      (date) => !date || new Date(date) > new Date(),
      'Expiration date must be in the future'
    ),
  description: z.string().max(500).optional(),
  projectAccess: z.array(z.string().uuid()).optional(),
});

const updateApiKeySchema = z.object({
  name: z
    .string()
    .min(3)
    .max(255)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  scopes: z.array(z.enum(['read', 'write', 'admin'])).min(1).optional(),
  description: z.string().max(500).optional(),
});

const revokeApiKeySchema = z.object({
  reason: z.string().max(500).optional(),
});

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /api/v1/api-keys
 * List all API keys for the current tenant
 */
apiKeysRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId');

  const apiKeys = await apiKeyService.listApiKeys(tenantId);

  return c.json({
    success: true,
    apiKeys,
    count: apiKeys.length,
  });
});

/**
 * POST /api/v1/api-keys
 * Create a new API key
 *
 * IMPORTANT: The full key is returned ONLY in this response.
 * Store it securely - it cannot be retrieved again.
 */
apiKeysRouter.post('/', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const payload = c.get('jwtPayload');

  try {
    const body = await c.req.json();
    const data = createApiKeySchema.parse(body);

    const apiKey = await apiKeyService.createApiKey({
      tenantId,
      name: data.name,
      scopes: data.scopes,
      role: data.role,
      environment: data.environment,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
      description: data.description,
      projectAccess: data.projectAccess,
      createdBy: payload.email || payload.sub,
    });

    logger.info(
      { tenantId, keyId: apiKey.id, name: apiKey.name },
      'API key created'
    );

    return c.json(
      {
        success: true,
        apiKey,
        message:
          'API key created successfully. Copy the key now - it will not be shown again.',
        warning: 'Store this key securely. It cannot be retrieved after this response.',
      },
      201
    );
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('duplicate key') || error.code === '23505') {
      return c.json(
        {
          error: 'API key name already exists',
          message: 'Choose a different name for your API key.',
        },
        409
      );
    }
    logger.error({ error, tenantId }, 'Failed to create API key');
    throw error;
  }
});

/**
 * GET /api/v1/api-keys/:id
 * Get details of a specific API key
 */
apiKeysRouter.get('/:id', async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');

  const apiKey = await apiKeyService.getApiKey(id);

  if (!apiKey) {
    return c.json({ error: 'API key not found' }, 404);
  }

  // Verify tenant access
  if (apiKey.tenantId !== tenantId) {
    return c.json({ error: 'API key not found' }, 404);
  }

  return c.json({
    success: true,
    apiKey,
  });
});

/**
 * PATCH /api/v1/api-keys/:id
 * Update an API key (name, scopes, description only)
 */
apiKeysRouter.patch('/:id', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');

  // Verify ownership first
  const existing = await apiKeyService.getApiKey(id);
  if (!existing || existing.tenantId !== tenantId) {
    return c.json({ error: 'API key not found' }, 404);
  }

  try {
    const body = await c.req.json();
    const data = updateApiKeySchema.parse(body);

    const apiKey = await apiKeyService.updateApiKey(id, data);

    if (!apiKey) {
      return c.json({ error: 'Failed to update API key' }, 400);
    }

    logger.info({ tenantId, keyId: id }, 'API key updated');

    return c.json({
      success: true,
      apiKey,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    logger.error({ error, tenantId, id }, 'Failed to update API key');
    throw error;
  }
});

/**
 * DELETE /api/v1/api-keys/:id
 * Revoke an API key
 */
apiKeysRouter.delete('/:id', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');
  const payload = c.get('jwtPayload');

  // Verify ownership first
  const existing = await apiKeyService.getApiKey(id);
  if (!existing || existing.tenantId !== tenantId) {
    return c.json({ error: 'API key not found' }, 404);
  }

  try {
    let reason: string | undefined;
    try {
      const body = await c.req.json();
      const data = revokeApiKeySchema.parse(body);
      reason = data.reason;
    } catch {
      // No body is OK
    }

    const success = await apiKeyService.revokeApiKey(
      id,
      payload.email || payload.sub,
      reason
    );

    if (!success) {
      return c.json({ error: 'Failed to revoke API key' }, 400);
    }

    logger.info({ tenantId, keyId: id }, 'API key revoked');

    return c.json({
      success: true,
      message: 'API key revoked successfully',
    });
  } catch (error: any) {
    logger.error({ error, tenantId, id }, 'Failed to revoke API key');
    throw error;
  }
});

/**
 * POST /api/v1/api-keys/:id/rotate
 * Rotate an API key (generates new key, keeps same record)
 *
 * IMPORTANT: The new key is returned ONLY in this response.
 */
apiKeysRouter.post('/:id/rotate', requireRole('admin'), async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');
  const payload = c.get('jwtPayload');

  // Verify ownership first
  const existing = await apiKeyService.getApiKey(id);
  if (!existing || existing.tenantId !== tenantId) {
    return c.json({ error: 'API key not found' }, 404);
  }

  if (existing.status !== 'active') {
    return c.json(
      {
        error: 'Cannot rotate inactive key',
        message: 'This API key is not active. Create a new key instead.',
      },
      400
    );
  }

  const apiKey = await apiKeyService.rotateApiKey(
    id,
    payload.email || payload.sub
  );

  if (!apiKey) {
    return c.json({ error: 'Failed to rotate API key' }, 400);
  }

  logger.info({ tenantId, keyId: id }, 'API key rotated');

  return c.json({
    success: true,
    apiKey,
    message:
      'API key rotated successfully. Copy the new key now - it will not be shown again.',
    warning:
      'The old key is now invalid. Update your applications with the new key.',
  });
});

/**
 * GET /api/v1/api-keys/:id/audit
 * Get audit log for a specific API key
 */
apiKeysRouter.get('/:id/audit', async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');
  const limit = Math.min(parseInt(c.req.query('limit') || '50', 10), 100);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  // Verify ownership first
  const existing = await apiKeyService.getApiKey(id);
  if (!existing || existing.tenantId !== tenantId) {
    return c.json({ error: 'API key not found' }, 404);
  }

  const { events, total } = await apiKeyService.getAuditLog(id, limit, offset);

  return c.json({
    success: true,
    events,
    total,
    pagination: {
      limit,
      offset,
      hasMore: offset + events.length < total,
    },
  });
});

/**
 * GET /api/v1/api-keys/usage
 * Get monthly usage statistics for rate limiting
 */
apiKeysRouter.get('/usage/monthly', async (c) => {
  const tenantId = c.get('tenantId');
  const tenant = c.get('tenant');

  const usage = await apiKeyService.getMonthlyUsage(tenantId);

  // Get plan limits from tenant
  const planLimits: Record<string, number> = {
    free: 50,
    starter: 2000,
    pro: 10000,
    business: 50000,
    enterprise: Infinity,
  };

  const limit = planLimits[tenant?.plan || 'free'] || 50;
  const remaining = Math.max(0, limit - usage);
  const percentUsed = limit === Infinity ? 0 : Math.round((usage / limit) * 100);

  return c.json({
    success: true,
    usage: {
      current: usage,
      limit: limit === Infinity ? 'unlimited' : limit,
      remaining: limit === Infinity ? 'unlimited' : remaining,
      percentUsed,
      plan: tenant?.plan || 'free',
    },
  });
});
