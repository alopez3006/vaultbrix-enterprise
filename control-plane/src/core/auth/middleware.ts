/**
 * Authentication Middleware
 * =========================
 * JWT and API key authentication middleware for Hono.
 */

import { Context, Next } from 'hono';
import { jwt } from 'hono/jwt';
import * as jose from 'jose';
import { env, getServiceApiKeys } from '../../config/env';
import { verifyToken } from './jwt';
import type { VaultbrixJWTPayload, UserRole } from './types';

// Pre-encode the secret for jose
const jwtSecretEncoded = new TextEncoder().encode(env.JWT_SECRET);

/**
 * JWT Authentication middleware using Hono's built-in JWT
 * Validates token signature, expiration, and issuer
 */
export const jwtMiddleware = jwt({
  secret: env.JWT_SECRET,
  alg: 'HS256',
});

/**
 * Role-based access control middleware
 * Use after jwtMiddleware to restrict by role
 *
 * @example
 * app.use('/admin/*', jwtMiddleware, requireRole('admin'));
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return async (c: Context, next: Next) => {
    const payload = c.get('jwtPayload') as VaultbrixJWTPayload;

    if (!payload) {
      return c.json({ error: 'Authentication required' }, 401);
    }

    if (!allowedRoles.includes(payload.role)) {
      return c.json(
        {
          error: 'Forbidden',
          message: `Required role: ${allowedRoles.join(' or ')}`,
        },
        403
      );
    }

    await next();
  };
}

/**
 * Super Admin access control middleware
 * Requires both admin role AND is_super_admin flag in JWT
 * Use for platform-level admin routes that need cross-tenant access
 *
 * @example
 * adminRouter.use('*', jwtMiddleware, requireSuperAdmin());
 */
export function requireSuperAdmin() {
  return async (c: Context, next: Next) => {
    const payload = c.get('jwtPayload') as VaultbrixJWTPayload;

    if (!payload) {
      return c.json({ error: 'Authentication required' }, 401);
    }

    // Must have admin role AND super_admin flag
    if (payload.role !== 'admin' || !payload.is_super_admin) {
      return c.json(
        {
          error: 'Forbidden',
          message: 'Super admin access required',
        },
        403
      );
    }

    await next();
  };
}

/**
 * Service-to-service API key authentication
 * For internal services that use API keys instead of JWT
 */
export async function serviceKeyMiddleware(c: Context, next: Next) {
  const apiKey = c.req.header('X-API-Key');

  if (!apiKey) {
    return c.json({ error: 'API key required' }, 401);
  }

  const validKeys = getServiceApiKeys();

  if (validKeys.length === 0) {
    console.warn('No SERVICE_API_KEYS configured - rejecting request');
    return c.json({ error: 'Service authentication not configured' }, 503);
  }

  if (!validKeys.includes(apiKey)) {
    return c.json({ error: 'Invalid API key' }, 401);
  }

  // Set service context
  c.set('isService', true);
  c.set('jwtPayload', {
    sub: 'service',
    email: 'service@vaultbrix.internal',
    role: 'service',
  } as VaultbrixJWTPayload);

  await next();
}

/**
 * Combined auth middleware - accepts JWT OR API key
 * Useful for endpoints that need to support both
 */
export async function flexibleAuthMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  const apiKey = c.req.header('X-API-Key');

  // Try API key first (service-to-service)
  if (apiKey) {
    return serviceKeyMiddleware(c, next);
  }

  // Try JWT Bearer token
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7);
      const payload = await verifyToken(token);

      c.set('jwtPayload', payload);
      await next();
      return;
    } catch (error) {
      if (error instanceof jose.errors.JWTExpired) {
        return c.json({ error: 'Token expired' }, 401);
      }
      if (error instanceof jose.errors.JWTClaimValidationFailed) {
        return c.json({ error: 'Invalid token claims' }, 401);
      }
      return c.json({ error: 'Invalid token' }, 401);
    }
  }

  return c.json({ error: 'Authentication required' }, 401);
}

/**
 * Admin-only auth middleware
 * Supports JWT Bearer token and API key
 */
export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader) {
    return c.json({ error: 'Authorization required' }, 401);
  }

  // Prefer JWT Bearer token
  if (authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7);
      const jwtPayload = await verifyToken(token);

      // Admin endpoints require admin role
      if (jwtPayload.role !== 'admin' && jwtPayload.role !== 'service') {
        return c.json({ error: 'Admin access required' }, 403);
      }

      c.set('jwtPayload', jwtPayload);
      await next();
      return;
    } catch (error) {
      if (error instanceof jose.errors.JWTExpired) {
        return c.json({ error: 'Token expired' }, 401);
      }
      return c.json({ error: 'Invalid token' }, 401);
    }
  }

  // API key for service accounts
  if (c.req.header('X-API-Key')) {
    return serviceKeyMiddleware(c, next);
  }

  return c.json({ error: 'Invalid authorization method' }, 401);
}
