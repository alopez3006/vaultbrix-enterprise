/**
 * IP Restrictions Routes
 * ======================
 * Endpoints for managing platform blacklist and per-tenant whitelist.
 *
 * Tenant Routes (Business+ plan):
 *   GET    /api/v1/projects/:projectId/ip-restrictions
 *   POST   /api/v1/projects/:projectId/ip-restrictions
 *   DELETE /api/v1/projects/:projectId/ip-restrictions/:id
 *   PATCH  /api/v1/projects/:projectId/ip-restrictions/settings
 *   GET    /api/v1/projects/:projectId/ip-restrictions/logs
 *
 * Admin Routes (Super admin only):
 *   GET    /api/v1/admin/ip-blacklist
 *   POST   /api/v1/admin/ip-blacklist
 *   DELETE /api/v1/admin/ip-blacklist/:id
 *   GET    /api/v1/admin/ip-blacklist/logs
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { ipRestrictionsService } from '../services/ip-restrictions';
import { flexibleAuthMiddleware, requireSuperAdmin, TenantInfo, VaultbrixJWTPayload } from '../middleware/auth';
import { getClientIP } from '../middleware/ipRestrictions';
import { getPlanFeatures } from '../config/enterprise';
import { logger } from '../lib/logger';

// =============================================================================
// VALIDATION SCHEMAS
// =============================================================================

const addWhitelistSchema = z.object({
  cidr: z.string().min(1).max(50),
  label: z.string().max(255).optional(),
  description: z.string().max(1000).optional(),
});

const updateSettingsSchema = z.object({
  enabled: z.boolean(),
});

const addBlacklistSchema = z.object({
  cidr: z.string().min(1).max(50),
  reason: z.string().min(1).max(500),
  source: z.enum(['manual', 'automated', 'threat_intel', 'abuse_report']).optional(),
  threatType: z.string().max(50).optional(),
  expiresAt: z.string().datetime().optional(),
});

// =============================================================================
// TENANT WHITELIST ROUTES (Business+ feature)
// =============================================================================

export const ipRestrictionsRouter = new Hono();

/**
 * Feature gate middleware - checks if tenant plan allows IP whitelisting
 */
async function requireIPWhitelisting(c: any, next: any) {
  const tenant = c.get('tenant') as TenantInfo | undefined;

  if (!tenant) {
    return c.json({ error: 'Tenant context required' }, 400);
  }

  const features = getPlanFeatures(tenant.plan || 'free');
  if (!features.ip_allowlisting) {
    return c.json({
      error: 'Feature not available',
      code: 'UPGRADE_REQUIRED',
      message: 'IP whitelisting requires Business plan or higher.',
      upgradeUrl: '/settings/billing',
    }, 403);
  }

  await next();
}

// GET /ip-restrictions - List whitelist entries and settings
ipRestrictionsRouter.get('/', requireIPWhitelisting, async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const clientIP = getClientIP(c);

  try {
    const [entries, settings] = await Promise.all([
      ipRestrictionsService.listWhitelist(tenant.id),
      ipRestrictionsService.getWhitelistSettings(tenant.id),
    ]);

    return c.json({
      success: true,
      enabled: settings.enabled,
      mode: settings.mode,
      entries,
      count: entries.length,
      currentIP: clientIP,
    });
  } catch (error) {
    logger.error({ error, tenantId: tenant.id }, 'Failed to list whitelist');
    return c.json({ error: 'Failed to load IP restrictions' }, 500);
  }
});

// POST /ip-restrictions - Add whitelist entry
ipRestrictionsRouter.post('/', requireIPWhitelisting, async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  try {
    const body = await c.req.json();
    const data = addWhitelistSchema.parse(body);

    const entry = await ipRestrictionsService.addToWhitelist({
      tenantId: tenant.id,
      cidr: data.cidr,
      label: data.label,
      description: data.description,
      createdBy: jwtPayload.email,
    });

    return c.json({ success: true, entry }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('Invalid CIDR')) {
      return c.json({
        error: 'Invalid IP/CIDR format',
        message: error.message,
        hint: 'Use format: 192.168.1.1 (single IP) or 192.168.1.0/24 (CIDR range)',
      }, 400);
    }
    logger.error({ error, tenantId: tenant.id }, 'Failed to add whitelist entry');
    return c.json({ error: 'Failed to add IP to whitelist' }, 500);
  }
});

// DELETE /ip-restrictions/:id - Remove whitelist entry
ipRestrictionsRouter.delete('/:id', requireIPWhitelisting, async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;
  const id = c.req.param('id');

  try {
    await ipRestrictionsService.removeFromWhitelist(tenant.id, id, jwtPayload.email);
    return c.json({ success: true, message: 'IP removed from whitelist' });
  } catch (error) {
    logger.error({ error, tenantId: tenant.id, id }, 'Failed to remove whitelist entry');
    return c.json({ error: 'Failed to remove IP from whitelist' }, 500);
  }
});

