/**
 * Vaultbrix Access Review API Routes (SOC 2 CC6.3)
 * =================================================
 * RESTful endpoints for periodic access review campaigns.
 *
 * SOC 2 Controls:
 * - CC6.3: Periodic review of user access
 * - CC6.2: Access modification and removal
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { accessReviewService } from '../services/access-review';
import { jwtMiddleware, tenantMiddleware, TenantInfo } from '../middleware/auth';
import { requireFeature } from '../middleware/featureGate';
import type { CampaignStatus, ReviewDecision } from '../services/access-review';

export const accessReviewsRouter = new Hono();

// All routes require authentication and tenant access
accessReviewsRouter.use('*', jwtMiddleware);
accessReviewsRouter.use('*', tenantMiddleware);

// All access review routes require Business+ plan
accessReviewsRouter.use('*', requireFeature('access_reviews'));

// Helper to get tenant ID from context
const getTenantId = (c: any): string => {
  const tenant = c.get('tenant') as TenantInfo | undefined;
  if (!tenant?.id) {
    throw new Error('Tenant context not available');
  }
  return tenant.id;
};

// =============================================================================
// CAMPAIGN MANAGEMENT
// =============================================================================

// GET /api/v1/projects/:projectId/access-reviews/campaigns - List campaigns
accessReviewsRouter.get('/campaigns', async (c) => {
  const projectId = getTenantId(c);
  const status = c.req.query('status') as CampaignStatus | undefined;
  const limit = parseInt(c.req.query('limit') || '50', 10);

  const campaigns = await accessReviewService.getCampaigns(projectId, {
    status,
    limit: Math.min(limit, 100),
  });

  return c.json({
    success: true,
    campaigns,
    count: campaigns.length,
  });
});

// POST /api/v1/projects/:projectId/access-reviews/campaigns - Create campaign
const createCampaignSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  dueDate: z.string().datetime(),
  autoPopulate: z.boolean().default(true),
});

accessReviewsRouter.post('/campaigns', async (c) => {
  const projectId = getTenantId(c);
  const jwtPayload = c.get('jwtPayload');
  const reviewerId = jwtPayload?.sub || 'unknown';

  try {
    const body = await c.req.json();
    const data = createCampaignSchema.parse(body);

    const campaign = await accessReviewService.createCampaign({
      tenantId: projectId,
      name: data.name,
      description: data.description,
      reviewerId,
      dueDate: new Date(data.dueDate),
      autoPopulate: data.autoPopulate,
    });

    return c.json({ success: true, campaign }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// GET /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId
accessReviewsRouter.get('/campaigns/:campaignId', async (c) => {
  const campaignId = c.req.param('campaignId')!;

  const campaign = await accessReviewService.getCampaignWithStats(campaignId);

  if (!campaign) {
    return c.json({ error: 'Campaign not found' }, 404);
  }

  return c.json({
    success: true,
    campaign,
  });
});

// POST /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId/start
accessReviewsRouter.post('/campaigns/:campaignId/start', async (c) => {
  const campaignId = c.req.param('campaignId')!;

  const campaign = await accessReviewService.startCampaign(campaignId);

  if (!campaign) {
    return c.json({ error: 'Campaign not found or already started' }, 404);
  }

  return c.json({
    success: true,
    campaign,
  });
});

// POST /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId/complete
accessReviewsRouter.post('/campaigns/:campaignId/complete', async (c) => {
  const campaignId = c.req.param('campaignId')!;
  const jwtPayload = c.get('jwtPayload');
  const userId = jwtPayload?.sub || 'unknown';

  try {
    const result = await accessReviewService.completeCampaign(campaignId, userId);

    if (!result) {
      return c.json({ error: 'Campaign not found or not in progress' }, 404);
    }

    return c.json({
      success: true,
      campaign: result.campaign,
      actionsRequired: result.actionsRequired,
    });
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
});

// =============================================================================
// REVIEW ITEMS
// =============================================================================

// GET /api/v1/projects/:projectId/access-reviews/campaigns/:campaignId/items
accessReviewsRouter.get('/campaigns/:campaignId/items', async (c) => {
  const campaignId = c.req.param('campaignId')!;
  const status = c.req.query('status') as 'pending' | 'reviewed' | 'action_taken' | undefined;
  const limit = parseInt(c.req.query('limit') || '100', 10);

  const items = await accessReviewService.getCampaignItems(campaignId, {
    status,
    limit: Math.min(limit, 500),
  });

  return c.json({
    success: true,
    items,
    count: items.length,
  });
});

// POST /api/v1/projects/:projectId/access-reviews/items/:itemId/decide
const decisionSchema = z.object({
  decision: z.enum(['approve', 'revoke', 'modify', 'defer']),
  notes: z.string().max(1000).optional(),
});

accessReviewsRouter.post('/items/:itemId/decide', async (c) => {
  const itemId = c.req.param('itemId')!;
  const jwtPayload = c.get('jwtPayload');
  const reviewerId = jwtPayload?.sub || 'unknown';

  try {
    const body = await c.req.json();
    const data = decisionSchema.parse(body);

    const item = await accessReviewService.submitDecision(itemId, {
      decision: data.decision as ReviewDecision,
      notes: data.notes,
      reviewerId,
    });

    if (!item) {
      return c.json({ error: 'Review item not found' }, 404);
    }

    return c.json({
      success: true,
      item,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// =============================================================================
// DETECTION & ANALYSIS
// =============================================================================

// GET /api/v1/projects/:projectId/access-reviews/orphan-accounts
// Additional check for orphan account detection feature
accessReviewsRouter.get('/orphan-accounts', requireFeature('orphan_account_detection'), async (c) => {
  const projectId = getTenantId(c);

  const orphans = await accessReviewService.detectOrphanAccounts(projectId);

  return c.json({
    success: true,
    orphans,
    count: orphans.length,
  });
});

// GET /api/v1/projects/:projectId/access-reviews/over-privileged
// Additional check for over-privileged detection feature
accessReviewsRouter.get('/over-privileged', requireFeature('over_privileged_detection'), async (c) => {
  const projectId = getTenantId(c);

  const users = await accessReviewService.detectOverPrivilegedUsers(projectId);

  return c.json({
    success: true,
    users,
    count: users.length,
  });
});
