/**
 * Vaultbrix Management MCP - Project Tools
 * =========================================
 * Tools for project lifecycle management: list, get, create, pause, resume, delete.
 */

import { registerTool } from '../index';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listProjectsSchema,
  getProjectSchema,
  createProjectSchema,
  pauseProjectSchema,
  resumeProjectSchema,
  deleteProjectSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all project management tools
 */
export function registerProjectTools(): void {
  // =========================================================================
  // list_projects - List all projects accessible to the user
  // =========================================================================
  registerTool(
    'list_projects',
    'List all Vaultbrix projects/databases you have access to. Optionally filter by status (active, paused, deleted).',
    'read',
    listProjectsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { status } = args as { status?: string };

      logger.debug({ userId: ctx.userId, status }, 'MCP: list_projects');

      const projects = await provisioner.listTenants(status);

      // Filter by user's tenant access if not a service account
      const filteredProjects = ctx.role === 'service'
        ? projects
        : projects.filter(p => ctx.tenantAccess.includes(p.id));

      return {
        success: true,
        result: {
          projects: filteredProjects.map(p => ({
            id: p.id,
            name: p.name,
            slug: p.slug,
            status: p.status,
            plan: p.plan,
            ownerEmail: p.ownerEmail,
            createdAt: p.createdAt,
          })),
          count: filteredProjects.length,
        },
      };
    }
  );

  // =========================================================================
  // get_project - Get detailed project information
  // =========================================================================
  registerTool(
    'get_project',
    'Get detailed information about a specific Vaultbrix project including schema name, status, plan, and owner.',
    'read',
    getProjectSchema,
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: get_project');

      const project = await provisioner.getTenant(project_id);

      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: {
          id: project.id,
          name: project.name,
          slug: project.slug,
          status: project.status,
          plan: project.plan,
          ownerEmail: project.ownerEmail,
          schemaName: project.schemaName,
          createdAt: project.createdAt,
          sniparaProjectId: project.sniparaProjectId,
          sniparaMcpEndpoint: project.sniparaMcpEndpoint,
        },
      };
    }
  );

  // =========================================================================
  // create_project - Create a new project/database
  // =========================================================================
  registerTool(
    'create_project',
    'Create a new Vaultbrix project with a dedicated PostgreSQL schema. Includes automatic Snipara context engine setup and backup configuration based on the selected plan.',
    'write',
    createProjectSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { name, owner_email, slug, plan } = args as {
        name: string;
        owner_email: string;
        slug?: string;
        plan?: 'free' | 'pro' | 'enterprise';
      };

      logger.info({ userId: ctx.userId, name, owner_email, plan }, 'MCP: create_project');

      try {
        const project = await provisioner.createTenant({
          name,
          ownerEmail: owner_email,
          slug,
          plan,
        });

        return {
          success: true,
          result: {
            id: project.id,
            name: project.name,
            slug: project.slug,
            status: project.status,
            plan: project.plan,
            ownerEmail: project.ownerEmail,
            schemaName: project.schemaName,
            createdAt: project.createdAt,
            message: `Project "${name}" created successfully with schema "${project.schemaName}"`,
          },
          affectedResources: [`project:${project.id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('duplicate key')) {
          return {
            success: false,
            error: 'A project with this slug already exists',
            errorCode: 'CONFLICT',
          };
        }
        throw error;
      }
    }
  );

  // =========================================================================
  // pause_project - Pause a project (dangerous)
  // =========================================================================
  registerTool(
    'pause_project',
    'Pause a Vaultbrix project. The database becomes inaccessible but data is preserved. Requires confirm: true.',
    'dangerous',
    pauseProjectSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id } = args as { project_id: string; confirm: true };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      logger.warn({ userId: ctx.userId, project_id }, 'MCP: pause_project');

      const project = await provisioner.pauseTenant(project_id);

      if (!project) {
        return {
          success: false,
          error: 'Project not found or cannot be paused',
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: {
          id: project.id,
          name: project.name,
          status: project.status,
          message: `Project "${project.name}" has been paused. Use resume_project to reactivate it.`,
        },
        affectedResources: [`project:${project.id}`],
      };
    }
  );

  // =========================================================================
  // resume_project - Resume a paused project
  // =========================================================================
  registerTool(
    'resume_project',
    'Resume a paused Vaultbrix project. The database becomes accessible again.',
    'dangerous',
    resumeProjectSchema,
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

      logger.info({ userId: ctx.userId, project_id }, 'MCP: resume_project');

      const project = await provisioner.resumeTenant(project_id);

      if (!project) {
        return {
          success: false,
          error: 'Project not found or not paused',
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: {
          id: project.id,
          name: project.name,
          status: project.status,
          message: `Project "${project.name}" has been resumed and is now active.`,
        },
        affectedResources: [`project:${project.id}`],
      };
    }
  );

  // =========================================================================
  // delete_project - Delete a project (dangerous)
  // =========================================================================
  registerTool(
    'delete_project',
    'Permanently delete a Vaultbrix project. Optionally drop the database schema. This action is IRREVERSIBLE. Requires confirm: true.',
    'dangerous',
    deleteProjectSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, drop_schema } = args as {
        project_id: string;
        drop_schema: boolean;
        confirm: true;
      };

      // Check access - only project admin can delete
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can delete projects',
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

      logger.warn({ userId: ctx.userId, project_id, drop_schema }, 'MCP: delete_project');

      // Get project name before deletion for the message
      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      const success = await provisioner.deleteTenant(project_id, drop_schema);

      if (!success) {
        return {
          success: false,
          error: 'Failed to delete project',
          errorCode: 'INTERNAL_ERROR',
        };
      }

      return {
        success: true,
        result: {
          message: drop_schema
            ? `Project "${project.name}" and its database schema have been permanently deleted.`
            : `Project "${project.name}" has been deleted. Database schema preserved for recovery.`,
          schemaDropped: drop_schema,
        },
        affectedResources: [`project:${project_id}`],
      };
    }
  );

  logger.debug('Project tools registered (6 tools)');
}
