/**
 * Vaultbrix Management MCP - Storage Tools
 * =========================================
 * Tools for storage bucket management: create, update, delete, stats.
 */

import { registerTool } from '../index';
import { storageService } from '../../services/storage';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listBucketsSchema,
  createBucketSchema,
  updateBucketSchema,
  deleteBucketSchema,
  getBucketStatsSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all storage bucket tools
 */
export function registerStorageTools(): void {
  // =========================================================================
  // list_buckets - List all storage buckets
  // =========================================================================
  registerTool(
    'list_buckets',
    'List all storage buckets for a project with their public/private status.',
    'read',
    listBucketsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id } = args as { project_id: string };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_buckets');

      const buckets = await storageService.listBuckets(project_id);

      return {
        success: true,
        result: {
          buckets: buckets.map(b => ({
            id: b.id,
            name: b.name,
            visibility: b.visibility,
            public: b.visibility === 'public',
            fileSizeLimit: b.fileSizeLimit,
            allowedMimeTypes: b.allowedMimeTypes,
            createdAt: b.createdAt,
          })),
          count: buckets.length,
        },
      };
    }
  );

  // =========================================================================
  // get_bucket_stats - Get storage statistics for a bucket
  // =========================================================================
  registerTool(
    'get_bucket_stats',
    'Get storage statistics for a bucket including file count and total size.',
    'read',
    getBucketStatsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, bucket_name } = args as {
        project_id: string;
        bucket_name: string;
      };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.debug({ userId: ctx.userId, project_id, bucket_name }, 'MCP: get_bucket_stats');

      const stats = await storageService.getBucketStats(project_id, bucket_name);

      if (!stats) {
        return {
          success: false,
          error: `Bucket "${bucket_name}" not found`,
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: stats,
      };
    }
  );

  // =========================================================================
  // create_bucket - Create a new storage bucket
  // =========================================================================
  registerTool(
    'create_bucket',
    'Create a new storage bucket with configurable public/private access and file restrictions.',
    'write',
    createBucketSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, name, public: isPublic, file_size_limit, allowed_mime_types } = args as {
        project_id: string;
        name: string;
        public?: boolean;
        file_size_limit?: number;
        allowed_mime_types?: string[];
      };

      // Check access - developer or higher
      if (ctx.role !== 'service' && ctx.role === 'viewer') {
        return {
          success: false,
          error: 'Viewers cannot create buckets',
          errorCode: 'FORBIDDEN',
        };
      }

      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.info({ userId: ctx.userId, project_id, name, isPublic }, 'MCP: create_bucket');

      try {
        const bucket = await storageService.createBucket(project_id, {
          name,
          visibility: isPublic ? 'public' : 'private',
          fileSizeLimit: file_size_limit,
          allowedMimeTypes: allowed_mime_types,
        });

        return {
          success: true,
          result: {
            id: bucket.id,
            name: bucket.name,
            visibility: bucket.visibility,
            public: bucket.visibility === 'public',
            message: `Bucket "${name}" created successfully.`,
          },
          affectedResources: [`project:${project_id}`, `bucket:${bucket.id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('already exists')) {
          return {
            success: false,
            error: `Bucket "${name}" already exists`,
            errorCode: 'ALREADY_EXISTS',
          };
        }
        return {
          success: false,
          error: `Failed to create bucket: ${error.message}`,
          errorCode: 'CREATE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // update_bucket - Update bucket settings
  // =========================================================================
  registerTool(
    'update_bucket',
    'Update storage bucket settings including public access and file restrictions.',
    'write',
    updateBucketSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, bucket_name, public: isPublic, file_size_limit, allowed_mime_types } = args as {
        project_id: string;
        bucket_name: string;
        public?: boolean;
        file_size_limit?: number;
        allowed_mime_types?: string[];
      };

      // Check access - developer or higher
      if (ctx.role !== 'service' && ctx.role === 'viewer') {
        return {
          success: false,
          error: 'Viewers cannot update buckets',
          errorCode: 'FORBIDDEN',
        };
      }

      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.info({ userId: ctx.userId, project_id, bucket_name }, 'MCP: update_bucket');

      try {
        const bucket = await storageService.updateBucket(project_id, bucket_name, {
          visibility: isPublic !== undefined ? (isPublic ? 'public' : 'private') : undefined,
          fileSizeLimit: file_size_limit,
          allowedMimeTypes: allowed_mime_types,
        });

        if (!bucket) {
          return {
            success: false,
            error: `Bucket "${bucket_name}" not found`,
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            id: bucket.id,
            name: bucket.name,
            visibility: bucket.visibility,
            public: bucket.visibility === 'public',
            fileSizeLimit: bucket.fileSizeLimit,
            message: `Bucket "${bucket_name}" updated successfully.`,
          },
          affectedResources: [`project:${project_id}`, `bucket:${bucket.id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Failed to update bucket: ${error.message}`,
          errorCode: 'UPDATE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // delete_bucket - Delete a storage bucket (dangerous)
  // =========================================================================
  registerTool(
    'delete_bucket',
    'Delete a storage bucket and all its contents. This is irreversible. Requires confirm: true.',
    'dangerous',
    deleteBucketSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, bucket_name } = args as {
        project_id: string;
        bucket_name: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can delete buckets',
          errorCode: 'FORBIDDEN',
        };
      }

      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.warn({ userId: ctx.userId, project_id, bucket_name }, 'MCP: delete_bucket');

      try {
        const deleted = await storageService.deleteBucket(project_id, bucket_name);

        if (!deleted) {
          return {
            success: false,
            error: `Bucket "${bucket_name}" not found`,
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            bucket_name,
            message: `Bucket "${bucket_name}" and all contents deleted permanently.`,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('not empty')) {
          return {
            success: false,
            error: 'Bucket is not empty. Delete all files first or use force option.',
            errorCode: 'BUCKET_NOT_EMPTY',
          };
        }
        return {
          success: false,
          error: `Failed to delete bucket: ${error.message}`,
          errorCode: 'DELETE_FAILED',
        };
      }
    }
  );

  logger.debug('Storage tools registered (5 tools)');
}
