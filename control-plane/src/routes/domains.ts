/**
 * Vaultbrix Custom Domain API Routes
 * ===================================
 * RESTful endpoints for custom domain management.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { domainService } from '../services/domains';
import { projectAccessMiddleware } from '../middleware/auth';

export const domainsRouter = new Hono();

// All routes require authentication and project access
domainsRouter.use('*', projectAccessMiddleware);

// Validation schemas
const createDomainSchema = z.object({
  domain: z.string()
    .min(4)
    .max(253)
    .regex(
      /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/,
      'Invalid domain format. Use format: api.yourdomain.com'
    ),
});

// POST /api/v1/projects/:projectId/domains - Add custom domain
domainsRouter.post('/', async (c) => {
  try {
    const projectId = c.req.param('projectId')!;
    const body = await c.req.json();
    const data = createDomainSchema.parse(body);

    const domain = await domainService.addDomain(projectId, {
      domain: data.domain.toLowerCase(),
    });

    return c.json({
      success: true,
      domain,
      message: 'Domain added. Please configure DNS records and verify.',
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('already registered')) {
      return c.json({ error: error.message }, 409);
    }
    if (error.message?.includes('not available') || error.message?.includes('limit reached')) {
      return c.json({ error: error.message }, 403);
    }
    if (error.message?.includes('Invalid domain format')) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});

// GET /api/v1/projects/:projectId/domains - List domains
domainsRouter.get('/', async (c) => {
  const projectId = c.req.param('projectId')!;

  try {
    const domains = await domainService.listDomains(projectId);

    return c.json({
      success: true,
      domains,
      count: domains.length,
    });
  } catch (error: unknown) {
    console.error('[Domains] Error listing domains:', error);

    // Check if the error is due to missing table (migration not run)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('does not exist') || errorMessage.includes('relation')) {
      // Return empty array if table doesn't exist yet (migration pending)
      return c.json({
        success: true,
        domains: [],
        count: 0,
        warning: 'Custom domains table not initialized. Please run migrations.',
      });
    }

    return c.json({
      error: 'Failed to list domains',
      details: errorMessage,
    }, 500);
  }
});

// GET /api/v1/projects/:projectId/domains/:domainId - Get domain
domainsRouter.get('/:domainId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const domainId = c.req.param('domainId')!;

  try {
    const domain = await domainService.getDomain(projectId, domainId);

    if (!domain) {
      return c.json({ error: 'Domain not found' }, 404);
    }

    return c.json({ success: true, domain });
  } catch (error: unknown) {
    console.error('[Domains] Error getting domain:', error);
    return c.json({
      error: 'Failed to get domain',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// POST /api/v1/projects/:projectId/domains/:domainId/verify - Verify domain
domainsRouter.post('/:domainId/verify', async (c) => {
  const projectId = c.req.param('projectId')!;
  const domainId = c.req.param('domainId')!;

  try {
    const result = await domainService.verifyDomain(projectId, domainId);

    return c.json({
      success: result.success,
      verification: result,
      message: result.success
        ? 'Domain verified successfully. SSL certificate is being provisioned.'
        : 'Domain verification failed. Please check your DNS configuration.',
    });
  } catch (error: any) {
    if (error.message === 'Domain not found') {
      return c.json({ error: 'Domain not found' }, 404);
    }
    throw error;
  }
});

// DELETE /api/v1/projects/:projectId/domains/:domainId - Remove domain
domainsRouter.delete('/:domainId', async (c) => {
  const projectId = c.req.param('projectId')!;
  const domainId = c.req.param('domainId')!;

  try {
    const success = await domainService.deleteDomain(projectId, domainId);

    if (!success) {
      return c.json({ error: 'Domain not found or already deleted' }, 404);
    }

    return c.json({
      success: true,
      message: 'Domain removed successfully',
    });
  } catch (error: unknown) {
    console.error('[Domains] Error deleting domain:', error);
    return c.json({
      error: 'Failed to delete domain',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});
