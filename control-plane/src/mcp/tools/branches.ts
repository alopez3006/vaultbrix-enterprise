/**
 * Vaultbrix Management MCP - Branch Tools
 * ========================================
 * Tools for database branching: list, get, create, diff, merge, reset, delete.
 */

import { registerTool } from '../index';
import { branchingService } from '../../services/branching';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listBranchesSchema,
  getBranchSchema,
  createBranchSchema,
  diffBranchSchema,
  mergeBranchSchema,
  resetBranchSchema,
  deleteBranchSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all branch management tools
 */
export function registerBranchTools(): void {
  // =========================================================================
  // list_branches - List all branches for a project
  // =========================================================================
  registerTool(
    'list_branches',
    'List all database branches for a Vaultbrix project. Branches allow isolated development and testing.',
    'read',
    listBranchesSchema,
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_branches');

      const branches = await branchingService.listBranches(project_id);

      return {
        success: true,
        result: {
          branches: branches.map(b => ({
            id: b.id,
            name: b.name,
            status: b.status,
            schemaName: b.schemaName,
            parentBranchId: b.parentBranchId,
            gitRef: b.gitRef,
            prNumber: b.prNumber,
            autoDelete: b.autoDelete,
            ttlHours: b.ttlHours,
            createdAt: b.createdAt,
          })),
          count: branches.length,
          mainSchema: project.schemaName,
        },
      };
    }
  );

  // =========================================================================
  // get_branch - Get detailed branch information
  // =========================================================================
  registerTool(
    'get_branch',
    'Get detailed information about a specific database branch.',
    'read',
    getBranchSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, branch_id } = args as { project_id: string; branch_id: string };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      logger.debug({ userId: ctx.userId, project_id, branch_id }, 'MCP: get_branch');

      const branch = await branchingService.getBranch(project_id, branch_id);

      if (!branch) {
        return {
          success: false,
          error: 'Branch not found',
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: {
          id: branch.id,
          name: branch.name,
          status: branch.status,
          schemaName: branch.schemaName,
          parentBranchId: branch.parentBranchId,
          gitRef: branch.gitRef,
          prNumber: branch.prNumber,
          autoDelete: branch.autoDelete,
          ttlHours: branch.ttlHours,
          createdAt: branch.createdAt,
        },
      };
    }
  );

  // =========================================================================
  // create_branch - Create a new database branch
  // =========================================================================
  registerTool(
    'create_branch',
    'Create a new database branch from the main schema or another branch. Useful for development, testing, and PR previews.',
    'write',
    createBranchSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, name, from_branch } = args as {
        project_id: string;
        name: string;
        from_branch?: string;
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

      logger.info({ userId: ctx.userId, project_id, name, from_branch }, 'MCP: create_branch');

      try {
        const branch = await branchingService.createBranch(project_id, {
          name,
          parent_branch_id: from_branch,
          include_data: true,
        });

        return {
          success: true,
          result: {
            id: branch.id,
            name: branch.name,
            status: branch.status,
            schemaName: branch.schemaName,
            parentBranchId: branch.parentBranchId,
            message: `Branch "${name}" created successfully. Connect using schema: ${branch.schemaName}`,
          },
          affectedResources: [`project:${project_id}`, `branch:${branch.id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('duplicate key')) {
          return {
            success: false,
            error: `A branch named "${name}" already exists`,
            errorCode: 'CONFLICT',
          };
        }
        return {
          success: false,
          error: `Failed to create branch: ${error.message}`,
          errorCode: 'BRANCH_CREATION_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // diff_branch - Compare branch to main or another branch
  // =========================================================================
  registerTool(
    'diff_branch',
    'Compare a branch schema to the main schema or another branch. Shows tables added, removed, and modified columns.',
    'read',
    diffBranchSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, branch_id, compare_to } = args as {
        project_id: string;
        branch_id: string;
        compare_to?: string;
      };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      logger.debug({ userId: ctx.userId, project_id, branch_id, compare_to }, 'MCP: diff_branch');

      try {
        const diff = await branchingService.diffBranches(project_id, branch_id, compare_to);

        return {
          success: true,
          result: {
            sourceBranchId: diff.source_branch_id,
            targetBranchId: diff.target_branch_id,
            tablesAdded: diff.tables_added,
            tablesRemoved: diff.tables_removed,
            tablesModified: diff.tables_modified.map(m => ({
              tableName: m.table_name,
              columnsAdded: m.columns_added,
              columnsRemoved: m.columns_removed,
              columnsModified: m.columns_modified,
            })),
            warnings: diff.warnings,
            hasBreakingChanges: diff.warnings.some(w => w.severity === 'error'),
            summary: {
              addedTables: diff.tables_added.length,
              removedTables: diff.tables_removed.length,
              modifiedTables: diff.tables_modified.length,
              totalWarnings: diff.warnings.length,
            },
          },
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Diff failed: ${error.message}`,
          errorCode: 'DIFF_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // merge_branch - Merge branch into main (dangerous)
  // =========================================================================
  registerTool(
    'merge_branch',
    'Merge a branch into the main schema or another branch. Schema changes will be applied to target. Requires confirm: true.',
    'dangerous',
    mergeBranchSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, branch_id, target_branch } = args as {
        project_id: string;
        branch_id: string;
        target_branch?: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can merge branches',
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

      logger.warn({ userId: ctx.userId, project_id, branch_id, target_branch }, 'MCP: merge_branch');

      try {
        const diff = await branchingService.mergeBranch(project_id, branch_id, {
          target_branch_id: target_branch,
          delete_after_merge: true,
        });

        return {
          success: true,
          result: {
            merged: true,
            tablesAdded: diff.tables_added,
            tablesModified: diff.tables_modified.map(m => m.table_name),
            message: `Branch merged successfully. ${diff.tables_added.length} tables added, ${diff.tables_modified.length} tables modified.`,
          },
          affectedResources: [`project:${project_id}`, `branch:${branch_id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('breaking changes')) {
          return {
            success: false,
            error: error.message,
            errorCode: 'BREAKING_CHANGES',
          };
        }
        return {
          success: false,
          error: `Merge failed: ${error.message}`,
          errorCode: 'MERGE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // reset_branch - Reset branch to match parent (dangerous)
  // =========================================================================
  registerTool(
    'reset_branch',
    'Reset a branch to match its parent schema. All changes on the branch will be LOST. Requires confirm: true.',
    'dangerous',
    resetBranchSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, branch_id } = args as {
        project_id: string;
        branch_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can reset branches',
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

      logger.warn({ userId: ctx.userId, project_id, branch_id }, 'MCP: reset_branch');

      try {
        const branch = await branchingService.resetBranch(project_id, branch_id);

        return {
          success: true,
          result: {
            id: branch.id,
            name: branch.name,
            status: branch.status,
            message: `Branch "${branch.name}" has been reset to match its parent schema.`,
          },
          affectedResources: [`project:${project_id}`, `branch:${branch_id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Reset failed: ${error.message}`,
          errorCode: 'RESET_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // delete_branch - Delete a branch (dangerous)
  // =========================================================================
  registerTool(
    'delete_branch',
    'Permanently delete a database branch and its schema. This action is IRREVERSIBLE. Requires confirm: true.',
    'dangerous',
    deleteBranchSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, branch_id } = args as {
        project_id: string;
        branch_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can delete branches',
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

      // Get branch name before deletion
      const branch = await branchingService.getBranch(project_id, branch_id);
      if (!branch) {
        return {
          success: false,
          error: 'Branch not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.warn({ userId: ctx.userId, project_id, branch_id, branchName: branch.name }, 'MCP: delete_branch');

      const success = await branchingService.deleteBranch(project_id, branch_id);

      if (!success) {
        return {
          success: false,
          error: 'Failed to delete branch',
          errorCode: 'DELETE_FAILED',
        };
      }

      return {
        success: true,
        result: {
          message: `Branch "${branch.name}" has been permanently deleted.`,
        },
        affectedResources: [`project:${project_id}`, `branch:${branch_id}`],
      };
    }
  );

  logger.debug('Branch tools registered (7 tools)');
}
