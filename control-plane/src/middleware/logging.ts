import { Context, Next } from 'hono';
import { httpLogger, createRequestLogger } from '../lib/logger';

/**
 * Request logging middleware
 * - Generates unique request ID
 * - Logs request start and completion
 * - Tracks duration
 * - Adds request ID header to response
 */
export async function requestLoggingMiddleware(c: Context, next: Next) {
  // Generate unique request ID
  const requestId = crypto.randomUUID();
  c.set('requestId', requestId);

  // Add request ID to response headers
  c.header('X-Request-ID', requestId);

  const start = Date.now();
  const method = c.req.method;
  const path = c.req.path;

  // Get client IP
  const clientIp =
    c.req.header('CF-Connecting-IP') ||
    c.req.header('X-Real-IP') ||
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';

  // Log request start (debug level)
  httpLogger.debug(
    {
      requestId,
      method,
      path,
      clientIp,
      userAgent: c.req.header('User-Agent'),
    },
    'Request started'
  );

  try {
    await next();
  } finally {
    const duration = Date.now() - start;
    const status = c.res.status;

    // Get tenant if set
    const tenant = c.get('tenant') as { id?: string; slug?: string } | undefined;

    // Log request completion
    const logData = {
      requestId,
      method,
      path,
      status,
      duration,
      clientIp,
      tenantId: tenant?.id,
      tenantSlug: tenant?.slug,
    };

    // Use appropriate log level based on status
    if (status >= 500) {
      httpLogger.error(logData, 'Request completed with error');
    } else if (status >= 400) {
      httpLogger.warn(logData, 'Request completed with client error');
    } else {
      httpLogger.info(logData, 'Request completed');
    }
  }
}

/**
 * Create a request-scoped logger and attach to context
 * Use this after requestLoggingMiddleware if you need logger in handlers
 */
export async function attachLoggerMiddleware(c: Context, next: Next) {
  const requestId = c.get('requestId') || crypto.randomUUID();
  const tenant = c.get('tenant') as { id?: string } | undefined;

  const reqLogger = createRequestLogger(requestId, tenant?.id);
  c.set('logger', reqLogger);

  await next();
}
