/**
 * Storage Service
 * ===============
 * Manages storage buckets for tenants.
 * Integrates with Supabase Storage or S3-compatible backends.
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { getPlanFeatures } from '../config/enterprise';

export type BucketVisibility = 'public' | 'private';

export interface Bucket {
  id: string;
  tenantId: string;
  name: string;
  visibility: BucketVisibility;
  fileSizeLimit?: number; // bytes
  allowedMimeTypes?: string[];
  owner?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BucketStats {
  id: string;
  name: string;
  objectCount: number;
  totalSize: number;
  lastModified?: Date;
}

export interface CreateBucketInput {
  name: string;
  visibility?: BucketVisibility;
  fileSizeLimit?: number;
  allowedMimeTypes?: string[];
}

export interface UpdateBucketInput {
  visibility?: BucketVisibility;
  fileSizeLimit?: number;
  allowedMimeTypes?: string[];
}

export interface UploadPolicy {
  bucketId: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE' | 'SELECT';
  definition: string;
  name: string;
}

export const storageService = {
  /**
   * Create a new storage bucket
   */
  async createBucket(
    tenantId: string,
    input: CreateBucketInput,
    ownerId?: string
  ): Promise<Bucket> {
    const { name, visibility = 'private', fileSizeLimit, allowedMimeTypes } = input;

    // Validate bucket name
    if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(name)) {
      throw new Error(
        'Bucket name must be 3-63 characters, lowercase alphanumeric with hyphens'
      );
    }

    // Check bucket limit for plan
    const [tenant] = await sql`
      SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;
    const features = getPlanFeatures(tenant?.plan || 'free');

    const [bucketCount] = await sql`
      SELECT COUNT(*) as count FROM _vaultbrix.storage_buckets
      WHERE tenant_id = ${tenantId}::uuid
    `;

    const maxBuckets = features.databases * 3; // 3 buckets per database
    if (parseInt(bucketCount.count, 10) >= maxBuckets) {
      throw new Error(`Maximum ${maxBuckets} buckets allowed on ${tenant?.plan || 'free'} plan`);
    }

    // Check if bucket name already exists for tenant
    const [existing] = await sql`
      SELECT id FROM _vaultbrix.storage_buckets
      WHERE tenant_id = ${tenantId}::uuid AND name = ${name}
    `;

    if (existing) {
      throw new Error('Bucket with this name already exists');
    }

    // Create bucket
    const [bucket] = await sql`
      INSERT INTO _vaultbrix.storage_buckets (
        tenant_id,
        name,
        visibility,
        file_size_limit,
        allowed_mime_types,
        owner
      )
      VALUES (
        ${tenantId}::uuid,
        ${name},
        ${visibility},
        ${fileSizeLimit || null},
        ${allowedMimeTypes ? JSON.stringify(allowedMimeTypes) : null}::jsonb,
        ${ownerId || null}
      )
      RETURNING *
    `;

    // Create default RLS policies
    await this.createDefaultPolicies(tenantId, bucket.id, visibility);

    logger.info({ tenantId, bucketId: bucket.id, name }, 'Bucket created');

    return this.formatBucket(bucket);
  },

  /**
   * List buckets for a tenant
   */
  async listBuckets(tenantId: string): Promise<Bucket[]> {
    const buckets = await sql`
      SELECT * FROM _vaultbrix.storage_buckets
      WHERE tenant_id = ${tenantId}::uuid
      ORDER BY created_at ASC
    `;

    return buckets.map(this.formatBucket);
  },

  /**
   * Get bucket by ID
   */
  async getBucket(tenantId: string, bucketId: string): Promise<Bucket | null> {
    const [bucket] = await sql`
      SELECT * FROM _vaultbrix.storage_buckets
      WHERE id = ${bucketId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    return bucket ? this.formatBucket(bucket) : null;
  },

  /**
   * Get bucket by name
   */
  async getBucketByName(tenantId: string, name: string): Promise<Bucket | null> {
    const [bucket] = await sql`
      SELECT * FROM _vaultbrix.storage_buckets
      WHERE tenant_id = ${tenantId}::uuid AND name = ${name}
    `;

    return bucket ? this.formatBucket(bucket) : null;
  },

  /**
   * Update bucket settings
   */
  async updateBucket(
    tenantId: string,
    bucketId: string,
    input: UpdateBucketInput
  ): Promise<Bucket | null> {
    const { visibility, fileSizeLimit, allowedMimeTypes } = input;

    const [bucket] = await sql`
      UPDATE _vaultbrix.storage_buckets
      SET
        visibility = COALESCE(${visibility || null}, visibility),
        file_size_limit = COALESCE(${fileSizeLimit || null}, file_size_limit),
        allowed_mime_types = COALESCE(
          ${allowedMimeTypes ? JSON.stringify(allowedMimeTypes) : null}::jsonb,
          allowed_mime_types
        ),
        updated_at = now()
      WHERE id = ${bucketId}::uuid AND tenant_id = ${tenantId}::uuid
      RETURNING *
    `;

    if (bucket) {
      // Update RLS policies if visibility changed
      if (visibility) {
        await this.updatePoliciesForVisibility(tenantId, bucketId, visibility);
      }

      logger.info({ tenantId, bucketId, changes: input }, 'Bucket updated');
    }

    return bucket ? this.formatBucket(bucket) : null;
  },

  /**
   * Delete a bucket
   */
  async deleteBucket(
    tenantId: string,
    bucketId: string,
    force = false
  ): Promise<boolean> {
    // Check if bucket has objects
    const [objectCount] = await sql`
      SELECT COUNT(*) as count FROM _vaultbrix.storage_objects
      WHERE bucket_id = ${bucketId}::uuid
    `;

    if (parseInt(objectCount.count, 10) > 0 && !force) {
      throw new Error(
        'Bucket is not empty. Use force=true to delete with contents.'
      );
    }

    // Delete objects first if force
    if (force) {
      await sql`
        DELETE FROM _vaultbrix.storage_objects
        WHERE bucket_id = ${bucketId}::uuid
      `;
    }

    // Delete policies
    await sql`
      DELETE FROM _vaultbrix.storage_policies
      WHERE bucket_id = ${bucketId}::uuid
    `;

    // Delete bucket
    const result = await sql`
      DELETE FROM _vaultbrix.storage_buckets
      WHERE id = ${bucketId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    if (result.count > 0) {
      logger.info({ tenantId, bucketId, force }, 'Bucket deleted');
      return true;
    }

    return false;
  },

  /**
   * Get bucket statistics
   */
  async getBucketStats(tenantId: string, bucketId: string): Promise<BucketStats | null> {
    const [bucket] = await sql`
      SELECT b.id, b.name,
        COUNT(o.id)::int as object_count,
        COALESCE(SUM(o.size), 0)::bigint as total_size,
        MAX(o.updated_at) as last_modified
      FROM _vaultbrix.storage_buckets b
      LEFT JOIN _vaultbrix.storage_objects o ON o.bucket_id = b.id
      WHERE b.id = ${bucketId}::uuid AND b.tenant_id = ${tenantId}::uuid
      GROUP BY b.id, b.name
    `;

    if (!bucket) return null;

    return {
      id: bucket.id,
      name: bucket.name,
      objectCount: bucket.object_count,
      totalSize: Number(bucket.total_size),
      lastModified: bucket.last_modified,
    };
  },

  /**
   * Get storage policies for a bucket
   */
  async getPolicies(tenantId: string, bucketId: string): Promise<UploadPolicy[]> {
    const policies = await sql`
      SELECT * FROM _vaultbrix.storage_policies
      WHERE bucket_id = ${bucketId}::uuid
      ORDER BY created_at ASC
    `;

    return policies.map((p: any) => ({
      bucketId: p.bucket_id,
      operation: p.operation,
      definition: p.definition,
      name: p.name,
    }));
  },

  /**
   * Create or update a storage policy
   */
  async upsertPolicy(
    tenantId: string,
    bucketId: string,
    policy: UploadPolicy
  ): Promise<UploadPolicy> {
    const [result] = await sql`
      INSERT INTO _vaultbrix.storage_policies (
        bucket_id,
        operation,
        definition,
        name
      )
      VALUES (
        ${bucketId}::uuid,
        ${policy.operation},
        ${policy.definition},
        ${policy.name}
      )
      ON CONFLICT (bucket_id, name)
      DO UPDATE SET
        operation = EXCLUDED.operation,
        definition = EXCLUDED.definition,
        updated_at = now()
      RETURNING *
    `;

    logger.info({ tenantId, bucketId, policyName: policy.name }, 'Policy upserted');

    return {
      bucketId: result.bucket_id,
      operation: result.operation,
      definition: result.definition,
      name: result.name,
    };
  },

  /**
   * Delete a storage policy
   */
  async deletePolicy(
    tenantId: string,
    bucketId: string,
    policyName: string
  ): Promise<boolean> {
    const result = await sql`
      DELETE FROM _vaultbrix.storage_policies
      WHERE bucket_id = ${bucketId}::uuid AND name = ${policyName}
    `;

    if (result.count > 0) {
      logger.info({ tenantId, bucketId, policyName }, 'Policy deleted');
      return true;
    }

    return false;
  },

  /**
   * Create default RLS policies for a bucket
   */
  async createDefaultPolicies(
    tenantId: string,
    bucketId: string,
    visibility: BucketVisibility
  ): Promise<void> {
    // Public read if public bucket
    if (visibility === 'public') {
      await this.upsertPolicy(tenantId, bucketId, {
        bucketId,
        operation: 'SELECT',
        name: 'public_read',
        definition: 'true', // Anyone can read
      });
    }

    // Authenticated users can insert
    await this.upsertPolicy(tenantId, bucketId, {
      bucketId,
      operation: 'INSERT',
      name: 'authenticated_insert',
      definition: 'auth.role() = \'authenticated\'',
    });

    // Users can update their own objects
    await this.upsertPolicy(tenantId, bucketId, {
      bucketId,
      operation: 'UPDATE',
      name: 'owner_update',
      definition: 'auth.uid() = owner',
    });

    // Users can delete their own objects
    await this.upsertPolicy(tenantId, bucketId, {
      bucketId,
      operation: 'DELETE',
      name: 'owner_delete',
      definition: 'auth.uid() = owner',
    });
  },

  /**
   * Update policies when visibility changes
   */
  async updatePoliciesForVisibility(
    tenantId: string,
    bucketId: string,
    visibility: BucketVisibility
  ): Promise<void> {
    if (visibility === 'public') {
      await this.upsertPolicy(tenantId, bucketId, {
        bucketId,
        operation: 'SELECT',
        name: 'public_read',
        definition: 'true',
      });
    } else {
      // Remove public read policy
      await this.deletePolicy(tenantId, bucketId, 'public_read');

      // Add authenticated-only read
      await this.upsertPolicy(tenantId, bucketId, {
        bucketId,
        operation: 'SELECT',
        name: 'authenticated_read',
        definition: 'auth.role() = \'authenticated\'',
      });
    }
  },

  /**
   * Get total storage used by a tenant
   */
  async getTotalStorageUsed(tenantId: string): Promise<number> {
    const [result] = await sql`
      SELECT COALESCE(SUM(o.size), 0)::bigint as total
      FROM _vaultbrix.storage_objects o
      JOIN _vaultbrix.storage_buckets b ON b.id = o.bucket_id
      WHERE b.tenant_id = ${tenantId}::uuid
    `;

    return Number(result.total);
  },

  /**
   * Format database row to Bucket object
   */
  formatBucket(row: any): Bucket {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      name: row.name,
      visibility: row.visibility,
      fileSizeLimit: row.file_size_limit,
      allowedMimeTypes: row.allowed_mime_types,
      owner: row.owner,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  },
};
