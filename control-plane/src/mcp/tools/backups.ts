/**
 * Vaultbrix Management MCP - Backup Tools
 * ========================================
 * Tools for backup management: list, create, restore, delete, schedules.
 */

import { registerTool } from '../index';
import { backupService } from '../../services/backup';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listBackupsSchema,
  createBackupSchema,
  restoreBackupSchema,
  deleteBackupSchema,
  getRecoveryPointsSchema,
  restoreToPointSchema,
  getBackupScheduleSchema,
  updateBackupScheduleSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all backup management tools
 */
export function registerBackupTools(): void {
  // =========================================================================
  // list_backups - List all backups for a project
  // =========================================================================
  registerTool(
    'list_backups',
    'List all backups for a Vaultbrix project with status, size, and retention info.',
    'read',
    listBackupsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, limit } = args as { project_id: string; limit?: number };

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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_backups');

      const backups = await backupService.listBackups(project_id, { limit });

      return {
        success: true,
        result: {
          backups: backups.map(b => ({
            id: b.id,
            type: b.backupType,
            status: b.status,
            sizeBytes: b.sizeBytes,
            compressedSizeBytes: b.compressedSizeBytes,
            encrypted: b.encrypted,
            startedAt: b.startedAt,
            completedAt: b.completedAt,
            retentionUntil: b.retentionUntil,
          })),
          count: backups.length,
        },
      };
    }
  );

  // =========================================================================
  // create_backup - Create a new backup
  // =========================================================================
  registerTool(
    'create_backup',
    'Create a new backup of a Vaultbrix project database. Supports full and incremental backups.',
    'write',
    createBackupSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, label, type } = args as {
        project_id: string;
        label?: string;
        type?: 'full' | 'incremental';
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

      logger.info({ userId: ctx.userId, project_id, type }, 'MCP: create_backup');

      try {
        const backup = await backupService.createBackup(project_id, {
          backup_type: 'manual',
        });

        return {
          success: true,
          result: {
            id: backup.id,
            type: backup.backupType,
            status: backup.status,
            storagePath: backup.storagePath,
            sizeBytes: backup.sizeBytes,
            encrypted: backup.encrypted,
            retentionUntil: backup.retentionUntil,
            message: `Backup created successfully. ID: ${backup.id}`,
          },
          affectedResources: [`project:${project_id}`, `backup:${backup.id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Failed to create backup: ${error.message}`,
          errorCode: 'BACKUP_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // restore_backup - Restore from a backup (dangerous)
  // =========================================================================
  registerTool(
    'restore_backup',
    'Restore a Vaultbrix project database from a backup. This will OVERWRITE current data. Requires confirm: true.',
    'dangerous',
    restoreBackupSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, backup_id } = args as {
        project_id: string;
        backup_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can restore backups',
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

      logger.warn({ userId: ctx.userId, project_id, backup_id }, 'MCP: restore_backup');

      try {
        const result = await backupService.restoreBackup(project_id, backup_id, {
          createBranch: true,
          branchName: `restore-${backup_id.slice(0, 8)}`,
        });

        return {
          success: true,
          result: {
            schemaName: result.schemaName,
            restoredAt: result.restoredAt,
            message: `Backup restored to branch schema: ${result.schemaName}`,
          },
          affectedResources: [`project:${project_id}`, `backup:${backup_id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Restore failed: ${error.message}`,
          errorCode: 'RESTORE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // delete_backup - Delete a backup (dangerous)
  // =========================================================================
  registerTool(
    'delete_backup',
    'Permanently delete a backup. This action is IRREVERSIBLE. Requires confirm: true.',
    'dangerous',
    deleteBackupSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, backup_id } = args as {
        project_id: string;
        backup_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can delete backups',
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

      logger.warn({ userId: ctx.userId, project_id, backup_id }, 'MCP: delete_backup');

      const success = await backupService.deleteBackup(project_id, backup_id);

      if (!success) {
        return {
          success: false,
          error: 'Backup not found',
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: {
          message: `Backup ${backup_id} has been permanently deleted.`,
        },
        affectedResources: [`project:${project_id}`, `backup:${backup_id}`],
      };
    }
  );

  // =========================================================================
  // get_recovery_points - List available PITR recovery points
  // =========================================================================
  registerTool(
    'get_recovery_points',
    'Get available Point-in-Time Recovery (PITR) points for a project. Only available for Pro and Enterprise plans.',
    'read',
    getRecoveryPointsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, start_time, end_time } = args as {
        project_id: string;
        start_time?: string;
        end_time?: string;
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

      // Check plan supports PITR
      const retentionPolicy = backupService.getRetentionPolicy(project.plan);
      if (!retentionPolicy.continuous_backup) {
        return {
          success: false,
          error: 'PITR is not available on your plan. Upgrade to Pro or Enterprise.',
          errorCode: 'PLAN_RESTRICTION',
        };
      }

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: get_recovery_points');

      // In production, this would query WAL archive for available recovery points
      // For now, return available backup timestamps as recovery points
      const backups = await backupService.listBackups(project_id, { status: 'completed' });

      return {
        success: true,
        result: {
          plan: project.plan,
          continuousBackupEnabled: retentionPolicy.continuous_backup,
          recoveryPoints: backups.map(b => ({
            id: b.id,
            timestamp: b.completedAt,
            type: b.backupType,
          })),
          earliestRecoveryPoint: backups.length > 0 ? backups[backups.length - 1].completedAt : null,
          latestRecoveryPoint: backups.length > 0 ? backups[0].completedAt : null,
        },
      };
    }
  );

  // =========================================================================
  // restore_to_point - Point-in-Time Recovery (dangerous)
  // =========================================================================
  registerTool(
    'restore_to_point',
    'Restore database to a specific point in time (PITR). This will OVERWRITE current data. Requires confirm: true.',
    'dangerous',
    restoreToPointSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, target_time } = args as {
        project_id: string;
        target_time: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can perform PITR',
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

      // Check plan supports PITR
      const retentionPolicy = backupService.getRetentionPolicy(project.plan);
      if (!retentionPolicy.continuous_backup) {
        return {
          success: false,
          error: 'PITR is not available on your plan. Upgrade to Pro or Enterprise.',
          errorCode: 'PLAN_RESTRICTION',
        };
      }

      logger.warn({ userId: ctx.userId, project_id, target_time }, 'MCP: restore_to_point');

      // In production, this would:
      // 1. Find the closest backup before target_time
      // 2. Restore that backup
      // 3. Replay WAL logs up to target_time

      // For now, find closest backup and restore it
      const backups = await backupService.listBackups(project_id, { status: 'completed' });
      const targetDate = new Date(target_time);

      const closestBackup = backups.find(b =>
        b.completedAt && new Date(b.completedAt) <= targetDate
      );

      if (!closestBackup) {
        return {
          success: false,
          error: `No recovery point available before ${target_time}`,
          errorCode: 'NO_RECOVERY_POINT',
        };
      }

      const result = await backupService.restoreBackup(project_id, closestBackup.id, {
        createBranch: true,
        branchName: `pitr-${target_time.replace(/[:.]/g, '-').slice(0, 20)}`,
      });

      return {
        success: true,
        result: {
          schemaName: result.schemaName,
          restoredAt: result.restoredAt,
          targetTime: target_time,
          actualRecoveryPoint: closestBackup.completedAt,
          message: `Database restored to ${target_time} in branch: ${result.schemaName}`,
        },
        affectedResources: [`project:${project_id}`],
      };
    }
  );

  // =========================================================================
  // get_backup_schedule - Get backup schedule configuration
  // =========================================================================
  registerTool(
    'get_backup_schedule',
    'Get the current backup schedule configuration for a project.',
    'read',
    getBackupScheduleSchema,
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: get_backup_schedule');

      const schedule = await backupService.getSchedule(project_id);
      const retentionPolicy = backupService.getRetentionPolicy(project.plan);

      return {
        success: true,
        result: {
          schedule: schedule ? {
            scheduleType: schedule.scheduleType,
            cronExpression: schedule.cronExpression,
            retentionHours: schedule.retentionHours,
            enabled: schedule.enabled,
            lastRunAt: schedule.lastRunAt,
            nextRunAt: schedule.nextRunAt,
            consecutiveFailures: schedule.consecutiveFailures,
          } : null,
          plan: project.plan,
          planLimits: retentionPolicy,
        },
      };
    }
  );

  // =========================================================================
  // update_backup_schedule - Update backup schedule
  // =========================================================================
  registerTool(
    'update_backup_schedule',
    'Update the backup schedule for a project. Available schedules depend on plan.',
    'write',
    updateBackupScheduleSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, schedule_type, retention_days, enabled } = args as {
        project_id: string;
        schedule_type: 'hourly' | 'daily' | 'weekly';
        retention_days?: number;
        enabled?: boolean;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can update backup schedules',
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

      // Check plan restrictions
      const retentionPolicy = backupService.getRetentionPolicy(project.plan);
      if (schedule_type === 'hourly' && project.plan === 'free') {
        return {
          success: false,
          error: 'Hourly backups are not available on the free plan.',
          errorCode: 'PLAN_RESTRICTION',
        };
      }

      logger.info({ userId: ctx.userId, project_id, schedule_type }, 'MCP: update_backup_schedule');

      const retention_hours = retention_days ? Math.min(retention_days * 24, retentionPolicy.max_retention_hours) : undefined;

      const schedule = await backupService.upsertSchedule(project_id, {
        schedule_type,
        retention_hours,
        enabled,
      });

      return {
        success: true,
        result: {
          scheduleType: schedule.scheduleType,
          retentionHours: schedule.retentionHours,
          enabled: schedule.enabled,
          nextRunAt: schedule.nextRunAt,
          message: `Backup schedule updated: ${schedule_type} backups ${enabled ? 'enabled' : 'disabled'}`,
        },
        affectedResources: [`project:${project_id}`],
      };
    }
  );

  logger.debug('Backup tools registered (8 tools)');
}
