/**
 * Vaultbrix MCP Authentication Middleware
 * ========================================
 * Handles JWT and API key authentication for MCP endpoints.
 *
 * Authentication methods (in order of precedence):
 * 1. JWT Bearer token (Authorization: Bearer <token>)
 * 2. Database API key (X-API-Key: vbx_live_...)
 * 3. Legacy service API key from env (X-API-Key: <env_key>)
 */

import { Context, Next } from 'hono';
import * as jose from 'jose';
import type { MCPAuthContext, MCPRole } from '../types';
import { TOOL_PERMISSIONS } from '../types';
import { env } from '../../config/env';
import { apiKeyService } from '../../services/api-keys';
import { logger } from '../../lib/logger';

// Extend Hono context with MCP auth
declare module 'hono' {
  interface ContextVariableMap {
    mcpAuth: MCPAuthContext;
  }
}

/**
 * MCP Authentication Middleware
 * Validates JWT Bearer token or X-API-Key header
 */
export async function mcpAuthMiddleware(c: Context, next: Next): Promise<Response | void> {
  const authHeader = c.req.header('Authorization');
  const apiKey = c.req.header('X-API-Key');

  let authContext: MCPAuthContext | null = null;

  // Try JWT Bearer token first
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    authContext = await extractAuthFromJWT(token);
  }
  // Fallback to API key
  else if (apiKey) {
    authContext = await extractAuthFromApiKey(apiKey);
  }

  if (!authContext) {
    return c.json(
      {
        error: 'Authentication required',
        errorCode: 'UNAUTHORIZED',
        hint: 'Provide Authorization: Bearer <jwt_token> or X-API-Key header',
      },
      401
    );
  }

  // Store auth context in request
  c.set('mcpAuth', authContext);

  await next();
}

/**
 * Extract auth context from JWT token
 */
