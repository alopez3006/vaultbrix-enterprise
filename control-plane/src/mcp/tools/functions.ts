/**
 * Vaultbrix Management MCP - Edge Functions Tools
 * ================================================
 * Tools for edge function management: deploy, update, delete, logs, rollback.
 */

import { registerTool } from '../index';
import { functionsService } from '../../services/functions';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listFunctionsSchema,
  getFunctionSchema,
  deployFunctionSchema,
  updateFunctionSchema,
  deleteFunctionSchema,
  getFunctionLogsSchema,
  rollbackFunctionSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all edge function tools
 */
export function registerFunctionTools(): void {
  // =========================================================================
  // list_functions - List all edge functions
  // =========================================================================
  registerTool(
    'list_functions',
    'List all edge functions for a project with their status and version info.',
    'read',
    listFunctionsSchema,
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_functions');

      const functions = await functionsService.listFunctions(project_id);

      return {
        success: true,
        result: {
          functions: functions.map(f => ({
            id: f.id,
            name: f.name,
            slug: f.slug,
            status: f.status,
            version: f.version,
            createdAt: f.createdAt,
            updatedAt: f.updatedAt,
          })),
          count: functions.length,
        },
      };
    }
  );

  // =========================================================================
  // get_function - Get function details
  // =========================================================================
  registerTool(
    'get_function',
    'Get detailed information about an edge function including versions and configuration.',
    'read',
    getFunctionSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, function_slug } = args as {
        project_id: string;
        function_slug: string;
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

      logger.debug({ userId: ctx.userId, project_id, function_slug }, 'MCP: get_function');

      const func = await functionsService.getFunction(project_id, function_slug);

      if (!func) {
        return {
          success: false,
          error: `Function "${function_slug}" not found`,
          errorCode: 'NOT_FOUND',
        };
      }

      // Get version history
      const versions = await functionsService.getVersions(project_id, function_slug);

      return {
        success: true,
        result: {
          ...func,
          versions: versions.map(v => ({
            version: v.version,
            createdAt: v.createdAt,
            status: v.status,
          })),
        },
      };
    }
  );

  // =========================================================================
  // get_function_logs - Get function invocation logs
  // =========================================================================
  registerTool(
    'get_function_logs',
    'Get recent invocation logs for an edge function.',
    'read',
    getFunctionLogsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, function_slug, limit } = args as {
        project_id: string;
        function_slug: string;
        limit?: number;
      };

      // Check access - developer or higher for logs
      if (ctx.role !== 'service' && ctx.role === 'viewer') {
        return {
          success: false,
          error: 'Viewers cannot access function logs',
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

      logger.debug({ userId: ctx.userId, project_id, function_slug }, 'MCP: get_function_logs');

      const logs = await functionsService.getInvocations(project_id, function_slug, limit || 100);

      return {
        success: true,
        result: {
          function_slug,
          logs: logs.map(l => ({
            id: l.id,
            status: l.status,
            duration_ms: l.durationMs,
            http_status: l.httpStatus,
            invoked_at: l.invokedAt,
            error_message: l.errorMessage,
          })),
          count: logs.length,
        },
      };
    }
  );

  // =========================================================================
  // deploy_function - Deploy a new edge function
  // =========================================================================
  registerTool(
    'deploy_function',
    'Deploy a new edge function or create a new version of an existing function.',
    'write',
    deployFunctionSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, name, code, verify_jwt, import_map, entrypoint } = args as {
        project_id: string;
        name: string;
        code: string;
        verify_jwt?: boolean;
        import_map?: string;
        entrypoint?: string;
      };

      // Check access - developer or higher
      if (ctx.role !== 'service' && ctx.role === 'viewer') {
        return {
          success: false,
          error: 'Viewers cannot deploy functions',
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

      logger.info({ userId: ctx.userId, project_id, name }, 'MCP: deploy_function');

      try {
        // Package code as files array expected by service
        const files = [
          { name: entrypoint || 'index.ts', content: code },
        ];
        if (import_map) {
          files.push({ name: 'deno.json', content: import_map });
        }

        const func = await functionsService.deployFunction(project_id, {
          name,
          entrypoint: entrypoint || 'index.ts',
          verifyJwt: verify_jwt ?? true,
          files,
        });

        return {
          success: true,
          result: {
            id: func.id,
            name: func.name,
            slug: func.slug,
            version: func.version,
            status: func.status,
            invoke_url: func.invokeUrl,
            message: `Function "${name}" deployed successfully (version ${func.version}).`,
          },
          affectedResources: [`project:${project_id}`, `function:${func.id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('syntax')) {
          return {
            success: false,
            error: `Deployment failed: ${error.message}`,
            errorCode: 'SYNTAX_ERROR',
          };
        }
        if (error.message?.includes('limit')) {
          return {
            success: false,
            error: error.message,
            errorCode: 'PLAN_RESTRICTION',
          };
        }
        return {
          success: false,
          error: `Deployment failed: ${error.message}`,
          errorCode: 'DEPLOY_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // update_function - Update function configuration
  // =========================================================================
  registerTool(
    'update_function',
    'Update edge function configuration without deploying new code.',
    'write',
    updateFunctionSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, function_slug, verify_jwt, status } = args as {
        project_id: string;
        function_slug: string;
        verify_jwt?: boolean;
        status?: 'active' | 'disabled';
      };

      // Check access - developer or higher
      if (ctx.role !== 'service' && ctx.role === 'viewer') {
        return {
          success: false,
          error: 'Viewers cannot update functions',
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

      logger.info({ userId: ctx.userId, project_id, function_slug }, 'MCP: update_function');

      try {
        const func = await functionsService.updateFunction(project_id, function_slug, {
          verifyJwt: verify_jwt,
          status,
        });

        if (!func) {
          return {
            success: false,
            error: `Function "${function_slug}" not found`,
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            id: func.id,
            name: func.name,
            slug: func.slug,
            message: `Function "${function_slug}" updated successfully.`,
          },
          affectedResources: [`project:${project_id}`, `function:${func.id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Update failed: ${error.message}`,
          errorCode: 'UPDATE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // delete_function - Delete an edge function (dangerous)
  // =========================================================================
  registerTool(
    'delete_function',
    'Delete an edge function and all its versions. This is irreversible. Requires confirm: true.',
    'dangerous',
    deleteFunctionSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, function_slug } = args as {
        project_id: string;
        function_slug: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can delete functions',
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

      logger.warn({ userId: ctx.userId, project_id, function_slug }, 'MCP: delete_function');

      try {
        const deleted = await functionsService.deleteFunction(project_id, function_slug);

        if (!deleted) {
          return {
            success: false,
            error: `Function "${function_slug}" not found`,
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            function_slug,
            message: `Function "${function_slug}" deleted permanently.`,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Delete failed: ${error.message}`,
          errorCode: 'DELETE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // rollback_function - Rollback to a previous version (dangerous)
  // =========================================================================
  registerTool(
    'rollback_function',
    'Rollback an edge function to a previous version. Requires confirm: true.',
    'dangerous',
    rollbackFunctionSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, function_slug, target_version } = args as {
        project_id: string;
        function_slug: string;
        target_version: number;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can rollback functions',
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

      logger.warn({ userId: ctx.userId, project_id, function_slug, target_version }, 'MCP: rollback_function');

      try {
        const func = await functionsService.rollbackToVersion(project_id, function_slug, target_version);

        if (!func) {
          return {
            success: false,
            error: `Function "${function_slug}" or version ${target_version} not found`,
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            function_slug,
            previous_version: func.version,
            rolled_back_to: target_version,
            message: `Function "${function_slug}" rolled back to version ${target_version}.`,
          },
          affectedResources: [`project:${project_id}`, `function:${func.id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Rollback failed: ${error.message}`,
          errorCode: 'ROLLBACK_FAILED',
        };
      }
    }
  );

  logger.debug('Function tools registered (7 tools)');
}
