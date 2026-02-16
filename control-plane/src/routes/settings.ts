/**
 * Settings Routes
 * ===============
 * Manage project/tenant settings including email preferences.
 */

import { Hono } from 'hono';
import '../types/hono';
import { z } from 'zod';
import { sql } from '../db/queries';
import { jwtMiddleware, tenantMiddleware } from '../middleware/auth';

export const settingsRouter = new Hono();

// All routes require JWT authentication and tenant context
settingsRouter.use('*', jwtMiddleware);
settingsRouter.use('*', tenantMiddleware);

// Email preferences schema
const emailPreferencesSchema = z.object({
  project_created: z.boolean().optional(),
  project_deleted: z.boolean().optional(),
  backup_completed: z.boolean().optional(),
  plan_upgraded: z.boolean().optional(),
  usage_alerts: z.boolean().optional(),
  // API key emails are always sent (security), not configurable
});

export type EmailPreferences = z.infer<typeof emailPreferencesSchema>;

// Default email preferences (all enabled)
const DEFAULT_EMAIL_PREFERENCES: EmailPreferences = {
  project_created: true,
  project_deleted: true,
  backup_completed: true,
  plan_upgraded: true,
  usage_alerts: true,
};

// GET /settings/email - Get email preferences
settingsRouter.get('/email', async (c) => {
  // Get tenant info from context (set by tenantMiddleware)
  // Note: c.get('tenantId') is the UUID, c.get('tenantSlug') is the slug for schema names
  const tenantInfo = c.get('tenant') as { id: string; slug: string; status: string; plan: string } | undefined;

  if (!tenantInfo) {
    return c.json({ error: 'Tenant context not available' }, 400);
  }

  const [tenant] = await sql`
    SELECT metadata FROM _vaultbrix.tenants WHERE id = ${tenantInfo.id}::uuid
  `;

  if (!tenant) {
    return c.json({ error: 'Tenant not found' }, 404);
  }

  const emailPreferences = {
    ...DEFAULT_EMAIL_PREFERENCES,
    ...(tenant.metadata?.email_preferences || {}),
  };

  return c.json({
    success: true,
    emailPreferences,
    // Security emails are always sent
    alwaysEnabled: ['api_key_generated'],
  });
});

// PATCH /settings/email - Update email preferences
settingsRouter.patch('/email', async (c) => {
  // Get tenant info from context (set by tenantMiddleware)
  // Note: c.get('tenantId') is the UUID, c.get('tenantSlug') is the slug for schema names
  const tenantInfo = c.get('tenant') as { id: string; slug: string; status: string; plan: string } | undefined;

  if (!tenantInfo) {
    return c.json({ error: 'Tenant context not available' }, 400);
  }

  try {
    const body = await c.req.json();
    const data = emailPreferencesSchema.parse(body);

    // Get current metadata
    const [tenant] = await sql`
      SELECT metadata FROM _vaultbrix.tenants WHERE id = ${tenantInfo.id}::uuid
    `;

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404);
    }

    const currentPrefs = tenant.metadata?.email_preferences || {};
    const newPrefs = { ...currentPrefs, ...data };

    // Update metadata with new email preferences
    await sql`
      UPDATE _vaultbrix.tenants
      SET metadata = jsonb_set(
        COALESCE(metadata, '{}'::jsonb),
        '{email_preferences}',
        ${JSON.stringify(newPrefs)}::jsonb
      ),
      updated_at = now()
      WHERE id = ${tenantInfo.id}::uuid
    `;

    return c.json({
      success: true,
      emailPreferences: {
        ...DEFAULT_EMAIL_PREFERENCES,
        ...newPrefs,
      },
      message: 'Email preferences updated',
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// GET /settings - Get all settings
settingsRouter.get('/', async (c) => {
  // Get tenant info from context (set by tenantMiddleware)
  // Note: c.get('tenantId') is the UUID, c.get('tenantSlug') is the slug for schema names
  const tenantInfo = c.get('tenant') as { id: string; slug: string; status: string; plan: string } | undefined;

  if (!tenantInfo) {
    return c.json({ error: 'Tenant context not available' }, 400);
  }

  const [tenant] = await sql`
    SELECT id, name, slug, plan, owner_email, metadata, created_at
    FROM _vaultbrix.tenants
    WHERE id = ${tenantInfo.id}::uuid
  `;

  if (!tenant) {
    return c.json({ error: 'Tenant not found' }, 404);
  }

  const emailPreferences = {
    ...DEFAULT_EMAIL_PREFERENCES,
    ...(tenant.metadata?.email_preferences || {}),
  };

  return c.json({
    success: true,
    settings: {
      project: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan,
        ownerEmail: tenant.owner_email,
        createdAt: tenant.created_at,
      },
      emailPreferences,
      alwaysEnabledEmails: ['api_key_generated'],
    },
  });
});
