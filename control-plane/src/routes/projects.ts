import { Hono } from 'hono';
import { z } from 'zod';
import { provisioner } from '../services/provisioner';
import { schemaQueries } from '../db/queries';
import { flexibleAuthMiddleware, requireRole, projectAccessMiddleware, VaultbrixJWTPayload } from '../middleware/auth';
import { logger } from '../lib/logger';

export const projectsRouter = new Hono();

// =============================================================================
// Authentication Middleware - All routes require authentication (JWT or API Key)
// =============================================================================
projectsRouter.use('*', flexibleAuthMiddleware);

// Project-specific routes require ownership verification
projectsRouter.use('/:id', projectAccessMiddleware);
projectsRouter.use('/:id/*', projectAccessMiddleware);

// Validation schemas
const createProjectSchema = z.object({
  name: z.string().min(1).max(255),
  ownerEmail: z.string().email(),
  slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(63).optional(),
  plan: z.enum(['free', 'pro', 'enterprise']).optional(),
});

// POST /api/v1/projects - Create new project/tenant
// Requires authenticated user - uses JWT email as owner
projectsRouter.post('/', async (c) => {
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  try {
    const body = await c.req.json();
    const data = createProjectSchema.parse(body);

    // Use authenticated user's email as owner (unless admin specifies different)
    const ownerEmail = jwtPayload.role === 'admin' && data.ownerEmail
      ? data.ownerEmail
      : jwtPayload.email;

    const tenant = await provisioner.createTenant({
      ...data,
      ownerEmail,
    });

    logger.info({ userId: jwtPayload.sub, projectId: tenant.id }, 'Project created');

    return c.json({
      success: true,
      project: tenant,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('duplicate key')) {
      return c.json({ error: 'Project slug already exists' }, 409);
    }
    throw error;
  }
});

// GET /api/v1/projects - List projects
// Admin/service: all projects, User: only owned projects
projectsRouter.get('/', async (c) => {
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;
  const status = c.req.query('status');

  let projects = await provisioner.listTenants(status);

  // Filter to owned projects for regular users
  if (jwtPayload.role !== 'admin' && jwtPayload.role !== 'service' && !jwtPayload.is_super_admin) {
    projects = projects.filter(p => p.ownerEmail === jwtPayload.email);
  }

  return c.json({
    success: true,
    projects,
    count: projects.length,
  });
});

// GET /api/v1/projects/:id - Get project details
projectsRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const project = await provisioner.getTenant(id);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  return c.json({
    success: true,
    project,
  });
});

// Validation schema for project updates
const updateProjectSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  displayName: z.string().max(255).optional(),
});

