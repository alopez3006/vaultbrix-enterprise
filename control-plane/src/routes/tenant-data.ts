import { Hono } from 'hono';
import { tenantMiddleware, TenantInfo } from '../middleware/auth';
import { sql } from '../db/queries';

const app = new Hono();

// Apply tenant middleware to all routes
app.use('*', tenantMiddleware);

/**
 * Get tenant info
 */
app.get('/info', async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  return c.json({
    success: true,
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      schemaName: tenant.schemaName,
    },
  });
});

/**
 * List profiles in tenant schema
 */
app.get('/profiles', async (c) => {
  const tenant = c.get('tenant') as TenantInfo;

  try {
    const profiles = await sql`
      SELECT * FROM ${sql(tenant.schemaName)}.profiles
      ORDER BY created_at DESC
      LIMIT 100
    `;

    return c.json({
      success: true,
      tenant: tenant.slug,
      profiles,
      count: profiles.length,
    });
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

/**
 * Create a profile in tenant schema
 */
app.post('/profiles', async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const body = await c.req.json();

  const { email, displayName, avatarUrl, metadata } = body;

  if (!email) {
    return c.json({ error: 'email is required' }, 400);
  }

  try {
    const result = await sql`
      INSERT INTO ${sql(tenant.schemaName)}.profiles
        (email, display_name, avatar_url, metadata)
      VALUES
        (${email}, ${displayName || null}, ${avatarUrl || null}, ${metadata ? JSON.stringify(metadata) : null})
      RETURNING id, email, display_name, avatar_url, metadata, created_at, updated_at
    `;

    return c.json({
      success: true,
      tenant: tenant.slug,
      profile: result[0],
    }, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

/**
 * Get a specific profile
 */
app.get('/profiles/:id', async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const id = c.req.param('id');

  try {
    const result = await sql`
      SELECT * FROM ${sql(tenant.schemaName)}.profiles
      WHERE id = ${id}
    `;

    if (result.length === 0) {
      return c.json({ error: 'Profile not found' }, 404);
    }

    return c.json({
      success: true,
      tenant: tenant.slug,
      profile: result[0],
    });
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

/**
 * Delete a profile
 */
app.delete('/profiles/:id', async (c) => {
  const tenant = c.get('tenant') as TenantInfo;
  const id = c.req.param('id');

  try {
    const result = await sql`
      DELETE FROM ${sql(tenant.schemaName)}.profiles
      WHERE id = ${id}
      RETURNING id
    `;

    if (result.length === 0) {
      return c.json({ error: 'Profile not found' }, 404);
    }

    return c.json({
      success: true,
      tenant: tenant.slug,
      message: 'Profile deleted',
    });
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

export const tenantDataRouter = app;
