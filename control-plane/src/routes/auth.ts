/**
 * Auth Routes
 * ===========
 * Token exchange and session management for frontend integration.
 *
 * The frontend uses NextAuth (GitHub OAuth) for user authentication.
 * This endpoint exchanges that session for a Vaultbrix JWT that can
 * be used to call the control-plane API.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { generateToken, VaultbrixJWTPayload } from '../middleware/auth';
import { sql } from '../db/queries';
import { env } from '../config/env';
import { authRateLimit, tokenExchangeRateLimit } from '../middleware/rateLimit';
import { logger } from '../lib/logger';

export const authRouter = new Hono();

// =============================================================================
// Rate Limiting - Protect auth endpoints from brute force attacks
// =============================================================================
// Token exchange and refresh: 10 requests per minute per IP

// Token exchange request schema
const tokenExchangeSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
  image: z.string().optional(),
});

/**
 * POST /auth/token - Exchange NextAuth session for Vaultbrix JWT
 *
 * This endpoint is called by the frontend after successful OAuth login.
 * It creates or updates the user record and returns a JWT token.
 *
 * Security:
 * - Protected by FRONTEND_SECRET header to prevent abuse
 * - Rate limited to 60 requests per minute per IP (relaxed since protected by secret)
 */
authRouter.post('/token', tokenExchangeRateLimit, async (c) => {
  // Verify frontend secret (shared between frontend and control-plane)
  const frontendSecret = c.req.header('X-Frontend-Secret');

  if (!frontendSecret || frontendSecret !== env.FRONTEND_SECRET) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    const body = await c.req.json();
    const { email, name, image } = tokenExchangeSchema.parse(body);

    // Find or create user in the system
    // First, check if user owns any projects
    const ownedProjects = await sql`
      SELECT id, slug, name, plan, status
      FROM _vaultbrix.tenants
      WHERE owner_email = ${email} AND status != 'deleted'
      ORDER BY created_at ASC
    `;

    // Check if user is a platform super admin
    const adminCheck = await sql`
      SELECT role, status FROM _vaultbrix.admin_users
      WHERE email = ${email} AND status = 'active'
    `;
    const isSuperAdmin = adminCheck.length > 0;

    // Update last login for super admins
    if (isSuperAdmin) {
      await sql`
        UPDATE _vaultbrix.admin_users
        SET last_login_at = now()
        WHERE email = ${email}
      `;
    }

    // Determine user role - super admins get 'admin' role
    const role: VaultbrixJWTPayload['role'] = isSuperAdmin ? 'admin' : 'user';

    // Generate JWT token with super admin flag
    const token = await generateToken({
      sub: email, // Use email as subject for now
      email,
      role,
      tenant_id: ownedProjects[0]?.slug, // Default to first project
      is_super_admin: isSuperAdmin,
    });

    return c.json({
      success: true,
      token,
      user: {
        email,
        name,
        role,
        is_super_admin: isSuperAdmin,
      },
      projects: ownedProjects.map(p => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        plan: p.plan,
        status: p.status,
      })),
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Invalid request', details: error.errors }, 400);
    }
    logger.error({ err: error }, 'Token exchange error');
    return c.json({ error: 'Token exchange failed' }, 500);
  }
});

/**
 * POST /auth/refresh - Refresh an existing JWT token
 * Rate limited to 10 requests per minute per IP
 */
authRouter.post('/refresh', authRateLimit, async (c) => {
  const authHeader = c.req.header('Authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Token required' }, 401);
  }

  try {
    const oldToken = authHeader.slice(7);
    const { verifyToken } = await import('../middleware/auth');

    // Verify old token (allows expired tokens within grace period)
    const payload = await verifyToken(oldToken);

    // Generate new token with same claims (including super admin flag)
    const newToken = await generateToken({
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      tenant_id: payload.tenant_id,
      is_super_admin: payload.is_super_admin,
    });

    return c.json({
      success: true,
      token: newToken,
    });
  } catch (error) {
    return c.json({ error: 'Token refresh failed' }, 401);
  }
});

/**
 * GET /auth/me - Get current user info from token
 */
authRouter.get('/me', async (c) => {
  const authHeader = c.req.header('Authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Token required' }, 401);
  }

  try {
    const token = authHeader.slice(7);
    const { verifyToken } = await import('../middleware/auth');
    const payload = await verifyToken(token);

    // Get user's projects
    const projects = await sql`
      SELECT id, slug, name, plan, status
      FROM _vaultbrix.tenants
      WHERE owner_email = ${payload.email} AND status != 'deleted'
      ORDER BY created_at ASC
    `;

    return c.json({
      success: true,
      user: {
        email: payload.email,
        role: payload.role,
        currentTenant: payload.tenant_id,
        is_super_admin: payload.is_super_admin || false,
      },
      projects: projects.map(p => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        plan: p.plan,
        status: p.status,
      })),
    });
  } catch (error) {
    return c.json({ error: 'Invalid token' }, 401);
  }
});
