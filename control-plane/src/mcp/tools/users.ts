/**
 * Vaultbrix Management MCP - User Tools
 * ======================================
 * Tools for user management: list, invite, update role, remove, transfer ownership.
 */

import { registerTool } from '../index';
import { usersService } from '../../services/users';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listUsersSchema,
  inviteUserSchema,
  updateUserRoleSchema,
  removeUserSchema,
  transferOwnershipSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all user management tools
 */
export function registerUserTools(): void {
  // =========================================================================
  // list_users - List all users in a project
  // =========================================================================
  registerTool(
    'list_users',
    'List all users in a Vaultbrix project with their roles and status.',
    'read',
    listUsersSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id } = args as { project_id: string };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can list users',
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_users');

      const users = await usersService.listUsers(project_id);

      return {
        success: true,
        result: {
          users: users.map(u => ({
            id: u.id,
            email: u.email,
            role: u.role,
            displayName: u.displayName,
            status: u.status,
            invitedAt: u.invitedAt,
            joinedAt: u.joinedAt,
            lastActiveAt: u.lastActiveAt,
          })),
          count: users.length,
        },
      };
    }
  );

  // =========================================================================
  // invite_user - Invite a user to a project
  // =========================================================================
  registerTool(
    'invite_user',
    'Invite a new user to a Vaultbrix project with a specific role (viewer, developer, or admin).',
    'write',
    inviteUserSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, email, role } = args as {
        project_id: string;
        email: string;
        role: 'viewer' | 'developer' | 'admin';
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can invite users',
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

      logger.info({ userId: ctx.userId, project_id, email, role }, 'MCP: invite_user');

      try {
        const user = await usersService.inviteUser(
          project_id,
          { email, role },
          ctx.userId
        );

        return {
          success: true,
          result: {
            id: user.id,
            email: user.email,
            role: user.role,
            status: user.status,
            message: `Invitation sent to ${email} with role: ${role}`,
          },
          affectedResources: [`project:${project_id}`, `user:${user.id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('already invited')) {
          return {
            success: false,
            error: 'User is already invited to this project',
            errorCode: 'CONFLICT',
          };
        }
        return {
          success: false,
          error: `Failed to invite user: ${error.message}`,
          errorCode: 'INVITE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // update_user_role - Change a user's role (dangerous)
  // =========================================================================
  registerTool(
    'update_user_role',
    'Update a user\'s role in a Vaultbrix project. Requires confirm: true.',
    'dangerous',
    updateUserRoleSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, user_id, role } = args as {
        project_id: string;
        user_id: string;
        role: 'viewer' | 'developer' | 'admin';
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can update user roles',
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

      logger.warn({ userId: ctx.userId, project_id, user_id, newRole: role }, 'MCP: update_user_role');

      try {
        const user = await usersService.updateUser(project_id, user_id, { role });

        if (!user) {
          return {
            success: false,
            error: 'User not found',
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            id: user.id,
            email: user.email,
            role: user.role,
            message: `User ${user.email} role updated to: ${role}`,
          },
          affectedResources: [`project:${project_id}`, `user:${user_id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Failed to update user role: ${error.message}`,
          errorCode: 'UPDATE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // remove_user - Remove a user from a project (dangerous)
  // =========================================================================
  registerTool(
    'remove_user',
    'Remove a user from a Vaultbrix project. The owner cannot be removed. Requires confirm: true.',
    'dangerous',
    removeUserSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, user_id } = args as {
        project_id: string;
        user_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can remove users',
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

      // Get user info before removal
      const user = await usersService.getUser(project_id, user_id);
      if (!user) {
        return {
          success: false,
          error: 'User not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.warn({ userId: ctx.userId, project_id, user_id, email: user.email }, 'MCP: remove_user');

      try {
        const success = await usersService.removeUser(project_id, user_id);

        if (!success) {
          return {
            success: false,
            error: 'Failed to remove user',
            errorCode: 'REMOVE_FAILED',
          };
        }

        return {
          success: true,
          result: {
            message: `User ${user.email} has been removed from the project.`,
          },
          affectedResources: [`project:${project_id}`, `user:${user_id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('Cannot remove')) {
          return {
            success: false,
            error: error.message,
            errorCode: 'CANNOT_REMOVE_OWNER',
          };
        }
        return {
          success: false,
          error: `Failed to remove user: ${error.message}`,
          errorCode: 'REMOVE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // transfer_ownership - Transfer project ownership (dangerous)
  // =========================================================================
  registerTool(
    'transfer_ownership',
    'Transfer project ownership to another user. This action CANNOT be undone. The new owner must be an active member. Requires confirm: true.',
    'dangerous',
    transferOwnershipSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, new_owner_id } = args as {
        project_id: string;
        new_owner_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can transfer ownership',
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

      // Get new owner info
      const newOwner = await usersService.getUser(project_id, new_owner_id);
      if (!newOwner) {
        return {
          success: false,
          error: 'New owner not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.warn({ userId: ctx.userId, project_id, new_owner_id, newOwnerEmail: newOwner.email }, 'MCP: transfer_ownership');

      try {
        await usersService.transferOwnership(project_id, ctx.userId, new_owner_id);

        return {
          success: true,
          result: {
            message: `Project ownership transferred to ${newOwner.email}. You are now an admin.`,
            newOwnerId: new_owner_id,
            newOwnerEmail: newOwner.email,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('not the owner')) {
          return {
            success: false,
            error: 'Only the current owner can transfer ownership',
            errorCode: 'NOT_OWNER',
          };
        }
        return {
          success: false,
          error: `Failed to transfer ownership: ${error.message}`,
          errorCode: 'TRANSFER_FAILED',
        };
      }
    }
  );

  logger.debug('User tools registered (5 tools)');
}
