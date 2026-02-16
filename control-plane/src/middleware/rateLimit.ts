import { Context, Next } from 'hono';
import { getRateLimitStore, isUsingRedis } from '../lib/redis';
import { logger } from '../lib/logger';
import { logSecurityEvent } from '../services/audit';

/**
 * Rate limit configuration
 */
interface RateLimitConfig {
  /** Time window in milliseconds */
  windowMs: number;
  /** Maximum requests per window */
  max: number;
  /** Custom key generator (default: IP-based) */
  keyGenerator?: (c: Context) => string;
  /** Custom message on rate limit exceeded */
  message?: string;
  /** Skip rate limiting for certain requests */
  skip?: (c: Context) => boolean;
  /** Prefix for rate limit keys */
  prefix?: string;
  /**
   * SECURITY: Behavior when rate limit store fails
   * - true (fail-open): Allow request through on store errors (default for non-sensitive)
   * - false (fail-closed): Reject request on store errors (recommended for auth/sensitive)
   *
   * Fail-closed protects against attackers who may try to cause store errors to bypass limits
   */
  failOpen?: boolean;
}

/**
 * Default key generator - uses IP address
 */
function defaultKeyGenerator(c: Context): string {
  // Check various headers for real IP (behind proxy)
  return (
    c.req.header('CF-Connecting-IP') ||
    c.req.header('X-Real-IP') ||
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'anonymous'
  );
}

/**
 * Create rate limiting middleware
 * Uses Redis if available, falls back to in-memory
 */
export function rateLimit(config: RateLimitConfig) {
  const {
    windowMs,
    max,
    keyGenerator = defaultKeyGenerator,
    message = 'Too many requests, please try again later',
    skip,
    prefix = 'rl',
    failOpen = true, // Default to fail-open for backwards compatibility
  } = config;

  const windowSeconds = Math.ceil(windowMs / 1000);
  const store = getRateLimitStore();

  return async (c: Context, next: Next) => {
    // Check if should skip rate limiting
    if (skip && skip(c)) {
      await next();
      return;
    }

    const clientKey = keyGenerator(c);
    const key = `${prefix}:${clientKey}`;

    try {
      // Increment counter
      const count = await store.incr(key);

      // Set expiry on first request in window
      if (count === 1) {
        await store.expire(key, windowSeconds);
      }

      // Get TTL for reset time
      const ttl = await store.ttl(key);
      const resetAt = Math.ceil(Date.now() / 1000) + Math.max(ttl, 0);

      // Set rate limit headers
      c.header('X-RateLimit-Limit', String(max));
      c.header('X-RateLimit-Remaining', String(Math.max(0, max - count)));
      c.header('X-RateLimit-Reset', String(resetAt));
      c.header('X-RateLimit-Backend', isUsingRedis() ? 'redis' : 'memory');

      // Check if rate limited
      if (count > max) {
        const retryAfter = Math.max(ttl, 1);
        c.header('Retry-After', String(retryAfter));

        logger.warn(
          { key: clientKey, count, max, backend: isUsingRedis() ? 'redis' : 'memory' },
          'Rate limit exceeded'
        );

        // SECURITY: Log rate limit violation for monitoring
        const jwtPayload = c.get('jwtPayload');
        logSecurityEvent('security.rate_limit_exceeded', {
          userId: jwtPayload?.sub,
          ip: clientKey,
          path: c.req.path,
          method: c.req.method,
          details: { count, max, prefix },
        });

        return c.json(
          {
            error: message,
            retry_after: retryAfter,
          },
          429
        );
      }

      await next();
    } catch (error) {
      // SECURITY: Handle store errors based on failOpen configuration
      logger.error(
        { error, key, failOpen, backend: isUsingRedis() ? 'redis' : 'memory' },
        `Rate limit store error - ${failOpen ? 'allowing' : 'blocking'} request`
      );

      // Log security event for potential attack detection
      logSecurityEvent('security.rate_limit_store_error', {
        ip: clientKey,
        path: c.req.path,
        method: c.req.method,
        details: {
          prefix,
          failOpen,
          error: String(error),
        },
      });

      if (failOpen) {
        // Fail-open: allow request through (default for non-sensitive endpoints)
        await next();
      } else {
        // Fail-closed: reject request (recommended for auth/sensitive endpoints)
        return c.json(
          {
            error: 'Service temporarily unavailable',
            message: 'Rate limiting service is experiencing issues. Please try again.',
          },
          503
        );
      }
    }
  };
}

/**
 * Pre-configured rate limiters
 */

/**
 * Paths to skip rate limiting (health probes)
 */
const HEALTH_PATHS = ['/health', '/ready', '/metrics'];

/**
 * Check if path should skip rate limiting
 */
function isHealthPath(path: string): boolean {
  return HEALTH_PATHS.includes(path);
}

/** Standard API rate limit: 100 requests per minute */
export const apiRateLimit = rateLimit({
  windowMs: 60_000,
  max: 100,
  skip: (c) => isHealthPath(c.req.path),
});

/** Stricter limit for public auth endpoints (login attempts): 10 per minute */
export const authRateLimit = rateLimit({
  windowMs: 60_000,
  max: 10,
  prefix: 'rl:auth',
  message: 'Too many authentication attempts, please try again later',
  // SECURITY: Fail-closed for auth to prevent brute-force during store outages
  failOpen: false,
});

/** Token exchange rate limit: 60 per minute (protected by FRONTEND_SECRET) */
export const tokenExchangeRateLimit = rateLimit({
  windowMs: 60_000,
  max: 60,
  prefix: 'rl:token',
  message: 'Too many token requests, please try again later',
});

