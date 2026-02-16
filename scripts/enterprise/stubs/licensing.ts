/**
 * Enterprise Distribution Stub - Licensing Routes
 * ================================================
 *
 * This is a stub file for the enterprise self-hosted distribution.
 * All license operations are handled by the Vaultbrix cloud API.
 *
 * Self-hosted instances connect to https://api.vaultbrix.com for:
 * - License validation
 * - License activation
 * - Trial management
 *
 * This file exports an empty router that returns 410 Gone for any
 * direct licensing API calls, directing users to use the cloud API.
 */

import { Hono } from 'hono';

const licensingRouter = new Hono();

// All licensing endpoints redirect to cloud API
licensingRouter.all('/*', (c) => {
  return c.json({
    error: 'License operations must be performed via Vaultbrix cloud API',
    cloud_api: 'https://api.vaultbrix.com/api/v1/licenses',
    documentation: 'https://docs.vaultbrix.com/self-hosted/licensing',
    support: 'support@vaultbrix.com'
  }, 410);
});

export default licensingRouter;
