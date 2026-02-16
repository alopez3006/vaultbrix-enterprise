/**
 * Auth Settings Routes
 * =====================
 * Routes for managing tenant authentication configuration.
 */

import { Hono } from 'hono';
import '../types/hono';
import { authSettingsService, AuthProvider } from '../services/auth-settings';
import { jwtMiddleware, tenantMiddleware } from '../middleware/auth';
import { logger } from '../lib/logger';

const router = new Hono();

// Apply JWT and tenant middleware to all routes
// tenantMiddleware sets c.get('tenantId') as UUID, c.get('tenantSlug') as slug
router.use('*', jwtMiddleware);
router.use('*', tenantMiddleware);

/**
 * GET /
 * Get auth settings for tenant
 */
router.get('/', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const settings = await authSettingsService.getSettings(tenantId);

  if (!settings) {
    return c.json({ error: 'Auth settings not found' }, 404);
  }

  // Mask sensitive data (with defensive checks for potentially null fields)
  const providers = Array.isArray(settings.providers) ? settings.providers : [];
  const email = settings.email || { senderName: '', senderEmail: '' };

  const maskedSettings = {
    ...settings,
    providers: providers.map((p) => ({
      ...p,
      clientSecret: p.clientSecret ? '***' : undefined,
      x509Cert: p.x509Cert ? '***' : undefined,
    })),
    email: {
      ...email,
      smtpPass: email.smtpPass ? '***' : undefined,
    },
  };

  return c.json(maskedSettings);
});

/**
 * PATCH /urls
 * Update site URL and redirect URLs
 */
router.patch('/urls', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const { siteUrl, redirectUrls } = await c.req.json();

  // Validate URLs
  if (siteUrl) {
    try {
      new URL(siteUrl);
    } catch {
      return c.json({ error: 'Invalid site URL' }, 400);
    }
  }

  if (redirectUrls) {
    for (const url of redirectUrls) {
      try {
        new URL(url);
      } catch {
        return c.json({ error: `Invalid redirect URL: ${url}` }, 400);
      }
    }
  }

  const settings = await authSettingsService.updateUrls(tenantId, siteUrl, redirectUrls);

  if (!settings) {
    return c.json({ error: 'Auth settings not found' }, 404);
  }

  return c.json({
    siteUrl: settings.siteUrl,
    redirectUrls: settings.redirectUrls,
  });
});

/**
 * GET /providers
 * List all providers and their status
 */
router.get('/providers', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const providers = await authSettingsService.listProviders(tenantId);

  // Mask secrets
  const maskedProviders = providers.map((p) => ({
    ...p,
    clientSecret: p.clientSecret ? '***' : undefined,
    x509Cert: p.x509Cert ? '***' : undefined,
  }));

  return c.json({ providers: maskedProviders });
});

/**
 * GET /providers/:provider
 * Get specific provider configuration
 */
router.get('/providers/:provider', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');
  const provider = c.req.param('provider') as AuthProvider;

  const config = await authSettingsService.getProvider(tenantId, provider);

  if (!config) {
    return c.json({ error: 'Provider not found' }, 404);
  }

  // Mask secrets
  return c.json({
    ...config,
    clientSecret: config.clientSecret ? '***' : undefined,
    x509Cert: config.x509Cert ? '***' : undefined,
  });
});

/**
 * PUT /providers/:provider
 * Update or create provider configuration
 */
router.put('/providers/:provider', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');
  const provider = c.req.param('provider') as AuthProvider;

  const body = await c.req.json();

  try {
    const config = await authSettingsService.updateProvider(tenantId, {
      ...body,
      provider,
    });

    if (!config) {
      return c.json({ error: 'Failed to update provider' }, 500);
    }

    return c.json({
      ...config,
      clientSecret: config.clientSecret ? '***' : undefined,
      x509Cert: config.x509Cert ? '***' : undefined,
    });
  } catch (error: any) {
    if (error.message.includes('requires')) {
      return c.json({ error: error.message }, 403);
    }
    throw error;
  }
});

/**
 * POST /providers/:provider/toggle
 * Enable or disable a provider
 */
router.post('/providers/:provider/toggle', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');
  const provider = c.req.param('provider') as AuthProvider;

  const { enabled } = await c.req.json();

  if (typeof enabled !== 'boolean') {
    return c.json({ error: 'enabled must be a boolean' }, 400);
  }

  try {
    const newState = await authSettingsService.toggleProvider(tenantId, provider, enabled);
    return c.json({ provider, enabled: newState });
  } catch (error: any) {
    if (error.message.includes('requires')) {
      return c.json({ error: error.message }, 403);
    }
    throw error;
  }
});

/**
 * DELETE /providers/:provider
 * Delete provider configuration
 */
router.delete('/providers/:provider', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');
  const provider = c.req.param('provider') as AuthProvider;

  const deleted = await authSettingsService.deleteProvider(tenantId, provider);

  if (!deleted) {
    return c.json({ error: 'Provider not found' }, 404);
  }

  return c.json({ deleted: true, provider });
});

/**
 * PATCH /email
 * Update email settings
 */
router.patch('/email', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const body = await c.req.json();

  // Validate email address if provided
  if (body.senderEmail) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.senderEmail)) {
      return c.json({ error: 'Invalid sender email' }, 400);
    }
  }

  const emailSettings = await authSettingsService.updateEmailSettings(tenantId, body);

  return c.json({
    ...emailSettings,
    smtpPass: emailSettings.smtpPass ? '***' : undefined,
  });
});

/**
 * POST /email/test
 * Test SMTP configuration
 */
router.post('/email/test', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const { email } = await c.req.json();

  if (!email) {
    return c.json({ error: 'Test email address required' }, 400);
  }

  const result = await authSettingsService.testSmtp(tenantId, email);
  return c.json(result);
});

/**
 * PATCH /security
 * Update security settings
 */
router.patch('/security', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const body = await c.req.json();

  // Validate password settings
  if (body.passwordMinLength !== undefined) {
    if (body.passwordMinLength < 6 || body.passwordMinLength > 128) {
      return c.json({ error: 'Password min length must be between 6 and 128' }, 400);
    }
  }

  // Validate session duration
  if (body.sessionDuration !== undefined) {
    if (body.sessionDuration < 60 || body.sessionDuration > 86400 * 30) {
      return c.json({ error: 'Session duration must be between 60 seconds and 30 days' }, 400);
    }
  }

  try {
    const securitySettings = await authSettingsService.updateSecuritySettings(tenantId, body);
    return c.json(securitySettings);
  } catch (error: any) {
    if (error.message.includes('requires')) {
      return c.json({ error: error.message }, 403);
    }
    throw error;
  }
});

/**
 * GET /security
 * Get security settings
 */
router.get('/security', async (c) => {
  // tenantId is UUID from tenantMiddleware
  const tenantId = c.get('tenantId');

  const settings = await authSettingsService.getSettings(tenantId);

  if (!settings) {
    return c.json({ error: 'Auth settings not found' }, 404);
  }

  return c.json(settings.security);
});

export { router as authSettingsRouter };
