/**
 * Sentry Error Tracking Integration
 * ==================================
 * Provides error tracking, performance monitoring, and alerting for production.
 * Only initializes when SENTRY_DSN is configured.
 */

import * as Sentry from '@sentry/node';
import type { Context, Next } from 'hono';
import { logger } from './logger';

// Track if Sentry is initialized
let isInitialized = false;

/**
 * Initialize Sentry with production settings
 * Only runs if SENTRY_DSN environment variable is set
 */
export function initSentry(): boolean {
  const dsn = process.env.SENTRY_DSN;

  if (!dsn) {
    logger.info('Sentry DSN not configured - error tracking disabled');
    return false;
  }

  try {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || 'development',
      release: `vaultbrix-control-plane@${process.env.npm_package_version || '0.1.0'}`,

      // Performance monitoring
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

      // Profiles for performance (10% of transactions)
      profilesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

      // Server name for identifying instances
      serverName: process.env.HOSTNAME || 'vaultbrix-control-plane',

      // Integrations
      integrations: [
        // Capture console logs at error level
        Sentry.captureConsoleIntegration({ levels: ['error', 'warn'] }),
        // HTTP request tracking
        Sentry.httpIntegration(),
        // PostgreSQL instrumentation (if supported)
        Sentry.postgresIntegration(),
      ],

      // Scrub sensitive data before sending
      beforeSend(event) {
        // Remove sensitive headers
        if (event.request?.headers) {
          delete event.request.headers['authorization'];
          delete event.request.headers['x-api-key'];
          delete event.request.headers['cookie'];
        }

        // Remove sensitive data from breadcrumbs
        if (event.breadcrumbs) {
          event.breadcrumbs = event.breadcrumbs.map((breadcrumb) => {
            if (breadcrumb.data) {
              delete breadcrumb.data.password;
              delete breadcrumb.data.token;
              delete breadcrumb.data.secret;
            }
            return breadcrumb;
          });
        }

        return event;
      },

      // Ignore certain errors
      ignoreErrors: [
        // Ignore 4xx client errors (they're expected)
        /^HTTP 4\d{2}/,
        // Ignore connection resets (client disconnected)
        'ECONNRESET',
        'EPIPE',
        // Ignore cancelled requests
        'Request aborted',
      ],
    });

    isInitialized = true;
    logger.info({ environment: process.env.NODE_ENV }, 'Sentry initialized');
    return true;
  } catch (error) {
    logger.error({ error }, 'Failed to initialize Sentry');
    return false;
  }
}

/**
 * Check if Sentry is initialized
 */
export function isSentryInitialized(): boolean {
  return isInitialized;
}

/**
 * Hono middleware for Sentry error tracking
 * Captures errors and adds request context
 */
export function sentryMiddleware() {
  return async (c: Context, next: Next) => {
    if (!isInitialized) {
      return next();
    }

    const requestId = c.get('requestId') || crypto.randomUUID();

    // Set Sentry scope for this request
    Sentry.withScope(async (scope) => {
      // Add request context
      scope.setTag('request_id', requestId);
      scope.setTag('path', c.req.path);
      scope.setTag('method', c.req.method);

      // Add user context if available (from JWT)
      const jwtPayload = c.get('jwtPayload');
      if (jwtPayload) {
        scope.setUser({
          id: jwtPayload.sub,
          email: jwtPayload.email,
        });
        scope.setTag('tenant_id', jwtPayload.tenant_id || 'none');
        scope.setTag('role', jwtPayload.role);
      }

      // Add tenant context from header
      const tenantId = c.req.header('X-Tenant-ID');
      if (tenantId) {
        scope.setTag('tenant_id', tenantId);
      }
    });

    return next();
  };
}

/**
 * Capture an error with additional context
 */
export function captureError(
  error: Error,
  context?: {
    requestId?: string;
    tenantId?: string;
    userId?: string;
    path?: string;
    method?: string;
    extra?: Record<string, unknown>;
  }
): string | undefined {
  if (!isInitialized) {
    logger.error({ error, ...context }, 'Error captured (Sentry disabled)');
    return undefined;
  }

  return Sentry.withScope((scope) => {
    if (context) {
      if (context.requestId) scope.setTag('request_id', context.requestId);
      if (context.tenantId) scope.setTag('tenant_id', context.tenantId);
      if (context.path) scope.setTag('path', context.path);
      if (context.method) scope.setTag('method', context.method);
      if (context.userId) scope.setUser({ id: context.userId });
      if (context.extra) scope.setExtras(context.extra);
    }

    return Sentry.captureException(error);
  });
}

/**
 * Capture a message (for non-error events)
 */
export function captureMessage(
  message: string,
  level: 'info' | 'warning' | 'error' = 'info',
  context?: Record<string, unknown>
): string | undefined {
  if (!isInitialized) {
    logger.info({ message, level, ...context }, 'Message captured (Sentry disabled)');
    return undefined;
  }

  return Sentry.withScope((scope) => {
    if (context) {
      scope.setExtras(context);
    }
    return Sentry.captureMessage(message, level);
  });
}

/**
 * Add breadcrumb for tracking user actions
 */
export function addBreadcrumb(
  category: string,
  message: string,
  data?: Record<string, unknown>,
  level: 'debug' | 'info' | 'warning' | 'error' = 'info'
): void {
  if (!isInitialized) return;

  Sentry.addBreadcrumb({
    category,
    message,
    data,
    level,
    timestamp: Date.now() / 1000,
  });
}

/**
 * Start a performance transaction
 */
export function startTransaction(
  name: string,
  op: string
): ReturnType<typeof Sentry.startInactiveSpan> | null {
  if (!isInitialized) return null;

  return Sentry.startInactiveSpan({
    name,
    op,
  });
}

/**
 * Flush pending events (for graceful shutdown)
 */
export async function flushSentry(timeout: number = 2000): Promise<boolean> {
  if (!isInitialized) return true;

  try {
    return await Sentry.flush(timeout);
  } catch (error) {
    logger.error({ error }, 'Failed to flush Sentry events');
    return false;
  }
}

/**
 * Close Sentry client (for shutdown)
 */
export async function closeSentry(): Promise<void> {
  if (!isInitialized) return;

  await Sentry.close(2000);
  isInitialized = false;
  logger.info('Sentry closed');
}

// Export Sentry directly for advanced usage
export { Sentry };
