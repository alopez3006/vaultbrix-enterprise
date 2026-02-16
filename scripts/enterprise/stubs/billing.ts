/**
 * Enterprise Distribution Stub - Billing Routes
 * ==============================================
 *
 * This is a stub file for the enterprise self-hosted distribution.
 * Billing operations are not available in self-hosted deployments.
 *
 * Enterprise customers purchase licenses separately and activate
 * them via the Settings > License page.
 */

import { Hono } from 'hono';

const billingRouter = new Hono();

// Billing is not available in self-hosted
billingRouter.all('/*', (c) => {
  return c.json({
    error: 'Billing is not available in self-hosted deployments',
    message: 'Enterprise licenses are purchased separately',
    purchase: 'https://vaultbrix.com/pricing',
    support: 'enterprise@vaultbrix.com'
  }, 410);
});

export { billingRouter };