// PATCH /api/v1/projects/:id - Update project metadata
projectsRouter.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  try {
    const body = await c.req.json();
    const data = updateProjectSchema.parse(body);

    const project = await provisioner.updateTenant(id, data);

    if (!project) {
      return c.json({ error: 'Project not found' }, 404);
    }

    logger.info({ userId: jwtPayload.sub, projectId: id }, 'Project updated');

    return c.json({
      success: true,
      project,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// DELETE /api/v1/projects/:id - Delete project
projectsRouter.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const dropSchema = c.req.query('dropSchema') === 'true';

  const success = await provisioner.deleteTenant(id, dropSchema);

  if (!success) {
    return c.json({ error: 'Project not found or already deleted' }, 404);
  }

  return c.json({
    success: true,
    message: 'Project deleted',
    schemaDropped: dropSchema,
  });
});

// POST /api/v1/projects/:id/pause - Pause project
projectsRouter.post('/:id/pause', async (c) => {
  const id = c.req.param('id');
  const project = await provisioner.pauseTenant(id);

  if (!project) {
    return c.json({ error: 'Project not found or not active' }, 404);
  }

  return c.json({
    success: true,
    project,
    message: 'Project paused',
  });
});

// POST /api/v1/projects/:id/resume - Resume project
projectsRouter.post('/:id/resume', async (c) => {
  const id = c.req.param('id');
  const project = await provisioner.resumeTenant(id);

  if (!project) {
    return c.json({ error: 'Project not found or not paused' }, 404);
  }

  return c.json({
    success: true,
    project,
    message: 'Project resumed',
  });
});

// GET /api/v1/projects/:id/keys - Get project API keys
projectsRouter.get('/:id/keys', async (c) => {
  const id = c.req.param('id');
  const project = await provisioner.getTenant(id);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  // Get keys from environment or generate based on project
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY || '';

  return c.json({
    success: true,
    keys: [
      {
        name: 'anon (public)',
        key: anonKey || 'Key not configured',
        description: 'Safe to use in browsers. RLS policies apply.',
        created: project.createdAt,
        secret: false,
      },
      {
        name: 'service_role (secret)',
        key: 'Available in server environment only',
        description: 'Never expose in client code. Bypasses RLS.',
        created: project.createdAt,
        secret: true,
      },
    ],
  });
});

// GET /api/v1/projects/:id/connection - Get tenant-specific Supabase connection details
// Returns URLs and keys for connecting to the tenant's isolated Supabase instance
projectsRouter.get('/:id/connection', async (c) => {
  const id = c.req.param('id');
  const project = await provisioner.getTenant(id);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  // Base domain for tenant-specific APIs (SOC 2 CC6.1 compliant isolation)
  const baseDomain = process.env.VAULTBRIX_DOMAIN || 'vaultbrix.com';
  const tenantSlug = project.slug;

  // Tenant-specific Supabase URL (e.g., https://swaploom.api.vaultbrix.com)
  const supabaseUrl = `https://${tenantSlug}.api.${baseDomain}`;

  // Shared anon key (same key, but db-pre-request ensures tenant isolation via JWT tenant_id)
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY || '';

  // Database connection details
  const dbHost = process.env.DATABASE_EXTERNAL_HOST || `db.${baseDomain}`;
  const dbPort = parseInt(process.env.DATABASE_EXTERNAL_PORT || '5433') || 5433;
  const dbUser = `tenant_${tenantSlug}`;
  const dbSchema = `tenant_${tenantSlug}`;
  // CRITICAL: Schema parameter is REQUIRED - data lives in tenant schema, not public
  const connParams = `?sslmode=disable&schema=${dbSchema}`;

  return c.json({
    success: true,
    project: {
      id: project.id,
      slug: tenantSlug,
      name: project.name,
    },
    supabase: {
      // Tenant-isolated Supabase URLs
      url: supabaseUrl,
      anonKey: anonKey || 'Key not configured',
      // Individual service URLs
      restUrl: `${supabaseUrl}/rest/v1`,
      realtimeUrl: `wss://${tenantSlug}.api.${baseDomain}/realtime/v1`,
      authUrl: `${supabaseUrl}/auth/v1`,
      storageUrl: `${supabaseUrl}/storage/v1`,
      functionsUrl: `${supabaseUrl}/functions/v1`,
    },
    database: {
      host: dbHost,
      port: dbPort,
      database: 'postgres',
      user: dbUser,
      schema: dbSchema,
      // Connection string template (password redacted) - INCLUDES schema parameter
      connectionString: `postgresql://${dbUser}:[PASSWORD]@${dbHost}:${dbPort}/postgres${connParams}`,
      _note: 'The schema parameter is REQUIRED. Your data lives in the tenant_* schema, not public.',
    },
    // Environment variable template for client apps
    envTemplate: {
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey || '[ANON_KEY]',
      // Connection strings include schema parameter - REQUIRED for correct table access
      DATABASE_URL: `postgresql://${dbUser}:[PASSWORD]@${dbHost}:${dbPort}/postgres${connParams}`,
      DIRECT_URL: `postgresql://${dbUser}:[PASSWORD]@${dbHost}:${dbPort}/postgres${connParams}`,
    },
    // Important migration notes
    _migrationNotes: [
      'The schema parameter (&schema=tenant_*) is REQUIRED in all connection strings.',
      'Data is stored in tenant-specific schemas, not the public schema.',
      'Using a connection string without the schema parameter will result in empty tables.',
      'See docs/migrations/TENANT_SCHEMA_GUIDE.md for more details.',
    ],
  });
});

// GET /api/v1/projects/:id/database/config - Get database connection config
projectsRouter.get('/:id/database/config', async (c) => {
  const id = c.req.param('id');
  const revealPassword = c.req.query('reveal') === 'true';
  const project = await provisioner.getTenant(id);

  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  // External database configuration for users to connect
  // DATABASE_EXTERNAL_HOST should be set to the external hostname (e.g., db.vaultbrix.com)
  // If not set, falls back to VPS IP or localhost for development
  const externalHost = process.env.DATABASE_EXTERNAL_HOST
    || process.env.VPS_IP
    || (process.env.NODE_ENV === 'production' ? 'db.vaultbrix.com' : 'localhost');

  // Direct connection port (5433) bypasses pooler - required for tenant-specific users
  // Pooler (5432/6543) only knows about the main vaultbrix-prod tenant, not tenant_* users
  const externalPort = parseInt(process.env.DATABASE_EXTERNAL_PORT || '5433') || 5433;
  const poolerPort = parseInt(process.env.DATABASE_POOLER_PORT || '6543') || 6543;

  // Database name and tenant-specific user
  const database = 'postgres';
  const user = `tenant_${project.slug}`; // Tenant role: tenant_{slug}
  const schema = `tenant_${project.slug}`; // Schema must match the user/role name

  // Connection parameters that MUST be included
  // - sslmode=disable: Internal network, no SSL required
  // - schema: CRITICAL - data lives in tenant schema, not public
  const connParams = `?sslmode=disable&schema=${schema}`;

  // Get actual password if requested
  let password = '••••••••';
  let connectionString = `postgresql://${user}:[YOUR-PASSWORD]@${externalHost}:${externalPort}/${database}${connParams}`;
  let poolerString = `postgresql://${user}:[YOUR-PASSWORD]@${externalHost}:${poolerPort}/${database}${connParams}`;

  // Track if password was successfully revealed
  let passwordAvailable = false;

  if (revealPassword) {
    const actualPassword = await provisioner.getTenantPassword(id);
    if (actualPassword) {
      password = actualPassword;
      passwordAvailable = true;
      connectionString = `postgresql://${user}:${actualPassword}@${externalHost}:${externalPort}/${database}${connParams}`;
      poolerString = `postgresql://${user}:${actualPassword}@${externalHost}:${poolerPort}/${database}${connParams}`;
    }
  }

  return c.json({
    host: externalHost,
    port: externalPort,
    database,
    user,
    password,
    passwordAvailable, // true if password was revealed, false if not stored
    poolerEnabled: true,
    poolerPort,
    projectSlug: project.slug,
    schemaName: schema,
    // Connection strings (INCLUDES schema parameter - REQUIRED for tenant isolation)
    connectionString,
    poolerString,
    // Templates (always with placeholder, includes schema)
    connectionStringTemplate: `postgresql://${user}:[YOUR-PASSWORD]@${externalHost}:${externalPort}/${database}${connParams}`,
    poolerStringTemplate: `postgresql://${user}:[YOUR-PASSWORD]@${externalHost}:${poolerPort}/${database}${connParams}`,
    // Important note for users
    _note: 'The schema parameter is REQUIRED. Data lives in tenant_* schema, not public.',
  });
});

// POST /api/v1/projects/:id/database/password/rotate - Rotate database password
projectsRouter.post('/:id/database/password/rotate', async (c) => {
  const id = c.req.param('id');
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  const project = await provisioner.getTenant(id);
  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  const newPassword = await provisioner.rotateTenantPassword(id);
  if (!newPassword) {
    return c.json({ error: 'Failed to rotate password' }, 500);
  }

  logger.info({ userId: jwtPayload.sub, projectId: id }, 'Database password rotated');

  // Return the new password (only shown once)
  const externalHost = process.env.DATABASE_EXTERNAL_HOST
    || process.env.VPS_IP
    || (process.env.NODE_ENV === 'production' ? 'db.vaultbrix.com' : 'localhost');
  // Direct connection port (5433) bypasses pooler for tenant users
  const externalPort = parseInt(process.env.DATABASE_EXTERNAL_PORT || '5433') || 5433;
  const poolerPort = parseInt(process.env.DATABASE_POOLER_PORT || '6543') || 6543;
  const user = `tenant_${project.slug}`;
  const schema = `tenant_${project.slug}`;
  const database = 'postgres';
  const connParams = `?sslmode=disable&schema=${schema}`;

  return c.json({
    success: true,
    message: 'Password rotated successfully. Please save this password - it will not be shown again.',
    password: newPassword,
    schemaName: schema,
    connectionString: `postgresql://${user}:${newPassword}@${externalHost}:${externalPort}/${database}${connParams}`,
    poolerString: `postgresql://${user}:${newPassword}@${externalHost}:${poolerPort}/${database}${connParams}`,
    _note: 'The schema parameter is REQUIRED. Data lives in tenant_* schema, not public.',
  });
});

// POST /api/v1/projects/:id/database/permissions/fix - Fix permissions after migration
// This re-grants permissions to the tenant role on all tables in the tenant schema
projectsRouter.post('/:id/database/permissions/fix', async (c) => {
  const id = c.req.param('id');
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  const project = await provisioner.getTenant(id);
  if (!project) {
    return c.json({ error: 'Project not found' }, 404);
  }

  try {
    await schemaQueries.grantTenantPermissions(project.slug);

    logger.info({ userId: jwtPayload.sub, projectId: id }, 'Database permissions fixed');

    return c.json({
      success: true,
      message: `Permissions fixed for tenant_${project.slug}`,
      schema: `tenant_${project.slug}`,
      role: `tenant_${project.slug}`,
    });
  } catch (error: any) {
    logger.error({ userId: jwtPayload.sub, projectId: id, error: error.message }, 'Failed to fix permissions');
    return c.json({
      error: 'Failed to fix permissions',
      details: error.message,
    }, 500);
  }
});

// POST /api/v1/projects/database/permissions/fix-all - Fix permissions for ALL tenants
// This grants full permissions (including public schema) to all tenant roles
projectsRouter.post('/database/permissions/fix-all', async (c) => {
  const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;

  try {
    logger.info({ userId: jwtPayload.sub }, 'Starting permission fix for all tenants');

    const results = await schemaQueries.grantAllTenantsPermissions();

    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    logger.info({
      userId: jwtPayload.sub,
      total: results.length,
      successful: successful.length,
      failed: failed.length
    }, 'Completed permission fix for all tenants');

    return c.json({
      success: true,
      message: `Permissions fixed for ${successful.length}/${results.length} tenants`,
      total: results.length,
      successful: successful.length,
      failed: failed.length,
      details: results,
    });
  } catch (error: any) {
    logger.error({ userId: jwtPayload.sub, error: error.message }, 'Failed to fix permissions for all tenants');
    return c.json({
      error: 'Failed to fix permissions for all tenants',
      details: error.message,
    }, 500);
  }
});
