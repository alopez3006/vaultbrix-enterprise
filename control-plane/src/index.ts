import { Hono } from 'hono';
import './types/hono'; // Type declarations for context variables
import { projectsRouter } from './routes/projects';
import { tenantDataRouter } from './routes/tenant-data';
import { mcpRouter } from './routes/mcp';
import { billingRouter } from './routes/billing';
import { dashboardRouter } from './routes/dashboard';
import { branchesRouter } from './routes/branches';
import { backupsRouter } from './routes/backups';
import { migrationsRouter } from './routes/migrations';
import { recoveryRouter } from './routes/recovery';
import { domainsRouter } from './routes/domains';
import { internalRouter } from './routes/internal';
import { mcpManagementRouter } from './routes/mcp-management';
import { usersRouter } from './routes/users';
import { storageRouter } from './routes/storage';
import { functionsRouter } from './routes/functions';
import { databaseRouter } from './routes/database';
import { authSettingsRouter } from './routes/auth-settings';
import { authRouter } from './routes/auth';
import { settingsRouter } from './routes/settings';
import { adminRouter } from './routes/admin';
import { apiKeysRouter } from './routes/api-keys';
import { healthRouter } from './routes/health';
import { docsRouter } from './routes/docs';
import { waitlistRouter } from './routes/waitlist';
import licensingRouter from './routes/licensing';
import { ipRestrictionsRouter, adminIpRestrictionsRouter } from './routes/ip-restrictions';
// SOC 2 Compliance Routes
import { securityRouter } from './routes/security';
import { accessReviewsRouter } from './routes/access-reviews';
import { recoveryTestingRouter } from './routes/recovery-testing';
import { createScheduledTasksRoutes } from './routes/scheduledTasks';
import { authMiddleware } from './middleware/auth';
import { scheduler } from './scheduler';
import { sql } from './db/queries';
import { logger } from './lib/logger';

// Middleware imports
import { corsMiddleware } from './config/cors';
import { securityHeadersMiddleware } from './middleware/securityHeaders';
import { apiRateLimit } from './middleware/rateLimit';
import { requestLoggingMiddleware } from './middleware/logging';
import { blacklistMiddleware } from './middleware/ipRestrictions';

// Sentry error tracking
import {
  initSentry,
  sentryMiddleware,
  captureError,
  flushSentry,
  closeSentry,
} from './lib/sentry';

// Initialize Sentry early (before other initialization)
initSentry();

const app = new Hono();

// =============================================================================
// MIDDLEWARE STACK (order matters)
// =============================================================================

// 1. Security headers (applied first)
app.use('*', securityHeadersMiddleware);

// 2. Sentry error tracking context
app.use('*', sentryMiddleware());

// 3. Request logging with request ID
app.use('*', requestLoggingMiddleware);

// 4. CORS handling
app.use('*', corsMiddleware);

// 5. Rate limiting (global)
app.use('*', apiRateLimit);

// 6. IP blacklist check (platform-wide)
app.use('*', blacklistMiddleware());

// =============================================================================
// HEALTH CHECK ROUTES (before middleware - no auth, no rate limit)
// =============================================================================

// Health check routes (liveness, readiness, metrics)
app.route('/', healthRouter);

// =============================================================================
// PUBLIC ROUTES (no auth required)
// =============================================================================

