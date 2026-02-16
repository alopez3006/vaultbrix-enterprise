/**
 * Vaultbrix Management MCP - Rate Limiting Middleware
 * ====================================================
 * Plan-based rate limiting for MCP tool calls.
 * Different limits for read, write, and dangerous operations.
 */

import type { Context, Next } from 'hono';
import type { ToolCategory, MCPAuthContext } from '../types';
import { MCP_RATE_LIMITS, TOOL_CATEGORIES } from '../types';
import { logger } from '../../lib/logger';

/**
 * Rate limit record
 */
interface RateLimitRecord {
  count: number;
  resetAt: number;
}

/**
 * Rate limit stores by category
 * Key format: userId:category
 */
const rateLimitStores = {
  read: new Map<string, RateLimitRecord>(),
  write: new Map<string, RateLimitRecord>(),
  dangerous: new Map<string, RateLimitRecord>(),
};

/**
 * Periodic cleanup of expired entries (every minute)
 */
setInterval(() => {
  const now = Date.now();
  for (const store of Object.values(rateLimitStores)) {
    for (const [key, record] of store.entries()) {
      if (now > record.resetAt) {
        store.delete(key);
      }
    }
  }
}, 60_000);

/**
 * Plan type mapping from tenant plan to rate limit tier
 */
type PlanTier = keyof typeof MCP_RATE_LIMITS;

/**
 * Get rate limit for a plan and category
 */
function getRateLimit(plan: PlanTier, category: ToolCategory): number {
  return MCP_RATE_LIMITS[plan]?.[category] ?? MCP_RATE_LIMITS.free[category];
}

/**
 * Get plan tier from billing plan string
 */
function getPlanTier(billingPlan?: string): PlanTier {
  if (!billingPlan) return 'free';

  const planLower = billingPlan.toLowerCase();
  if (planLower.includes('enterprise')) return 'enterprise';
  if (planLower.includes('pro')) return 'pro';
  return 'free';
}

/**
 * Check rate limit for a tool call
 * Returns null if allowed, or error response if rate limited
 */
export function checkMcpRateLimit(
  toolName: string,
  ctx: MCPAuthContext,
  plan?: string
): { allowed: true } | { allowed: false; error: string; retryAfter: number } {
  const category = TOOL_CATEGORIES[toolName] || 'read';
  const planTier = getPlanTier(plan);
  const maxRequests = getRateLimit(planTier, category);

  const store = rateLimitStores[category];
  const key = `${ctx.userId}:${category}`;
  const now = Date.now();
  const windowMs = 60_000; // 1 minute window

  // Get or create record
  let record = store.get(key);
  if (!record || now > record.resetAt) {
    record = {
      count: 0,
      resetAt: now + windowMs,
    };
    store.set(key, record);
  }

  // Check if would exceed limit
  if (record.count >= maxRequests) {
    const retryAfter = Math.ceil((record.resetAt - now) / 1000);

    logger.warn({
      userId: ctx.userId,
      toolName,
      category,
      plan: planTier,
      limit: maxRequests,
      count: record.count,
    }, 'MCP rate limit exceeded');

    return {
      allowed: false,
      error: `Rate limit exceeded for ${category} operations. Limit: ${maxRequests}/minute.`,
      retryAfter,
    };
  }

  // Increment count
  record.count++;

  return { allowed: true };
}

/**
 * Get rate limit headers for response
 */
export function getMcpRateLimitHeaders(
  toolName: string,
  ctx: MCPAuthContext,
  plan?: string
): Record<string, string> {
  const category = TOOL_CATEGORIES[toolName] || 'read';
  const planTier = getPlanTier(plan);
  const maxRequests = getRateLimit(planTier, category);

  const store = rateLimitStores[category];
  const key = `${ctx.userId}:${category}`;
  const record = store.get(key);

  const remaining = record
    ? Math.max(0, maxRequests - record.count)
    : maxRequests;

  const resetAt = record?.resetAt || Date.now() + 60_000;

  return {
    'X-RateLimit-Limit': String(maxRequests),
    'X-RateLimit-Remaining': String(remaining),
    'X-RateLimit-Reset': String(Math.ceil(resetAt / 1000)),
    'X-RateLimit-Category': category,
    'X-RateLimit-Plan': planTier,
  };
}

/**
 * MCP rate limiting middleware for Hono routes
 * Applies rate limits based on authenticated user and tool category
 */
export function mcpRateLimitMiddleware(
  getToolName: (c: Context) => string,
  getPlan: (c: Context) => string | undefined
) {
  return async (c: Context, next: Next) => {
    const toolName = getToolName(c);
    const ctx = c.get('mcpAuth') as MCPAuthContext | undefined;

    // Skip if no auth context (should be caught by auth middleware)
    if (!ctx) {
      await next();
      return;
    }

    const plan = getPlan(c);
    const result = checkMcpRateLimit(toolName, ctx, plan);

    // Set rate limit headers
    const headers = getMcpRateLimitHeaders(toolName, ctx, plan);
    for (const [key, value] of Object.entries(headers)) {
      c.header(key, value);
    }

    if (!result.allowed) {
      c.header('Retry-After', String(result.retryAfter));

      return c.json({
        success: false,
        error: result.error,
        errorCode: 'RATE_LIMITED',
        retryAfter: result.retryAfter,
        upgradeUrl: 'https://app.vaultbrix.com/billing',
      }, 429);
    }

    await next();
  };
}

/**
 * Get rate limit info for display
 */
export function getRateLimitInfo(plan?: string): {
  plan: PlanTier;
  limits: {
    read: number;
    write: number;
    dangerous: number;
  };
} {
  const planTier = getPlanTier(plan);

  return {
    plan: planTier,
    limits: {
      read: MCP_RATE_LIMITS[planTier].read,
      write: MCP_RATE_LIMITS[planTier].write,
      dangerous: MCP_RATE_LIMITS[planTier].dangerous,
    },
  };
}

/**
 * Reset rate limits for a user (for testing or admin override)
 */
export function resetUserRateLimits(userId: string): void {
  for (const store of Object.values(rateLimitStores)) {
    for (const key of store.keys()) {
      if (key.startsWith(`${userId}:`)) {
        store.delete(key);
      }
    }
  }

  logger.info({ userId }, 'MCP rate limits reset');
}
