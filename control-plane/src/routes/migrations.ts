/**
 * Vaultbrix Migration API Routes
 * ===============================
 * RESTful endpoints for migration automation feature.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { migrationService } from '../services/migration';
import { projectAccessMiddleware } from '../middleware/auth';

export const migrationsRouter = new Hono();

// All routes require authentication and project access
migrationsRouter.use('*', projectAccessMiddleware);

// Validation schemas
const analyzeSourceSchema = z.object({
  provider: z.enum([
    'neon', 'supabase', 'planetscale', 'aws_rds',
    'railway', 'render', 'heroku', 'generic_postgres', 'generic_mysql'
  ]),
  connection_string: z.string().min(10),
});

const startMigrationSchema = z.object({
  provider: z.enum([
    'neon', 'supabase', 'planetscale', 'aws_rds',
    'railway', 'render', 'heroku', 'generic_postgres', 'generic_mysql'
  ]),
  connection_string: z.string().min(10),
  options: z.object({
    include_auth: z.boolean().optional(),
    include_storage: z.boolean().optional(),
    include_rls: z.boolean().optional(),
    tables: z.array(z.string()).optional(),
    exclude_tables: z.array(z.string()).optional(),
  }).optional(),
});

// POST /api/v1/projects/:projectId/migrations/analyze - Analyze source
migrationsRouter.post('/analyze', async (c) => {
  // Extract body and provider early for error handling context
  let body: { provider?: string } = {};
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const provider = body.provider || 'generic_postgres';

  try {
    const data = analyzeSourceSchema.parse(body);

    const analysis = await migrationService.analyzeSource(data);

    return c.json({
      success: true,
      analysis,
      estimated_time_minutes: analysis.estimated_time_minutes,
      warnings: analysis.warnings,
    });
  } catch (error: unknown) {
    const err = error as Error & { name?: string; code?: string; errors?: unknown; cause?: { code?: string } };
    const errMessage = err.message || '';
    const errCode = err.code || err.cause?.code || '';

    // Provider-specific IP whitelist instructions
    const ipWhitelistGuide: Record<string, string> = {
      supabase: 'Go to Supabase Dashboard → Project Settings → Database → Network Restrictions → Add IP: 84.234.19.42',
      neon: 'Go to Neon Console → Your Project → Settings → IP Allow → Add IP: 84.234.19.42',
      aws_rds: 'Go to AWS RDS Console → Security Group → Inbound Rules → Add PostgreSQL rule for 84.234.19.42/32',
      railway: 'Go to Railway Dashboard → Your Project → Database Settings → Enable Public Networking',
      render: 'Go to Render Dashboard → Your Database → Access Control → Add IP: 84.234.19.42',
      planetscale: 'PlanetScale typically allows all IPs. Check your branch settings if you have IP restrictions enabled.',
      heroku: 'Heroku databases typically allow all IPs. Check your Private Space settings if applicable.',
      generic_postgres: 'Add 84.234.19.42/32 to your pg_hba.conf and ensure port 5432 is open in your firewall.',
      generic_mysql: 'Ensure port 3306 is open in your firewall and the user has remote access privileges.',
    };

    // Zod validation errors
    if (err.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: err.errors }, 400);
    }

    // Connection string format errors
    if (errMessage.includes('Invalid connection string') || errMessage.includes('Invalid URL')) {
      const formatExamples: Record<string, string> = {
        supabase: 'postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres',
        neon: 'postgresql://[user]:[password]@[endpoint].neon.tech/[database]?sslmode=require',
        planetscale: 'mysql://[user]:[password]@[host].connect.psdb.cloud/[database]?ssl={"rejectUnauthorized":true}',
        aws_rds: 'postgresql://[user]:[password]@[instance].rds.amazonaws.com:5432/[database]',
        railway: 'postgresql://postgres:[password]@[host].railway.app:5432/railway',
        render: 'postgresql://[user]:[password]@[host].render.com/[database]',
        heroku: 'postgresql://[user]:[password]@[host].amazonaws.com:5432/[database]',
        generic_postgres: 'postgresql://[user]:[password]@[host]:[port]/[database]',
        generic_mysql: 'mysql://[user]:[password]@[host]:[port]/[database]',
      };
      return c.json({
        error: 'Invalid connection string format',
        details: `The connection string format is incorrect. Expected format: ${formatExamples[provider] || formatExamples.generic_postgres}`,
        hint: 'Make sure to URL-encode special characters in your password (e.g., @ becomes %40, : becomes %3A)',
        docs: '/docs/migrations/troubleshooting#invalid-connection-string'
      }, 400);
    }

    // Network/connection errors (check both code and message for various drivers)
    const connectionErrorCodes = ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNRESET', 'EHOSTUNREACH'];
    const connectionErrorPatterns = [
      'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'connection refused',
      'getaddrinfo', 'connect ETIMEDOUT', 'no pg_hba.conf entry',
      'Connection terminated', 'Connection ended unexpectedly'
    ];

    if (connectionErrorCodes.includes(errCode) ||
        connectionErrorPatterns.some(pattern => errMessage.toLowerCase().includes(pattern.toLowerCase()))) {
      return c.json({
        error: 'Connection failed',
        details: 'Unable to connect to source database. The database may be blocking connections from the Vaultbrix server.',
        cause: 'Most database providers block connections from unknown IP addresses by default.',
        solution: ipWhitelistGuide[provider] || 'Add IP 84.234.19.42 to your database allowlist.',
        vaultbrix_ip: '84.234.19.42',
        docs: '/docs/migrations/troubleshooting#connection-failed'
      }, 400);
    }

    // Authentication errors
    if (errMessage.includes('password authentication failed') ||
        errMessage.includes('authentication failed') ||
        errMessage.includes('SCRAM') ||
        errMessage.includes('Access denied')) {
      const authHints: Record<string, string> = {
        supabase: 'Use your database password from Project Settings → Database, not your API key.',
        neon: 'Find your password in Connection Details on the Neon dashboard.',
        aws_rds: 'Verify the master username and password for your RDS instance.',
        railway: 'Copy the password from your Railway database Variables tab.',
        render: 'Check your database credentials in the Render dashboard.',
        planetscale: 'Use the username and password from your PlanetScale branch credentials.',
        heroku: 'Get credentials from your Heroku app Config Vars (DATABASE_URL).',
        generic_postgres: 'Verify the username and password are correct for your PostgreSQL server.',
        generic_mysql: 'Verify the username and password are correct for your MySQL server.',
      };
      return c.json({
        error: 'Authentication failed',
        details: 'Database credentials are incorrect.',
        hint: authHints[provider] || 'Verify the username and password in your connection string.',
        tip: 'If your password contains special characters (@, :, /, etc.), make sure they are URL-encoded.',
        docs: '/docs/migrations/troubleshooting#authentication-failed'
      }, 400);
    }

    // SSL errors
    if (errMessage.includes('SSL') || errMessage.includes('certificate') || errMessage.includes('TLS')) {
      const sslFix = provider === 'generic_postgres' || provider === 'generic_mysql'
        ? 'Try adding ?sslmode=require to the end of your connection string.'
        : `${provider} requires SSL by default. Ensure your connection string includes the SSL parameter.`;
      return c.json({
        error: 'SSL connection error',
        details: 'SSL/TLS connection failed.',
        solution: sslFix,
        example: provider.includes('mysql')
          ? 'mysql://user:pass@host/db?ssl={"rejectUnauthorized":true}'
          : 'postgresql://user:pass@host/db?sslmode=require',
        docs: '/docs/migrations/troubleshooting#ssl-connection-error'
      }, 400);
    }

    // Database not found
    if (errMessage.includes('does not exist') && errMessage.includes('database')) {
      const dbNameHints: Record<string, string> = {
        supabase: 'Supabase databases are typically named "postgres".',
        neon: 'Check your database name in the Neon Console connection details.',
        railway: 'Railway databases are typically named "railway".',
        heroku: 'Heroku database names are random strings - copy the full DATABASE_URL.',
        generic_postgres: 'List databases with: psql -c "\\l" to find the correct name.',
        generic_mysql: 'List databases with: mysql -e "SHOW DATABASES;" to find the correct name.',
      };
      return c.json({
        error: 'Database not found',
        details: 'The specified database does not exist on the server.',
        hint: dbNameHints[provider] || 'Check your provider dashboard for the correct database name.',
        docs: '/docs/migrations/troubleshooting#database-not-found'
      }, 400);
    }

    // Log and return generic error for unexpected issues
    console.error('[Migrations] Analyze error:', {
      message: err.message,
      code: errCode,
      name: err.name,
      provider,
      stack: err.stack?.split('\n').slice(0, 5).join('\n')
    });
    return c.json({
      error: 'Analysis failed',
      details: err.message || 'An unexpected error occurred during analysis',
      docs: '/docs/migrations/troubleshooting'
    }, 500);
  }
});

// POST /api/v1/projects/:projectId/migrations - Start migration
migrationsRouter.post('/', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json();
    const data = startMigrationSchema.parse(body);

    const migration = await migrationService.startMigration(projectId, data);

    return c.json({
      success: true,
      message: 'Migration started',
      migration,
    }, 201);
  } catch (error: unknown) {
    const err = error as Error & { name?: string; code?: string; errors?: unknown };

    if (err.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: err.errors }, 400);
    }
    if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' || err.code === 'ENOTFOUND') {
      return c.json({
        error: 'Connection failed',
        details: 'Unable to connect to source database. Please check the connection string.'
      }, 400);
    }
    console.error('[Migrations] Start migration error:', err);
    return c.json({
      error: 'Migration failed to start',
      details: err.message || 'An unexpected error occurred'
    }, 500);
  }
});

// GET /api/v1/projects/:projectId/migrations - List migrations
migrationsRouter.get('/', async (c) => {
  const projectId = c.req.param('projectId')!;

  try {
    const migrations = await migrationService.listMigrations(projectId);

    return c.json({
      success: true,
      migrations,
      count: migrations.length,
    });
  } catch (error: unknown) {
    console.error('[Migrations] List migrations error:', error);

    // Check if the error is due to missing table (migration not run)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('does not exist') || errorMessage.includes('relation')) {
      // Return empty array if table doesn't exist yet (migration pending)
      return c.json({
        success: true,
        migrations: [],
        count: 0,
        warning: 'Migrations table not initialized. Please run database migrations.',
      });
    }

    return c.json({
      error: 'Failed to list migrations',
      details: errorMessage,
    }, 500);
  }
});

// GET /api/v1/projects/:projectId/migrations/:migrationId - Get migration
migrationsRouter.get('/:migrationId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const migrationId = c.req.param('migrationId')!;

  try {
    const migration = await migrationService.getMigration(projectId, migrationId);

    if (!migration) {
      return c.json({ error: 'Migration not found' }, 404);
    }

    return c.json({ success: true, migration });
  } catch (error: unknown) {
    console.error('[Migrations] Get migration error:', error);
    return c.json({
      error: 'Failed to get migration',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// GET /api/v1/projects/:projectId/migrations/:migrationId/logs - Get logs
migrationsRouter.get('/:migrationId/logs', async (c) => {
  const migrationId = c.req.param('migrationId')!;
  const limit = parseInt(c.req.query('limit') || '100', 10);

  try {
    const logs = await migrationService.getLogs(migrationId, limit);

    return c.json({
      success: true,
      logs,
      count: logs.length,
    });
  } catch (error: unknown) {
    console.error('[Migrations] Get logs error:', error);
    return c.json({
      error: 'Failed to get logs',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// POST /api/v1/projects/:projectId/migrations/:migrationId/cancel - Cancel
migrationsRouter.post('/:migrationId/cancel', async (c) => {
  const projectId = c.req.param('projectId')!;
  const migrationId = c.req.param('migrationId')!;

  try {
    const success = await migrationService.cancelMigration(projectId, migrationId);

    if (!success) {
      return c.json({ error: 'Migration not found or cannot be cancelled' }, 400);
    }

    return c.json({ success: true, message: 'Migration cancelled' });
  } catch (error: unknown) {
    console.error('[Migrations] Cancel migration error:', error);
    return c.json({
      error: 'Failed to cancel migration',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});