// PATCH /ip-restrictions/settings - Update whitelist settings
ipRestrictionsRouter.patch('/settings', requireIPWhitelisting, async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  try {
    const body = await c.req.json();
    const data = updateSettingsSchema.parse(body);

    // Check if enabling and no rules exist
    if (data.enabled) {
      const entries = await ipRestrictionsService.listWhitelist(tenant.id);
      if (entries.length === 0) {
        return c.json({
          error: 'Cannot enable whitelist',
          message: 'Add at least one IP address before enabling the whitelist.',
          hint: 'Without any whitelisted IPs, all access would be blocked.',
        }, 400);
      }
    }

    await ipRestrictionsService.setWhitelistEnabled(tenant.id, data.enabled, jwtPayload.email);

    return c.json({
      success: true,
      enabled: data.enabled,
      message: data.enabled ? 'IP whitelist enabled' : 'IP whitelist disabled',
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    logger.error({ error, tenantId: tenant.id }, 'Failed to update whitelist settings');
    return c.json({ error: 'Failed to update settings' }, 500);
  }
});

// GET /ip-restrictions/logs - Get access logs
ipRestrictionsRouter.get('/logs', requireIPWhitelisting, async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const action = c.req.query('action') as any;
  const limit = Math.min(parseInt(c.req.query('limit') || '100', 10), 1000);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  try {
    const result = await ipRestrictionsService.getAccessLogs(tenant.id, {
      action,
      limit,
      offset,
    });

    return c.json({
      success: true,
      ...result,
      pagination: { limit, offset },
    });
  } catch (error) {
    logger.error({ error, tenantId: tenant.id }, 'Failed to get access logs');
    return c.json({ error: 'Failed to load access logs' }, 500);
  }
});

// GET /ip-restrictions/my-ip - Get current client IP
ipRestrictionsRouter.get('/my-ip', async (c) => {
  const ip = getClientIP(c);

  return c.json({
    ip,
    cidr: ip !== 'unknown' ? `${ip}/32` : null,
  });
});

// =============================================================================
// ADMIN BLACKLIST ROUTES (Super Admin only)
// =============================================================================

export const adminIpRestrictionsRouter = new Hono();

// All admin routes require super admin
adminIpRestrictionsRouter.use('*', flexibleAuthMiddleware);
adminIpRestrictionsRouter.use('*', requireSuperAdmin());

// GET /admin/ip-blacklist - List blacklist
adminIpRestrictionsRouter.get('/', async (c) => {
  const status = (c.req.query('status') as any) || 'active';
  const source = c.req.query('source') as any;
  const limit = Math.min(parseInt(c.req.query('limit') || '100', 10), 1000);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  try {
    const result = await ipRestrictionsService.listBlacklist({
      status,
      source,
      limit,
      offset,
    });

    return c.json({
      success: true,
      ...result,
      pagination: { limit, offset },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to list blacklist');
    return c.json({ error: 'Failed to load blacklist' }, 500);
  }
});

// POST /admin/ip-blacklist - Add to blacklist
adminIpRestrictionsRouter.post('/', async (c) => {
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  try {
    const body = await c.req.json();
    const data = addBlacklistSchema.parse(body);

    const entry = await ipRestrictionsService.addToBlacklist({
      cidr: data.cidr,
      reason: data.reason,
      source: data.source,
      threatType: data.threatType,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
      createdBy: jwtPayload.sub,
    });

    return c.json({ success: true, entry }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('Invalid CIDR')) {
      return c.json({
        error: 'Invalid IP/CIDR format',
        message: error.message,
        hint: 'Use format: 192.168.1.1 (single IP) or 192.168.1.0/24 (CIDR range)',
      }, 400);
    }
    logger.error({ error }, 'Failed to add blacklist entry');
    return c.json({ error: 'Failed to add IP to blacklist' }, 500);
  }
});

// GET /admin/ip-blacklist/:id - Get blacklist entry
adminIpRestrictionsRouter.get('/:id', async (c) => {
  const id = c.req.param('id');

  try {
    const entry = await ipRestrictionsService.getBlacklistEntry(id);

    if (!entry) {
      return c.json({ error: 'Blacklist entry not found' }, 404);
    }

    return c.json({ success: true, entry });
  } catch (error) {
    logger.error({ error, id }, 'Failed to get blacklist entry');
    return c.json({ error: 'Failed to load blacklist entry' }, 500);
  }
});

// DELETE /admin/ip-blacklist/:id - Remove from blacklist
adminIpRestrictionsRouter.delete('/:id', async (c) => {
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;
  const id = c.req.param('id');
  const reason = c.req.query('reason');

  try {
    await ipRestrictionsService.removeFromBlacklist(id, jwtPayload.sub, reason);
    return c.json({ success: true, message: 'IP removed from blacklist' });
  } catch (error) {
    logger.error({ error, id }, 'Failed to remove blacklist entry');
    return c.json({ error: 'Failed to remove IP from blacklist' }, 500);
  }
});

// GET /admin/ip-blacklist/logs - Get global access logs
adminIpRestrictionsRouter.get('/logs', async (c) => {
  const action = c.req.query('action') as any;
  const ipAddress = c.req.query('ip');
  const limit = Math.min(parseInt(c.req.query('limit') || '100', 10), 1000);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  try {
    const result = await ipRestrictionsService.getGlobalAccessLogs({
      action,
      ipAddress,
      limit,
      offset,
    });

    return c.json({
      success: true,
      ...result,
      pagination: { limit, offset },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get global access logs');
    return c.json({ error: 'Failed to load access logs' }, 500);
  }
});

export default {
  ipRestrictionsRouter,
  adminIpRestrictionsRouter,
};