async function extractAuthFromJWT(token: string): Promise<MCPAuthContext | null> {
  try {
    const secret = new TextEncoder().encode(env.JWT_SECRET);
    const { payload } = await jose.jwtVerify(token, secret, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    // Map JWT role to MCP role
    const jwtRole = payload.role as string | undefined;
    let role: MCPRole = 'viewer';

    if (jwtRole === 'admin') {
      role = 'admin';
    } else if (jwtRole === 'developer' || jwtRole === 'user') {
      role = 'developer';
    } else if (jwtRole === 'service') {
      role = 'service';
    }

    return {
      userId: payload.sub as string,
      userEmail: payload.email as string,
      role,
      tenantAccess: payload.tenant_access as string[] || [],
      scopes: payload.scopes as string[] || ['read', 'write'],
    };
  } catch (error) {
    console.error('JWT verification failed:', error);
    return null;
  }
}

/**
 * Extract auth context from API key
 *
 * Checks in order:
 * 1. Database API keys (vbx_live_... or vbx_test_...)
 * 2. Legacy service API keys from environment
 */
async function extractAuthFromApiKey(
  apiKey: string,
  requestContext?: { ipAddress?: string; userAgent?: string }
): Promise<MCPAuthContext | null> {
  // Check if it's a Vaultbrix database key (vbx_live_... or vbx_test_...)
  if (apiKey.startsWith('vbx_')) {
    return extractAuthFromDatabaseKey(apiKey, requestContext);
  }

  // Fallback to legacy service API keys from environment
  return extractAuthFromLegacyKey(apiKey);
}

/**
 * Extract auth from database-stored API key
 */
async function extractAuthFromDatabaseKey(
  apiKey: string,
  requestContext?: { ipAddress?: string; userAgent?: string }
): Promise<MCPAuthContext | null> {
  try {
    // Verify the key against the database
    const verification = await apiKeyService.verifyApiKey(apiKey);

    if (!verification) {
      // Log failed auth attempt (don't log full key for security)
      logger.debug(
        { keyPrefix: apiKey.substring(0, 12) },
        'Database API key verification failed'
      );
      return null;
    }

    // Check if key is active
    if (verification.status !== 'active') {
      logger.debug(
        { keyId: verification.id, status: verification.status },
        'API key not active'
      );
      return null;
    }

    // Check expiration
    if (verification.expiresAt && new Date(verification.expiresAt) < new Date()) {
      logger.debug({ keyId: verification.id }, 'API key expired');
      return null;
    }

    // Map database role to MCP role
    const role = verification.role as MCPRole;

    return {
      userId: `api_key:${verification.id}`,
      userEmail: verification.createdBy,
      role,
      tenantAccess: verification.projectAccess.length > 0
        ? verification.projectAccess
        : [verification.tenantId],
      scopes: verification.scopes,
      // Extended context for database keys
      apiKeyId: verification.id,
      tenantId: verification.tenantId,
      environment: verification.environment as 'live' | 'test',
    };
  } catch (error) {
    logger.error({ error, keyPrefix: apiKey.substring(0, 12) }, 'API key verification error');
    return null;
  }
}

/**
 * Extract auth from legacy environment service API key
 * Format: key or key:scope1,scope2:project1,project2
 */
async function extractAuthFromLegacyKey(apiKey: string): Promise<MCPAuthContext | null> {
  const serviceKeys = getServiceApiKeys();

  if (!serviceKeys.includes(apiKey)) {
    return null;
  }

  // Parse scoped API key format: key:scope1,scope2:project1,project2
  const parts = apiKey.split(':');
  const scopes = parts[1]?.split(',') || ['read'];
  const projects = parts[2]?.split(',') || [];

  // Determine role from scopes
  let role: MCPRole = 'viewer';
  if (scopes.includes('admin')) {
    role = 'admin';
  } else if (scopes.includes('write')) {
    role = 'developer';
  }

  // Service keys get service role if they have full access
  if (scopes.includes('service') || (scopes.includes('read') && scopes.includes('write') && scopes.includes('admin'))) {
    role = 'service';
  }

  return {
    userId: 'service-account',
    userEmail: 'service@vaultbrix.local',
    role,
    tenantAccess: projects,
    scopes,
  };
}

/**
 * Get configured service API keys
 */
function getServiceApiKeys(): string[] {
  const keys = process.env.SERVICE_API_KEYS || process.env.MCP_API_KEYS || '';
  return keys.split(',').map((k) => k.trim()).filter(Boolean);
}

/**
 * Check if user has access to a specific project
 */
export function hasProjectAccess(ctx: MCPAuthContext, projectId: string): boolean {
  // Admin and service roles have access to all projects
  if (ctx.role === 'admin' || ctx.role === 'service') {
    return true;
  }

  // Check if project is in tenant access list
  if (ctx.tenantAccess.length === 0) {
    // If no specific projects listed, allow access (user-level auth)
    return true;
  }

  return ctx.tenantAccess.includes(projectId);
}

/**
 * Check if user can execute a specific tool
 */
export function canExecuteTool(ctx: MCPAuthContext, toolName: string): boolean {
  const requiredRoles = TOOL_PERMISSIONS[toolName];

  if (!requiredRoles) {
    // Unknown tool - deny by default
    return false;
  }

  return requiredRoles.includes(ctx.role);
}

/**
 * Check if user has required scope for operation
 */
export function hasScope(ctx: MCPAuthContext, scope: string): boolean {
  // Admin role has all scopes
  if (ctx.role === 'admin' || ctx.role === 'service') {
    return true;
  }

  return ctx.scopes.includes(scope);
}

/**
 * Middleware to require specific role
 */
export function requireRole(...roles: MCPRole[]) {
  return async (c: Context, next: Next): Promise<Response | void> => {
    const ctx = c.get('mcpAuth');

    if (!ctx) {
      return c.json({ error: 'Authentication required' }, 401);
    }

    if (!roles.includes(ctx.role)) {
      return c.json(
        {
          error: `Access denied. Required role: ${roles.join(' or ')}`,
          errorCode: 'FORBIDDEN',
          currentRole: ctx.role,
        },
        403
      );
    }

    await next();
  };
}

/**
 * Middleware to require project access
 */
export function requireProjectAccess(projectIdParam: string = 'project_id') {
  return async (c: Context, next: Next): Promise<Response | void> => {
    const ctx = c.get('mcpAuth');

    if (!ctx) {
      return c.json({ error: 'Authentication required' }, 401);
    }

    // Get project ID from body or params
    let projectId: string | undefined;

    try {
      const body = await c.req.json();
      projectId = body[projectIdParam];
    } catch {
      // No body, try params
      projectId = c.req.param(projectIdParam);
    }

    if (!projectId) {
      return c.json({ error: 'Project ID required' }, 400);
    }

    if (!hasProjectAccess(ctx, projectId)) {
      return c.json(
        {
          error: 'Access denied to this project',
          errorCode: 'PROJECT_ACCESS_DENIED',
        },
        403
      );
    }

    await next();
  };
}
