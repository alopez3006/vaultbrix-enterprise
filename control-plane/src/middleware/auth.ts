import { Context, Next } from 'hono';
import { jwt } from 'hono/jwt';
import * as jose from 'jose';
import { sql } from '../db/queries';
import { env, getServiceApiKeys } from '../config/env';
import { logger } from '../lib/logger';
import { activityService } from '../services/activity';

/**
 * JWT Payload structure for Vaultbrix tokens
 */
export interface VaultbrixJWTPayload {
  /** Subject - user ID */
  sub: string;
  /** User email */
  email: string;
  /** User role */
  role: 'admin' | 'user' | 'service';
  /** Optional tenant context */
  tenant_id?: string;
  /** Platform super admin flag - grants cross-tenant access */
  is_super_admin?: boolean;
  /** Token issuer */
  iss?: string;
  /** Token audience */
  aud?: string;
  /** Issued at timestamp */
  iat?: number;
  /** Expiration timestamp */
  exp?: number;
}

/**
 * Tenant information stored in context
 */
export interface TenantInfo {
  id: string;
  slug: string;
  status: string;
  schemaName: string;
  plan: string;
}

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
export function requireRole(...allowedRoles: VaultbrixJWTPayload['role'][]) {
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
      const { payload } = await jose.jwtVerify(token, jwtSecretEncoded, {
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      });

      c.set('jwtPayload', payload as unknown as VaultbrixJWTPayload);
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
 * Supports JWT Bearer tokens and X-API-Key for service accounts.
 * Note: Basic Auth was never implemented - JWT-only from the start.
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
      const { payload } = await jose.jwtVerify(token, jwtSecretEncoded, {
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      });

      const jwtPayload = payload as unknown as VaultbrixJWTPayload;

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

/**
 * Tenant context middleware - extracts tenant from header or subdomain
 * Validates tenant exists, is active, AND user has access to it.
 *
 * SECURITY: Verifies ownership to prevent tenant isolation bypass.
 * - Super admins and service accounts can access any tenant
 * - Regular users can only access tenants they own
 */
export async function tenantMiddleware(c: Context, next: Next) {
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload | undefined;

  // Check header first (for API calls)
  let tenantSlug = c.req.header('X-Tenant-ID');

  // Check subdomain (for production)
  if (!tenantSlug) {
    const host = c.req.header('host') || '';
    if (host.includes('.')) {
      const subdomain = host.split('.')[0];
      if (subdomain && !['api', 'www', 'localhost', 'dashboard'].includes(subdomain)) {
        tenantSlug = subdomain;
      }
    }
  }

  // Check JWT payload for tenant context
  if (!tenantSlug) {
    if (jwtPayload?.tenant_id) {
      tenantSlug = jwtPayload.tenant_id;
    }
  }

  if (!tenantSlug) {
    return c.json(
      {
        error: 'Tenant ID required',
        hint: 'Provide X-Tenant-ID header, use subdomain, or include tenant_id in JWT',
      },
      400
    );
  }

  try {
    // Validate tenant exists and get info (including owner for access check)
    const result = await sql`
      SELECT id, slug, status, plan, owner_email, 'tenant_' || slug as schema_name
      FROM _vaultbrix.tenants
      WHERE slug = ${tenantSlug}
    `;

    if (result.length === 0) {
      return c.json({ error: 'Tenant not found' }, 404);
    }

    const tenant = result[0];

    // ==========================================================================
    // SECURITY: Verify user has access to this tenant
    // CRITICAL: Admin role alone does NOT grant cross-tenant access.
    //           Only is_super_admin flag (which requires explicit grant) allows this.
    // ==========================================================================
    if (jwtPayload) {
      // Case-insensitive email comparison (emails should be normalized)
      const ownerEmailLower = tenant.owner_email?.toLowerCase();
      const userEmailLower = jwtPayload.email?.toLowerCase();

      const canAccess =
        // Super admins can access any tenant (requires explicit is_super_admin flag)
        (jwtPayload.role === 'admin' && jwtPayload.is_super_admin === true) ||
        // Service accounts can access any tenant (internal use only)
        jwtPayload.role === 'service' ||
        // Regular users (including non-super admins) can only access tenants they own
        // Use case-insensitive comparison since emails should be case-insensitive
        (ownerEmailLower && userEmailLower && ownerEmailLower === userEmailLower);

      if (!canAccess) {
        logger.warn({
          tenantSlug,
          ownerEmail: tenant.owner_email,
          userEmail: jwtPayload.email,
          role: jwtPayload.role,
          isSuperAdmin: jwtPayload.is_super_admin,
        }, 'Tenant access denied - ownership check failed');
        return c.json(
          {
            error: 'Access denied',
            message: 'You do not have access to this tenant',
          },
          403
        );
      }
    }

    // Handle paused tenants - auto wake-up on dashboard access
    if (tenant.status === 'paused') {
      const referer = c.req.header('Referer') || '';
      const origin = c.req.header('Origin') || '';
      const isDashboardRequest =
        referer.includes('/dashboard') ||
        origin.includes('localhost:3000') ||
        origin.includes('app.vaultbrix');

      if (isDashboardRequest) {
        // Wake up the tenant on dashboard access
        logger.info({ tenantSlug }, 'Auto-waking paused tenant on dashboard access');
        try {
          await activityService.recordWakeUp(tenant.id);
          // Update local tenant status for this request
          tenant.status = 'active';
        } catch (wakeError) {
          logger.error({ tenantSlug, error: wakeError }, 'Failed to wake tenant');
          return c.json({ error: 'Failed to wake tenant', status: 'paused' }, 503);
        }
      } else {
        logger.info({ tenantSlug, status: tenant.status }, 'Access denied - tenant paused');
        return c.json({ error: 'Tenant is paused', status: 'paused' }, 403);
      }
    }

    if (tenant.status !== 'active') {
      logger.info({ tenantSlug, status: tenant.status }, 'Access denied - tenant not active');
      return c.json({ error: 'Tenant is not active', status: tenant.status }, 403);
    }

    // Set tenant info in context for downstream handlers
    const tenantInfo: TenantInfo = {
      id: tenant.id,
      slug: tenant.slug,
      status: tenant.status,
      schemaName: tenant.schema_name,
      plan: tenant.plan,
    };
    c.set('tenant', tenantInfo);
    c.set('tenantId', tenant.id); // UUID for database queries
    c.set('tenantSlug', tenant.slug); // Slug for schema names

    // Record activity to prevent auto-pause (fire and forget - don't block request)
    activityService.recordActivity({ tenantId: tenant.id }).catch((err) => {
      logger.warn({ tenantSlug, error: err }, 'Failed to record activity');
    });

    await next();
  } catch (error) {
    console.error('Tenant middleware error:', error);
    return c.json({ error: 'Failed to validate tenant' }, 500);
  }
}

/**
 * Helper to get schema-scoped database client for a tenant
 * Sets search_path to the tenant's schema
 */
export async function getTenantDb(schemaName: string) {
  return {
    query: async (query: string, params?: (string | number | boolean | null)[]) => {
      await sql`SET search_path TO ${sql(schemaName)}, public`;
      return params ? sql.unsafe(query, params) : sql.unsafe(query);
    },
    reset: async () => {
      await sql`SET search_path TO public`;
    },
  };
}

/**
 * Generate a JWT token for a user
 * Used by auth endpoints (login, token refresh)
 */
export async function generateToken(payload: Omit<VaultbrixJWTPayload, 'iat' | 'exp' | 'iss' | 'aud'>): Promise<string> {
  const token = await new jose.SignJWT(payload as jose.JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setExpirationTime(env.JWT_EXPIRY)
    .sign(jwtSecretEncoded);

  return token;
}

/**
 * Verify and decode a JWT token
 * Returns payload or throws on invalid token
 */
export async function verifyToken(token: string): Promise<VaultbrixJWTPayload> {
  const { payload } = await jose.jwtVerify(token, jwtSecretEncoded, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  return payload as unknown as VaultbrixJWTPayload;
}

/**
 * Project access middleware for project-scoped routes
 * Validates authentication and ensures user has access to the specified project.
 * Expects :projectId param in route.
 *
 * Access rules:
 * - admin/service roles: can access any project
 * - user role: can only access projects they own (JWT tenant_id matches projectId)
 *
 * @example
 * projectRouter.use('*', projectAccessMiddleware);
 */
export async function projectAccessMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  const apiKey = c.req.header('X-API-Key');

  // Try API key first (service-to-service)
  if (apiKey) {
    const validKeys = getServiceApiKeys();

    if (validKeys.length === 0) {
      console.warn('No SERVICE_API_KEYS configured - rejecting request');
      return c.json({ error: 'Service authentication not configured' }, 503);
    }

    if (!validKeys.includes(apiKey)) {
      return c.json({ error: 'Invalid API key' }, 401);
    }

    // Service accounts have full access
    c.set('isService', true);
    c.set('jwtPayload', {
      sub: 'service',
      email: 'service@vaultbrix.internal',
      role: 'service',
    } as VaultbrixJWTPayload);

    await next();
    return;
  }

  // Try JWT Bearer token
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  try {
    const token = authHeader.slice(7);
    const { payload } = await jose.jwtVerify(token, jwtSecretEncoded, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    const jwtPayload = payload as unknown as VaultbrixJWTPayload;
    c.set('jwtPayload', jwtPayload);

    // SECURITY: Only super admins and service accounts can access any project
    // Regular admins must still own the project
    if (jwtPayload.role === 'service' ||
        (jwtPayload.role === 'admin' && jwtPayload.is_super_admin === true)) {
      await next();
      return;
    }

    // For regular users, validate project access
    const projectId = c.req.param('projectId');

    if (!projectId) {
      return c.json({ error: 'Project ID required' }, 400);
    }

    // Check if user owns this project
    // Note: jwtPayload.sub is the user's email (set in auth.ts token generation)
    const userEmail = jwtPayload.email || jwtPayload.sub;
    const [access] = await sql`
      SELECT 1 FROM _vaultbrix.tenants t
      WHERE t.id = ${projectId}::uuid
        AND t.owner_email = ${userEmail}
    `;

    if (!access) {
      return c.json({ error: 'Access denied to this project' }, 403);
    }

    // Set project context
    c.set('projectId', projectId);
    await next();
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
