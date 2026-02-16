/**
 * IP Restrictions Middleware
 * ==========================
 * Enforces platform blacklist and per-tenant whitelist at the API layer.
 *
 * SOC 2 Controls: CC6.1, CC7.2
 */

import { Context, Next, MiddlewareHandler } from 'hono';
import { ipRestrictionsService } from '../services/ip-restrictions';
import { TenantInfo } from './auth';
import { logger } from '../lib/logger';

/**
 * Extract client IP from request headers
 * Follows the same priority as rate limiter for consistency
 */
export function getClientIP(c: Context): string {
  return (
    c.req.header('CF-Connecting-IP') ||        // Cloudflare
    c.req.header('X-Real-IP') ||               // Nginx/Caddy
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||  // Generic proxy
    'unknown'
  );
}

/**
 * Platform-wide blacklist check middleware
 * Should be applied early in the middleware chain (after security headers)
 *
 * Usage:
 *   app.use('*', blacklistMiddleware());
 */
export function blacklistMiddleware(): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    const ip = getClientIP(c);

    // Skip if we can't determine IP (shouldn't happen in production)
    if (ip === 'unknown') {
      logger.warn({ path: c.req.path }, 'Could not determine client IP for blacklist check');
      await next();
      return;
    }

    // Skip health check endpoints
    if (c.req.path === '/health' || c.req.path === '/api/health') {
      await next();
      return;
    }

    try {
      const result = await ipRestrictionsService.isBlacklisted(ip);

      if (!result.allowed) {
        logger.warn({
          ip,
          reason: result.reason,
          ruleId: result.ruleId,
          path: c.req.path,
          method: c.req.method,
        }, 'Blocked blacklisted IP');

        // Log the blocked attempt
        await ipRestrictionsService.logAccess({
          ipAddress: ip,
          action: 'blocked_blacklist',
          ruleId: result.ruleId,
          connectionType: 'api',
          requestPath: c.req.path,
          requestMethod: c.req.method,
          userAgent: c.req.header('User-Agent'),
        });

        return c.json({
          error: 'Access denied',
          code: 'IP_BLACKLISTED',
          message: 'Your IP address has been blocked due to suspicious activity.',
          // Don't expose specific reason to potential attackers
        }, 403);
      }

      await next();
    } catch (error) {
      // Fail open on errors - don't block legitimate traffic due to bugs
      logger.error({ error, ip }, 'Error in blacklist middleware, failing open');
      await next();
    }
  };
}

/**
 * Per-tenant whitelist check middleware
 * Should be applied AFTER tenant context is established (after tenantMiddleware)
 *
 * Usage:
 *   projectRoutes.use('*', whitelistMiddleware());
 */
export function whitelistMiddleware(): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    const tenant = c.get('tenant') as TenantInfo | undefined;

    // No tenant context, skip whitelist check
    if (!tenant?.id) {
      await next();
      return;
    }

    const ip = getClientIP(c);

    if (ip === 'unknown') {
      await next();
      return;
    }

    try {
      const result = await ipRestrictionsService.isWhitelisted(tenant.id, ip);

      if (!result.allowed) {
        logger.info({
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          ip,
          path: c.req.path,
          method: c.req.method,
        }, 'Blocked non-whitelisted IP');

        // Log the blocked attempt
        await ipRestrictionsService.logAccess({
          tenantId: tenant.id,
          ipAddress: ip,
          action: 'blocked_no_whitelist',
          connectionType: 'api',
          requestPath: c.req.path,
          requestMethod: c.req.method,
          userAgent: c.req.header('User-Agent'),
        });

        return c.json({
          error: 'Access denied',
          code: 'IP_NOT_WHITELISTED',
          message: 'Your IP address is not authorized to access this project.',
          hint: 'Contact your project administrator to add your IP to the whitelist.',
        }, 403);
      }

      await next();
    } catch (error) {
      // Fail open on errors
      logger.error({ error, tenantId: tenant.id, ip }, 'Error in whitelist middleware, failing open');
      await next();
    }
  };
}

/**
 * Combined IP restriction middleware
 * Checks blacklist first, then whitelist
 *
 * This is a convenience middleware that combines both checks.
 * Use this when you want both checks in a single middleware.
 *
 * Usage:
 *   projectRoutes.use('*', ipRestrictionsMiddleware());
 */
export function ipRestrictionsMiddleware(): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    const tenant = c.get('tenant') as TenantInfo | undefined;
    const ip = getClientIP(c);

    if (ip === 'unknown') {
      await next();
      return;
    }

    // Skip health check endpoints
    if (c.req.path === '/health' || c.req.path === '/api/health') {
      await next();
      return;
    }

    try {
      const result = await ipRestrictionsService.checkAccess({
        ip,
        tenantId: tenant?.id,
        connectionType: 'api',
        requestPath: c.req.path,
        requestMethod: c.req.method,
        userAgent: c.req.header('User-Agent'),
      });

      if (!result.allowed) {
        const isBlacklist = result.ruleType === 'blacklist';

        logger.info({
          ip,
          tenantId: tenant?.id,
          blocked: true,
          reason: result.reason,
          ruleType: result.ruleType,
          path: c.req.path,
        }, 'IP access denied');

        return c.json({
          error: 'Access denied',
          code: isBlacklist ? 'IP_BLACKLISTED' : 'IP_NOT_WHITELISTED',
          message: isBlacklist
            ? 'Your IP address has been blocked due to suspicious activity.'
            : 'Your IP address is not authorized to access this project.',
        }, 403);
      }

      await next();
    } catch (error) {
      // Fail open on errors
      logger.error({ error, ip }, 'Error in IP restrictions middleware, failing open');
      await next();
    }
  };
}

/**
 * Get IP info for display in UI
 * Returns the client's IP address for informational purposes
 */
export function getClientIPInfo(c: Context): {
  ip: string;
  source: string;
} {
  if (c.req.header('CF-Connecting-IP')) {
    return { ip: c.req.header('CF-Connecting-IP')!, source: 'cloudflare' };
  }
  if (c.req.header('X-Real-IP')) {
    return { ip: c.req.header('X-Real-IP')!, source: 'proxy' };
  }
  if (c.req.header('X-Forwarded-For')) {
    return { ip: c.req.header('X-Forwarded-For')!.split(',')[0].trim(), source: 'forwarded' };
  }
  return { ip: 'unknown', source: 'unknown' };
}

export default {
  blacklistMiddleware,
  whitelistMiddleware,
  ipRestrictionsMiddleware,
  getClientIP,
  getClientIPInfo,
};