/** Relaxed limit for webhooks: 500 per minute */
export const webhookRateLimit = rateLimit({
  windowMs: 60_000,
  max: 500,
});

/** Very strict for sensitive operations: 5 per minute */
export const sensitiveRateLimit = rateLimit({
  windowMs: 60_000,
  max: 5,
  message: 'Rate limit exceeded for sensitive operation',
  prefix: 'rl:sensitive',
  // SECURITY: Fail-closed for sensitive operations
  failOpen: false,
});

/** Per-tenant rate limit (uses tenant ID as key) */
export const tenantRateLimit = rateLimit({
  windowMs: 60_000,
  max: 200,
  keyGenerator: (c) => c.get('tenant')?.id || defaultKeyGenerator(c),
});

/**
 * Plan-based rate limits
 * Enterprise tenants get significantly higher limits
 */
export const PLAN_RATE_LIMITS = {
  free: {
    api: 60,           // 60 requests/minute
    auth: 5,           // 5 auth attempts/minute
    backup: 5,         // 5 backup operations/minute
    migration: 2,      // 2 migration operations/minute
    snipara: 10,       // 10 context queries/minute
  },
  pro: {
    api: 200,          // 200 requests/minute
    auth: 15,          // 15 auth attempts/minute
    backup: 20,        // 20 backup operations/minute
    migration: 10,     // 10 migration operations/minute
    snipara: 100,      // 100 context queries/minute
  },
  enterprise: {
    api: 1000,         // 1000 requests/minute
    auth: 50,          // 50 auth attempts/minute
    backup: 100,       // 100 backup operations/minute
    migration: 50,     // 50 migration operations/minute
    snipara: -1,       // Unlimited context queries
  },
} as const;

export type PlanType = keyof typeof PLAN_RATE_LIMITS;
export type RateLimitCategory = keyof typeof PLAN_RATE_LIMITS.free;

/**
 * Get rate limit for a specific plan and category
 */
export function getPlanRateLimit(plan: PlanType, category: RateLimitCategory): number {
  return PLAN_RATE_LIMITS[plan]?.[category] ?? PLAN_RATE_LIMITS.free[category];
}

/**
 * Categories that should fail-closed (security-critical)
 */
const FAIL_CLOSED_CATEGORIES: RateLimitCategory[] = ['auth'];

/**
 * Create plan-aware rate limiter
 * Applies different limits based on tenant plan
 * Uses Redis if available, falls back to in-memory
 */
export function planBasedRateLimit(category: RateLimitCategory) {
  const store = getRateLimitStore();
  const windowSeconds = 60; // 1 minute window
  // SECURITY: Auth category fails closed to prevent brute-force during outages
  const failOpen = !FAIL_CLOSED_CATEGORIES.includes(category);

  return async (c: Context, next: Next) => {
    // Get tenant info
    const jwtPayload = c.get('jwtPayload');
    const tenantId = jwtPayload?.tenant_id || c.req.header('X-Tenant-ID') || 'anonymous';

    // Get plan from context or default to free
    const plan = (c.get('tenantPlan') as PlanType) || 'free';
    const maxRequests = getPlanRateLimit(plan, category);

    // Enterprise with unlimited gets a pass
    if (maxRequests === -1) {
      await next();
      return;
    }

    const key = `rl:plan:${category}:${tenantId}`;

    try {
      // Increment counter
      const count = await store.incr(key);

      // Set expiry on first request in window
      if (count === 1) {
        await store.expire(key, windowSeconds);
      }

      // Get TTL for reset time
      const ttl = await store.ttl(key);
      const resetAt = Math.ceil(Date.now() / 1000) + Math.max(ttl, 0);

      // Set headers
      c.header('X-RateLimit-Limit', String(maxRequests));
      c.header('X-RateLimit-Remaining', String(Math.max(0, maxRequests - count)));
      c.header('X-RateLimit-Reset', String(resetAt));
      c.header('X-RateLimit-Plan', plan);
      c.header('X-RateLimit-Backend', isUsingRedis() ? 'redis' : 'memory');

      // Check if rate limited
      if (count > maxRequests) {
        const retryAfter = Math.max(ttl, 1);
        c.header('Retry-After', String(retryAfter));

        logger.warn(
          { tenantId, category, count, max: maxRequests, plan },
          'Plan-based rate limit exceeded'
        );

        return c.json(
          {
            error: `Rate limit exceeded for ${category}. Upgrade to a higher plan for increased limits.`,
            retry_after: retryAfter,
            current_plan: plan,
            upgrade_url: 'https://app.vaultbrix.com/billing',
          },
          429
        );
      }

      await next();
    } catch (error) {
      // SECURITY: Handle store errors based on category sensitivity
      logger.error(
        { error, key, category, failOpen, backend: isUsingRedis() ? 'redis' : 'memory' },
        `Plan rate limit store error - ${failOpen ? 'allowing' : 'blocking'} request`
      );

      // Log security event for potential attack detection
      logSecurityEvent('security.rate_limit_store_error', {
        userId: jwtPayload?.sub,
        ip: c.req.header('CF-Connecting-IP') || c.req.header('X-Real-IP') || 'unknown',
        path: c.req.path,
        method: c.req.method,
        details: {
          category,
          tenantId,
          plan,
          failOpen,
          error: String(error),
        },
      });

      if (failOpen) {
        // Fail-open: allow request through
        await next();
      } else {
        // Fail-closed: reject request (for auth category)
        return c.json(
          {
            error: 'Service temporarily unavailable',
            message: 'Rate limiting service is experiencing issues. Please try again.',
          },
          503
        );
      }
    }
  };
}