// Root - API info
app.get('/', (c) =>
  c.json({
    service: 'vaultbrix-control-plane',
    version: '0.4.0',
    endpoints: {
      health: 'GET /health (liveness probe)',
      ready: 'GET /ready (readiness probe with dependency checks)',
      metrics: 'GET /metrics (Prometheus format)',
      projects: 'GET|POST /api/v1/projects (JWT Bearer token)',
      branches: 'GET|POST /api/v1/projects/:projectId/branches',
      backups: 'GET|POST /api/v1/projects/:projectId/backups',
      migrations: 'GET|POST /api/v1/projects/:projectId/migrations',
      recovery: 'GET|POST /api/v1/projects/:projectId/recovery',
      domains: 'GET|POST /api/v1/projects/:projectId/domains (custom domains)',
      users: 'GET|POST /api/v1/users (invite, roles, permissions)',
      storage: 'GET|POST /api/v1/storage/buckets (buckets, policies)',
      functions: 'GET|POST /api/v1/functions (edge functions, deploy)',
      database: 'GET|POST /api/v1/database (tables, data, SQL editor)',
      auth: 'GET|PATCH /api/v1/auth (providers, security, email settings)',
      settings: 'GET|PATCH /api/v1/settings (email preferences, project settings)',
      apiKeys: 'GET|POST /api/v1/api-keys (MCP API key management)',
      security: 'GET|POST /api/v1/projects/:projectId/security/* (SOC 2 CC7.2 - alerts, audit logs)',
      accessReviews: 'GET|POST /api/v1/projects/:projectId/access-reviews/* (SOC 2 CC6.3)',
      recoveryTesting: 'GET|POST /api/v1/projects/:projectId/recovery-testing/* (SOC 2 A1.2)',
      admin: 'GET|POST /api/v1/admin/* (super admin only - cross-tenant)',
      ipBlacklist: 'GET|POST /api/v1/admin/ip-blacklist (platform-wide IP blocking)',
      ipRestrictions: 'GET|POST /api/v1/projects/:projectId/ip-restrictions (per-tenant IP whitelist)',
      scheduledTasks: 'GET|POST /api/v1/admin/scheduled-tasks/* (SOC 2 compliance automation)',
      tenant: 'GET|POST /api/v1/tenant/* (X-Tenant-ID header)',
      mcp: 'GET /mcp/:tenantSlug/* (MCP Context Engine)',
      mcpManage: 'GET|POST /mcp-manage/* (MCP Management - LLM database ops)',
      billing: 'GET|POST /api/v1/billing/* (Stripe integration)',
      licenses: 'GET|POST /api/v1/licenses/* (Self-hosted licensing)',
      dashboard: 'GET /dashboard/* (Status & metrics)',
      docs: 'GET /api/docs (Swagger UI - API documentation)',
    },
    auth: {
      method: 'JWT Bearer token or X-API-Key header',
      tokenEndpoint: 'POST /auth/token',
      refreshEndpoint: 'POST /auth/refresh',
    },
  })
);

// Scheduler status
app.get('/scheduler/status', (c) => c.json(scheduler.getStatus()));

// Auth routes (token exchange, refresh - no JWT required)
app.route('/auth', authRouter);

// API Documentation (Swagger UI)
app.route('/api/docs', docsRouter);

// On-demand TLS verification for Caddy (no auth - called by Caddy internally)
// Returns 200 if domain is a valid tenant subdomain, 403 otherwise
app.get('/api/v1/domains/verify', async (c) => {
  const domain = c.req.query('domain');

  if (!domain) {
    return c.text('Missing domain parameter', 400);
  }

  // Check if it matches *.api.vaultbrix.com pattern
  const match = domain.match(/^([a-z0-9-]+)\.api\.vaultbrix\.com$/);
  if (!match) {
    logger.debug({ domain }, 'Domain verification failed: invalid pattern');
    return c.text('Invalid domain pattern', 403);
  }

  const tenantSlug = match[1];

  // Verify tenant exists in database
  try {
    const result = await sql`
      SELECT id FROM _vaultbrix.tenants
      WHERE slug = ${tenantSlug}
      AND status IN ('active', 'provisioning')
      LIMIT 1
    `;

    if (result.length > 0) {
      logger.info({ domain, tenantSlug }, 'Domain verified for TLS certificate');
      return c.text('OK', 200);
    } else {
      logger.debug({ domain, tenantSlug }, 'Domain verification failed: tenant not found');
      return c.text('Tenant not found', 403);
    }
  } catch (error) {
    logger.error({ domain, tenantSlug, error }, 'Domain verification error');
    return c.text('Internal error', 500);
  }
});

// =============================================================================
// PROTECTED ROUTES
// =============================================================================

// Admin API routes (require JWT auth with admin role)
app.route('/api/v1/projects', projectsRouter);

// Project feature routes (nested under projects)
const projectFeatures = new Hono();
projectFeatures.route('/:projectId/branches', branchesRouter);
projectFeatures.route('/:projectId/backups', backupsRouter);
projectFeatures.route('/:projectId/migrations', migrationsRouter);
projectFeatures.route('/:projectId/recovery', recoveryRouter);
projectFeatures.route('/:projectId/domains', domainsRouter);
// SOC 2 Compliance Routes
projectFeatures.route('/:projectId/security', securityRouter);
projectFeatures.route('/:projectId/access-reviews', accessReviewsRouter);
projectFeatures.route('/:projectId/recovery-testing', recoveryTestingRouter);
// IP Restrictions (Business+ feature)
projectFeatures.route('/:projectId/ip-restrictions', ipRestrictionsRouter);
app.route('/api/v1/projects', projectFeatures);

// Internal routes (for infrastructure - Caddy on-demand TLS validation)
app.route('/internal', internalRouter);

// Tenant API routes (require X-Tenant-ID header or subdomain)
app.route('/api/v1/tenant', tenantDataRouter);

// MCP Context Engine routes (Snipara integration)
app.route('/mcp', mcpRouter);

// MCP Management routes (LLM database management)
app.route('/mcp-manage', mcpManagementRouter);

// Billing routes (Stripe integration)
app.route('/api/v1/billing', billingRouter);

