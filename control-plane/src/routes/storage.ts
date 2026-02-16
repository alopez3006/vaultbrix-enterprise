/**
 * Storage Routes
 * ==============
 * Manage storage buckets and files.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { storageService } from '../services/storage';
import { jwtMiddleware, tenantMiddleware } from '../middleware/auth';

export const storageRouter = new Hono();

// All routes require JWT authentication
storageRouter.use('*', jwtMiddleware);
storageRouter.use('*', tenantMiddleware);

// Validation schemas
const createBucketSchema = z.object({
  name: z.string().min(3).max(63).regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/),
  visibility: z.enum(['public', 'private']).optional(),
  fileSizeLimit: z.number().positive().optional(),
  allowedMimeTypes: z.array(z.string()).optional(),
});

const updateBucketSchema = z.object({
  visibility: z.enum(['public', 'private']).optional(),
  fileSizeLimit: z.number().positive().optional(),
  allowedMimeTypes: z.array(z.string()).optional(),
});

const policySchema = z.object({
  operation: z.enum(['INSERT', 'UPDATE', 'DELETE', 'SELECT']),
  name: z.string().min(1).max(63),
  definition: z.string().min(1),
});

// GET /storage/buckets - List all buckets
storageRouter.get('/buckets', async (c) => {
  const tenantId = c.get('tenantId');

  const buckets = await storageService.listBuckets(tenantId);

  return c.json({
    success: true,
    buckets,
    count: buckets.length,
  });
});

// POST /storage/buckets - Create a bucket
storageRouter.post('/buckets', async (c) => {
  const tenantId = c.get('tenantId');
  const payload = c.get('jwtPayload');

  try {
    const body = await c.req.json();
    const data = createBucketSchema.parse(body);

    const bucket = await storageService.createBucket(tenantId, data, payload.sub);

    return c.json({
      success: true,
      bucket,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('already exists') || error.message?.includes('Maximum')) {
      return c.json({ error: error.message }, 409);
    }
    throw error;
  }
});

// GET /storage/buckets/:bucketId - Get bucket details
storageRouter.get('/buckets/:bucketId', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');

  const bucket = await storageService.getBucket(tenantId, bucketId);

  if (!bucket) {
    return c.json({ error: 'Bucket not found' }, 404);
  }

  return c.json({
    success: true,
    bucket,
  });
});

// GET /storage/buckets/:bucketId/stats - Get bucket statistics
storageRouter.get('/buckets/:bucketId/stats', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');

  const stats = await storageService.getBucketStats(tenantId, bucketId);

  if (!stats) {
    return c.json({ error: 'Bucket not found' }, 404);
  }

  return c.json({
    success: true,
    stats,
  });
});

// PATCH /storage/buckets/:bucketId - Update bucket
storageRouter.patch('/buckets/:bucketId', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');

  try {
    const body = await c.req.json();
    const data = updateBucketSchema.parse(body);

    const bucket = await storageService.updateBucket(tenantId, bucketId, data);

    if (!bucket) {
      return c.json({ error: 'Bucket not found' }, 404);
    }

    return c.json({
      success: true,
      bucket,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// DELETE /storage/buckets/:bucketId - Delete bucket
storageRouter.delete('/buckets/:bucketId', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');
  const force = c.req.query('force') === 'true';

  try {
    const success = await storageService.deleteBucket(tenantId, bucketId, force);

    if (!success) {
      return c.json({ error: 'Bucket not found' }, 404);
    }

    return c.json({
      success: true,
      message: 'Bucket deleted',
    });
  } catch (error: any) {
    if (error.message?.includes('not empty')) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});

// GET /storage/buckets/:bucketId/policies - Get bucket policies
storageRouter.get('/buckets/:bucketId/policies', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');

  const policies = await storageService.getPolicies(tenantId, bucketId);

  return c.json({
    success: true,
    policies,
  });
});

// PUT /storage/buckets/:bucketId/policies - Create/update policy
storageRouter.put('/buckets/:bucketId/policies', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');

  try {
    const body = await c.req.json();
    const data = policySchema.parse(body);

    const policy = await storageService.upsertPolicy(tenantId, bucketId, {
      ...data,
      bucketId,
    });

    return c.json({
      success: true,
      policy,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// DELETE /storage/buckets/:bucketId/policies/:policyName - Delete policy
storageRouter.delete('/buckets/:bucketId/policies/:policyName', async (c) => {
  const tenantId = c.get('tenantId');
  const bucketId = c.req.param('bucketId');
  const policyName = c.req.param('policyName');

  const success = await storageService.deletePolicy(tenantId, bucketId, policyName);

  if (!success) {
    return c.json({ error: 'Policy not found' }, 404);
  }

  return c.json({
    success: true,
    message: 'Policy deleted',
  });
});

// GET /storage/usage - Get total storage usage
storageRouter.get('/usage', async (c) => {
  const tenantId = c.get('tenantId');

  const totalBytes = await storageService.getTotalStorageUsed(tenantId);

  return c.json({
    success: true,
    usage: {
      bytes: totalBytes,
      formatted: formatBytes(totalBytes),
    },
  });
});

// Helper function to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
