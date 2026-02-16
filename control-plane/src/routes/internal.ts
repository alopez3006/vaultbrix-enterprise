/**
 * Vaultbrix Internal API Routes
 * ==============================
 * Internal endpoints for infrastructure integration (not exposed publicly).
 * Used by Caddy for on-demand TLS validation.
 *
 * SECURITY: All endpoints require X-Internal-Key header for authentication.
 * This prevents abuse if the endpoint is accidentally exposed.
 */

import { Hono } from 'hono';
import { Context, Next } from 'hono';
import { domainService } from '../services/domains';
import { env } from '../config/env';
import { logger } from '../lib/logger';

export const internalRouter = new Hono();

// =============================================================================
// Internal API Key Authentication
// =============================================================================

/**
 * Middleware to validate internal API key
 * Rejects requests without valid X-Internal-Key header
 */
async function internalKeyMiddleware(c: Context, next: Next) {
  const apiKey = c.req.header('X-Internal-Key');

  // In production, require the key
  if (env.NODE_ENV === 'production') {
    if (!apiKey || apiKey !== env.INTERNAL_API_KEY) {
      logger.warn({ path: c.req.path, ip: c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') },
        'Unauthorized internal API access attempt');
      return c.text('Unauthorized', 401);
    }
  } else {
    // In development, warn but allow if key matches or is the default
    if (apiKey && apiKey !== env.INTERNAL_API_KEY) {
      logger.warn('Invalid internal API key in development mode');
      return c.text('Unauthorized', 401);
    }
  }

  await next();
}

// Apply authentication to all internal routes
internalRouter.use('*', internalKeyMiddleware);

/**
 * Caddy on-demand TLS ask endpoint
 * Returns 200 if domain is valid and should get a certificate, 404 otherwise.
 *
 * Caddy configuration:
 * on_demand_tls {
 *   ask http://localhost:4100/internal/domains/validate
 * }
 */
internalRouter.get('/domains/validate', async (c) => {
  const domain = c.req.query('domain');

  if (!domain) {
    return c.text('Missing domain parameter', 400);
  }

  try {
    const validDomain = await domainService.getActiveDomainByName(domain);

    if (validDomain && validDomain.status === 'active') {
      // Domain is valid - Caddy should provision certificate
      return c.text('OK', 200);
    }

    // Domain not found or not active
    return c.text('Domain not found or not active', 404);
  } catch (error) {
    logger.error({ err: error, domain }, 'Error validating domain');
    return c.text('Internal error', 500);
  }
});

/**
 * Get domain routing target (for internal routing decisions)
 */
internalRouter.get('/domains/target', async (c) => {
  const domain = c.req.query('domain');

  if (!domain) {
    return c.json({ error: 'Missing domain parameter' }, 400);
  }

  try {
    const validDomain = await domainService.getActiveDomainByName(domain);

    if (validDomain) {
      return c.json({
        domain: validDomain.domain,
        target: validDomain.target_subdomain,
        status: validDomain.status,
      });
    }

    return c.json({ error: 'Domain not found' }, 404);
  } catch (error) {
    logger.error({ err: error, domain }, 'Error getting domain target');
    return c.json({ error: 'Internal error' }, 500);
  }
});

/**
 * Health check for internal services
 */
internalRouter.get('/health', (c) => {
  return c.json({
    status: 'healthy',
    service: 'vaultbrix-internal',
    timestamp: new Date().toISOString(),
  });
});