// Licensing routes (Self-hosted license management)
// Public endpoints: /validate, /activate, /trial, /pricing
// Admin endpoints require auth: /, /:id, /checkout, etc.
app.route('/api/v1/licenses', licensingRouter);

// Dashboard routes (Status & metrics)
app.route('/dashboard', dashboardRouter);

// Users management routes (invite, roles, permissions)
app.route('/api/v1/users', usersRouter);

// Storage routes (buckets, policies)
app.route('/api/v1/storage', storageRouter);

// Edge Functions routes (deploy, versions, logs)
app.route('/api/v1/functions', functionsRouter);

// Database routes (tables, data, SQL editor)
app.route('/api/v1/database', databaseRouter);

// Auth settings routes (providers, security, email)
app.route('/api/v1/auth', authSettingsRouter);

// Settings routes (email preferences, project settings)
app.route('/api/v1/settings', settingsRouter);

// API Keys routes (MCP API key management)
app.route('/api/v1/api-keys', apiKeysRouter);

// SOC 2 Compliance Routes (tenant-scoped via X-Tenant-ID header)
app.route('/api/v1/security', securityRouter);
app.route('/api/v1/access-reviews', accessReviewsRouter);
app.route('/api/v1/recovery-testing', recoveryTestingRouter);

// Admin routes (super admin only - cross-tenant access)
app.route('/api/v1/admin', adminRouter);

// Scheduled Tasks routes (admin only - compliance automation)
app.route('/api/v1/admin/scheduled-tasks', createScheduledTasksRoutes());

// IP Blacklist routes (super admin only)
app.route('/api/v1/admin/ip-blacklist', adminIpRestrictionsRouter);

// Waitlist routes (public - no auth required)
app.route('/api/v1/waitlist', waitlistRouter);

// =============================================================================
// ERROR HANDLING
// =============================================================================

app.onError((err, c) => {
  const requestId = c.get('requestId') || crypto.randomUUID();

  // Log the full error
  logger.error(
    {
      err,
      requestId,
      path: c.req.path,
      method: c.req.method,
    },
    'Request error'
  );

  // Determine status code
  const status = (err as any).status || 500;

  // Capture 5xx errors in Sentry (client errors are expected)
  if (status >= 500) {
    const jwtPayload = c.get('jwtPayload');
    captureError(err, {
      requestId,
      tenantId: jwtPayload?.tenant_id || c.req.header('X-Tenant-ID'),
      userId: jwtPayload?.sub,
      path: c.req.path,
      method: c.req.method,
      extra: {
        status,
        userAgent: c.req.header('User-Agent'),
      },
    });
  }

  // For client errors (4xx), expose the message
  // For server errors (5xx), return generic message
  const message = status < 500 ? err.message : 'An internal error occurred';

  return c.json(
    {
      error: message,
      request_id: requestId,
    },
    status
  );
});

// Not found handler
app.notFound((c) => {
  const requestId = c.get('requestId') || crypto.randomUUID();
  return c.json(
    {
      error: 'Not found',
      request_id: requestId,
    },
    404
  );
});

// =============================================================================
// SERVER STARTUP & GRACEFUL SHUTDOWN
// =============================================================================

const port = Number(process.env.PORT) || 4100;

logger.info({ port }, 'Vaultbrix Control Plane starting');

// Graceful shutdown state
let isShuttingDown = false;

/**
 * Graceful shutdown handler
 * - Stops accepting new requests
 * - Stops background scheduler
 * - Closes database connections
 * - Waits for in-flight requests to complete
 */
async function gracefulShutdown(signal: string) {
  if (isShuttingDown) {
    logger.warn({ signal }, 'Shutdown already in progress, ignoring signal');
    return;
  }

  isShuttingDown = true;
  logger.info({ signal }, 'Graceful shutdown initiated');

  try {
    // 1. Stop scheduler (stop accepting new background jobs)
    logger.info('Stopping scheduler...');
    scheduler.stop();

    // 2. Wait for in-flight requests (give 10 seconds)
    logger.info('Waiting for in-flight requests to complete...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // 3. Flush Sentry events
    logger.info('Flushing Sentry events...');
    await flushSentry(2000);

    // 4. Close database connections
    logger.info('Closing database connections...');
    await sql.end({ timeout: 5 });

    // 5. Close Sentry
    await closeSentry();

    logger.info('Shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Error during shutdown');
    process.exit(1);
  }
}

// Register signal handlers
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGQUIT', () => gracefulShutdown('SIGQUIT'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught exception - shutting down');
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise: String(promise) }, 'Unhandled promise rejection');
  // Don't exit on unhandled rejection, just log
});

// Export app for testing
export { app };

// Export for Bun
export default {
  port,
  fetch: app.fetch,
};
