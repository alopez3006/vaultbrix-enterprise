import { Hono } from 'hono';
import { z } from 'zod';
import { sql } from '../db/queries';
import { logger } from '../lib/logger';

export const waitlistRouter = new Hono();

// Validation schema
const joinWaitlistSchema = z.object({
  email: z.string().email('Invalid email address'),
  feature: z.enum(['discord', 'beta', 'enterprise']).default('discord'),
  source: z.string().max(50).optional(),
});

/**
 * POST /api/v1/waitlist - Join a feature waitlist
 * Public endpoint - no authentication required
 */
waitlistRouter.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const data = joinWaitlistSchema.parse(body);

    // Insert or ignore if already exists
    const [existing] = await sql`
      SELECT id, created_at FROM _vaultbrix.waitlist
      WHERE email = ${data.email} AND feature = ${data.feature}
    `;

    if (existing) {
      return c.json({
        success: true,
        message: 'You are already on the waitlist!',
        alreadyJoined: true,
        joinedAt: existing.created_at,
      });
    }

    const [entry] = await sql`
      INSERT INTO _vaultbrix.waitlist (email, feature, source)
      VALUES (${data.email}, ${data.feature}, ${data.source ?? null})
      RETURNING id, created_at
    `;

    logger.info({ email: data.email, feature: data.feature, source: data.source }, 'Waitlist signup');

    return c.json({
      success: true,
      message: 'Successfully joined the waitlist!',
      alreadyJoined: false,
      joinedAt: entry.created_at,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    logger.error({ error }, 'Waitlist signup failed');
    return c.json({ error: 'Failed to join waitlist' }, 500);
  }
});

/**
 * GET /api/v1/waitlist/count/:feature - Get waitlist count for a feature
 * Public endpoint
 */
waitlistRouter.get('/count/:feature', async (c) => {
  const feature = c.req.param('feature');

  const [result] = await sql`
    SELECT COUNT(*) as count FROM _vaultbrix.waitlist
    WHERE feature = ${feature}
  `;

  return c.json({
    success: true,
    feature,
    count: parseInt(result.count, 10),
  });
});
