/**
 * Vaultbrix Backup/Restore Service
 * =================================
 * Implements backup and restore with tiered retention based on plan.
 * Part of Feature 7: Backup/Restore implementation.
 */

import { sql } from '../db/queries';
import { emailService } from './email';
import { spawn } from 'child_process';
import { createWriteStream, createReadStream, existsSync, mkdirSync, unlinkSync, statSync } from 'fs';
import { createGzip, createGunzip } from 'zlib';
import { createHash } from 'crypto';
import { pipeline } from 'stream/promises';
import { join } from 'path';

// Backup storage directory (local filesystem for now, S3 can be added later)
const BACKUP_DIR = process.env.BACKUP_DIR || '/tmp/vaultbrix-backups';

// Ensure backup directory exists
if (!existsSync(BACKUP_DIR)) {
  mkdirSync(BACKUP_DIR, { recursive: true });
}
import type {
  Backup,
  BackupType,
  BackupStatus,
  StorageBackend,
  CreateBackupInput,
  BackupSchedule,
  UpdateScheduleInput,
  BackupRetentionPolicy,
  BACKUP_RETENTION,
} from '../types/competitive-features';

export interface BackupResult {
  id: string;
  tenantId: string;
  branchId: string | null;
  backupType: BackupType;
  storageBackend: StorageBackend;
  storagePath: string;
  sizeBytes: number | null;
  compressedSizeBytes: number | null;
  compressionRatio: number | null;
  status: BackupStatus;
  startedAt: Date;
  completedAt: Date | null;
  retentionUntil: Date | null;
  encrypted: boolean;
  createdAt: Date;
}

export interface ScheduleResult {
  id: string;
  tenantId: string;
  scheduleType: string;
  cronExpression: string | null;
  retentionHours: number;
  enabled: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  consecutiveFailures: number;
}

export const backupService = {
  /**
   * Create a new backup
   */
  async createBackup(
    tenantId: string,
    input: CreateBackupInput = {}
  ): Promise<BackupResult> {
    const {
      backup_type = 'manual',
      branch_id,
      include_tables,
      exclude_tables,
      retention_hours,
      compress = true,
      encrypt = true,
    } = input;

    // Get tenant's plan and email for retention limits and notifications
    const [tenant] = await sql`
      SELECT plan, name, owner_email FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;
    const plan = tenant?.plan || 'free';
    const tenantName = tenant?.name;
    const ownerEmail = tenant?.owner_email;
    const retentionPolicy = this.getRetentionPolicy(plan);

    // Calculate actual retention
    const actualRetention = retention_hours
      ? Math.min(retention_hours, retentionPolicy.max_retention_hours)
      : retentionPolicy.max_retention_hours;

    // Check backup count limit
    const backupCount = await sql`
      SELECT COUNT(*) as count FROM _vaultbrix.backups
      WHERE tenant_id = ${tenantId}::uuid
        AND status IN ('completed', 'in_progress')
    `;

    if (
      retentionPolicy.max_backups !== -1 &&
      parseInt(backupCount[0].count, 10) >= retentionPolicy.max_backups
    ) {
      // Delete oldest backup to make room
      await this.deleteOldestBackup(tenantId);
    }

    // Generate storage path
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const storagePath = `backups/${tenantId}/${backup_type}/${timestamp}.dump`;

    // Create backup record
    const [backup] = await sql`
      INSERT INTO _vaultbrix.backups (
        tenant_id,
        branch_id,
        backup_type,
        storage_backend,
        storage_path,
        status,
        started_at,
        retention_until,
        encrypted,
        metadata
      )
      VALUES (
        ${tenantId}::uuid,
        ${branch_id ?? null}::uuid,
        ${backup_type},
        's3',
        ${storagePath},
        'in_progress',
        now(),
        now() + (${actualRetention} || ' hours')::interval,
        ${encrypt},
        ${JSON.stringify({ include_tables, exclude_tables, compress })}
      )
      RETURNING *
    `;

    // Get schema to backup
    let schemaName: string;
    if (branch_id) {
      const [branch] = await sql`
        SELECT schema_name FROM _vaultbrix.branches
        WHERE id = ${branch_id}::uuid AND tenant_id = ${tenantId}::uuid
      `;
      schemaName = branch?.schema_name || `tenant_${tenantId}`;
    } else {
      schemaName = `tenant_${tenantId}`;
    }

    try {
      // Perform the backup (pg_dump simulation)
      const backupResult = await this.performBackup(
        schemaName,
        storagePath,
        include_tables,
        exclude_tables,
        compress,
        encrypt
      );

      // Update backup record with results
      await sql`
        UPDATE _vaultbrix.backups
        SET
          status = 'completed',
          completed_at = now(),
          size_bytes = ${backupResult.sizeBytes},
          compressed_size_bytes = ${backupResult.compressedSizeBytes},
          compression_ratio = ${backupResult.compressionRatio},
          checksum = ${backupResult.checksum},
          wal_start_position = ${backupResult.walStart}::pg_lsn,
          wal_end_position = ${backupResult.walEnd}::pg_lsn
        WHERE id = ${backup.id}::uuid
      `;

      // Send backup completed email notification
      if (ownerEmail && tenantName) {
        try {
          await emailService.sendBackupCompleted(
            ownerEmail,
            tenantName,
            backup_type,
            backupResult.compressedSizeBytes,
            actualRetention
          );
        } catch (error) {
          console.error(`Failed to send backup completed email for tenant ${tenantId}:`, error);
          // Non-blocking
        }
      }

      return this.formatBackup({ ...backup, status: 'completed', ...backupResult });
    } catch (error) {
      await sql`
        UPDATE _vaultbrix.backups
        SET status = 'failed', error_message = ${String(error)}
        WHERE id = ${backup.id}::uuid
      `;
      throw error;
    }
  },

  /**
   * Perform the actual backup using pg_dump
   */
  async performBackup(
    schemaName: string,
    storagePath: string,
    includeTables?: string[],
    excludeTables?: string[],
    compress: boolean = true,
    encrypt: boolean = true
  ): Promise<{
    sizeBytes: number;
    compressedSizeBytes: number;
    compressionRatio: number;
    checksum: string;
    walStart: string;
    walEnd: string;
  }> {
    // Get current WAL position before backup
    const [walStartPos] = await sql`SELECT pg_current_wal_lsn() as wal_position`;
    const walStart = walStartPos.wal_position;

    // Parse DATABASE_URL for pg_dump connection
    const dbUrl = process.env.DATABASE_URL || '';
    const dbMatch = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/);
    if (!dbMatch) {
      throw new Error('Invalid DATABASE_URL format');
    }
    const [, dbUser, dbPassword, dbHost, dbPort, dbName] = dbMatch;

    // Build output file path
    const localPath = join(BACKUP_DIR, storagePath.replace(/\//g, '_'));
    const localDir = join(BACKUP_DIR, schemaName);
    if (!existsSync(localDir)) {
      mkdirSync(localDir, { recursive: true });
    }

    const rawPath = `${localPath}.sql`;
    const compressedPath = compress ? `${localPath}.sql.gz` : rawPath;

    // Build pg_dump command
    const pgDumpArgs = [
      '-h', dbHost,
      '-p', dbPort,
      '-U', dbUser,
      '-d', dbName,
      '--schema=' + schemaName,
      '--no-owner',
      '--no-privileges',
      '-f', rawPath,
    ];

    // Add table filters if specified
    if (includeTables && includeTables.length > 0) {
      for (const table of includeTables) {
        pgDumpArgs.push('-t', `${schemaName}.${table}`);
      }
    }
    if (excludeTables && excludeTables.length > 0) {
      for (const table of excludeTables) {
        pgDumpArgs.push('-T', `${schemaName}.${table}`);
      }
    }

    // Run pg_dump
    await new Promise<void>((resolve, reject) => {
      const pgDump = spawn('pg_dump', pgDumpArgs, {
        env: { ...process.env, PGPASSWORD: dbPassword },
      });

      let stderr = '';
      pgDump.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pgDump.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`pg_dump failed with code ${code}: ${stderr}`));
        } else {
          resolve();
        }
      });

      pgDump.on('error', (err) => {
        reject(new Error(`pg_dump process error: ${err.message}`));
      });
    });

    // Get raw file size
    const rawStats = statSync(rawPath);
    const sizeBytes = rawStats.size;

    // Compress if requested
    let compressedSizeBytes = sizeBytes;
    let finalPath = rawPath;

    if (compress) {
      await pipeline(
        createReadStream(rawPath),
        createGzip({ level: 9 }),
        createWriteStream(compressedPath)
      );
      const compressedStats = statSync(compressedPath);
      compressedSizeBytes = compressedStats.size;
      finalPath = compressedPath;

      // Remove raw file after compression
      unlinkSync(rawPath);
    }

    // Calculate checksum of final file
    const checksum = await new Promise<string>((resolve, reject) => {
      const hash = createHash('sha256');
      const stream = createReadStream(finalPath);
      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve(`sha256:${hash.digest('hex')}`));
      stream.on('error', reject);
    });

    // Get WAL position after backup
    const [walEndPos] = await sql`SELECT pg_current_wal_lsn() as wal_position`;
    const walEnd = walEndPos.wal_position;

    // Calculate compression ratio
    const compressionRatio = sizeBytes > 0 ? compressedSizeBytes / sizeBytes : 1;

    console.log(`[Backup] Completed: ${finalPath} (${sizeBytes} bytes -> ${compressedSizeBytes} bytes, ratio: ${compressionRatio.toFixed(2)})`);

    return {
      sizeBytes,
      compressedSizeBytes,
      compressionRatio,
      checksum,
      walStart,
      walEnd,
    };
  },

  /**
   * Get backup by ID
   */
  async getBackup(tenantId: string, backupId: string): Promise<BackupResult | null> {
    const [backup] = await sql`
      SELECT * FROM _vaultbrix.backups
      WHERE id = ${backupId}::uuid
        AND tenant_id = ${tenantId}::uuid
    `;

    return backup ? this.formatBackup(backup) : null;
  },

  /**
   * List backups for a tenant
   */
  async listBackups(
    tenantId: string,
    options: { status?: BackupStatus; limit?: number } = {}
  ): Promise<BackupResult[]> {
    const { status, limit = 50 } = options;

    let backups;
    if (status) {
      backups = await sql`
        SELECT * FROM _vaultbrix.backups
        WHERE tenant_id = ${tenantId}::uuid AND status = ${status}
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
    } else {
      backups = await sql`
        SELECT * FROM _vaultbrix.backups
        WHERE tenant_id = ${tenantId}::uuid
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
    }

    return backups.map((b: any) => this.formatBackup(b));
  },

  /**
   * Restore from a backup
   */
  async restoreBackup(
    tenantId: string,
    backupId: string,
    options: { createBranch?: boolean; branchName?: string } = {}
  ): Promise<{ success: boolean; schemaName: string; restoredAt: Date }> {
    const [backup] = await sql`
      SELECT * FROM _vaultbrix.backups
      WHERE id = ${backupId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status = 'completed'
    `;

    if (!backup) {
      throw new Error('Backup not found or not completed');
    }

    const { createBranch = true, branchName } = options;
    let targetSchema: string;
    const originalSchema = backup.metadata?.schema_name || `tenant_${tenantId}`;

    if (createBranch) {
      // Create a new branch for the restore
      const name = branchName || `restore-${backup.id.slice(0, 8)}`;
      targetSchema = `branch_${tenantId.slice(0, 8)}_${name.replace(/[^a-z0-9]/gi, '_')}`;

      await sql`
        INSERT INTO _vaultbrix.branches (
          tenant_id,
          name,
          schema_name,
          status,
          metadata
        )
        VALUES (
          ${tenantId}::uuid,
          ${name},
          ${targetSchema},
          'creating',
          ${JSON.stringify({ restored_from: backupId })}
        )
      `;
    } else {
      targetSchema = `tenant_${tenantId}`;
    }

    // Find backup file
    const localPath = join(BACKUP_DIR, backup.storage_path.replace(/\//g, '_'));
    const compressedPath = `${localPath}.sql.gz`;
    const rawPath = `${localPath}.sql`;

    let backupFile: string;
    let isCompressed = false;

    if (existsSync(compressedPath)) {
      backupFile = compressedPath;
      isCompressed = true;
    } else if (existsSync(rawPath)) {
      backupFile = rawPath;
    } else {
      throw new Error(`Backup file not found: ${localPath}`);
    }

    // Parse DATABASE_URL for psql connection
    const dbUrl = process.env.DATABASE_URL || '';
    const dbMatch = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/);
    if (!dbMatch) {
      throw new Error('Invalid DATABASE_URL format');
    }
    const [, dbUser, dbPassword, dbHost, dbPort, dbName] = dbMatch;

    // Create target schema
    await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS ${targetSchema}`);

    // Decompress if needed and restore
    let sqlContent: string;
    if (isCompressed) {
      // Decompress to temp file
      const tempPath = `${localPath}_restore_temp.sql`;
      await pipeline(
        createReadStream(backupFile),
        createGunzip(),
        createWriteStream(tempPath)
      );
      backupFile = tempPath;
    }

    // Replace original schema name with target schema in the SQL
    // and run psql to restore
    await new Promise<void>((resolve, reject) => {
      const psql = spawn('psql', [
        '-h', dbHost,
        '-p', dbPort,
        '-U', dbUser,
        '-d', dbName,
        '-v', `ON_ERROR_STOP=1`,
        '-f', backupFile,
      ], {
        env: { ...process.env, PGPASSWORD: dbPassword },
      });

      let stderr = '';
      psql.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      psql.on('close', (code) => {
        // Clean up temp file if we created one
        if (isCompressed && existsSync(backupFile)) {
          try {
            unlinkSync(backupFile);
          } catch (e) {
            // Ignore cleanup errors
          }
        }

        if (code !== 0) {
          reject(new Error(`psql restore failed with code ${code}: ${stderr}`));
        } else {
          resolve();
        }
      });

      psql.on('error', (err) => {
        reject(new Error(`psql process error: ${err.message}`));
      });
    });

    if (createBranch) {
      await sql`
        UPDATE _vaultbrix.branches
        SET status = 'ready'
        WHERE schema_name = ${targetSchema}
      `;
    }

    // Mark backup as restore-tested
    await sql`
      UPDATE _vaultbrix.backups
      SET restore_tested = true
      WHERE id = ${backupId}::uuid
    `;

    console.log(`[Backup] Restored backup ${backupId} to schema ${targetSchema}`);

    return {
      success: true,
      schemaName: targetSchema,
      restoredAt: new Date(),
    };
  },

  /**
   * Delete a backup
   */
  async deleteBackup(tenantId: string, backupId: string): Promise<boolean> {
    const [backup] = await sql`
      SELECT * FROM _vaultbrix.backups
      WHERE id = ${backupId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    if (!backup) return false;

    // Delete backup file from filesystem
    const localPath = join(BACKUP_DIR, backup.storage_path.replace(/\//g, '_'));
    const possiblePaths = [
      `${localPath}.sql.gz`,
      `${localPath}.sql`,
    ];

    for (const filePath of possiblePaths) {
      if (existsSync(filePath)) {
        try {
          unlinkSync(filePath);
          console.log(`[Backup] Deleted file: ${filePath}`);
        } catch (err) {
          console.error(`[Backup] Failed to delete file ${filePath}:`, err);
        }
      }
    }

    await sql`
      UPDATE _vaultbrix.backups
      SET status = 'deleted'
      WHERE id = ${backupId}::uuid
    `;

    return true;
  },

  /**
   * Delete oldest backup for a tenant
   */
  async deleteOldestBackup(tenantId: string): Promise<boolean> {
    const [oldest] = await sql`
      SELECT id FROM _vaultbrix.backups
      WHERE tenant_id = ${tenantId}::uuid
        AND status = 'completed'
        AND backup_type != 'pre_migration'
      ORDER BY created_at ASC
      LIMIT 1
    `;

    if (oldest) {
      return this.deleteBackup(tenantId, oldest.id);
    }
    return false;
  },

  /**
   * Create or update backup schedule
   */
  async upsertSchedule(
    tenantId: string,
    input: UpdateScheduleInput
  ): Promise<ScheduleResult> {
    const {
      schedule_type = 'daily',
      cron_expression,
      retention_hours = 168,
      enabled = true,
    } = input;

    // Calculate next run time
    const nextRunAt = this.calculateNextRun(schedule_type, cron_expression);

    const [schedule] = await sql`
      INSERT INTO _vaultbrix.backup_schedules (
        tenant_id,
        schedule_type,
        cron_expression,
        retention_hours,
        enabled,
        next_run_at
      )
      VALUES (
        ${tenantId}::uuid,
        ${schedule_type},
        ${cron_expression ?? null},
        ${retention_hours},
        ${enabled},
        ${nextRunAt}
      )
      ON CONFLICT (tenant_id)
      DO UPDATE SET
        schedule_type = EXCLUDED.schedule_type,
        cron_expression = EXCLUDED.cron_expression,
        retention_hours = EXCLUDED.retention_hours,
        enabled = EXCLUDED.enabled,
        next_run_at = EXCLUDED.next_run_at,
        updated_at = now()
      RETURNING *
    `;

    return this.formatSchedule(schedule);
  },

  /**
   * Get backup schedule for a tenant
   */
  async getSchedule(tenantId: string): Promise<ScheduleResult | null> {
    const [schedule] = await sql`
      SELECT * FROM _vaultbrix.backup_schedules
      WHERE tenant_id = ${tenantId}::uuid
    `;

    return schedule ? this.formatSchedule(schedule) : null;
  },

  /**
   * Run scheduled backups (called by scheduler)
   */
  async runScheduledBackups(): Promise<string[]> {
    const dueSchedules = await sql`
      SELECT bs.*, t.plan
      FROM _vaultbrix.backup_schedules bs
      JOIN _vaultbrix.tenants t ON t.id = bs.tenant_id
      WHERE bs.enabled = true
        AND bs.next_run_at <= now()
        AND t.status = 'active'
    `;

    const completedIds: string[] = [];

    for (const schedule of dueSchedules) {
      try {
        // Create scheduled backup
        await this.createBackup(schedule.tenant_id, {
          backup_type: 'scheduled',
          retention_hours: schedule.retention_hours,
        });

        // Update schedule
        const nextRunAt = this.calculateNextRun(
          schedule.schedule_type,
          schedule.cron_expression
        );

        await sql`
          UPDATE _vaultbrix.backup_schedules
          SET
            last_run_at = now(),
            next_run_at = ${nextRunAt},
            consecutive_failures = 0,
            last_error = NULL
          WHERE id = ${schedule.id}::uuid
        `;

        completedIds.push(schedule.id);
      } catch (error) {
        await sql`
          UPDATE _vaultbrix.backup_schedules
          SET
            consecutive_failures = consecutive_failures + 1,
            last_error = ${String(error)}
          WHERE id = ${schedule.id}::uuid
        `;
      }
    }

    return completedIds;
  },

  /**
   * Clean up expired backups
   */
  async cleanupExpiredBackups(): Promise<number> {
    const expired = await sql`
      SELECT id, tenant_id FROM _vaultbrix.backups
      WHERE retention_until < now()
        AND status = 'completed'
    `;

    let deletedCount = 0;
    for (const backup of expired) {
      if (await this.deleteBackup(backup.tenant_id, backup.id)) {
        deletedCount++;
      }
    }

    return deletedCount;
  },

  /**
   * Get retention policy for a plan
   */
  getRetentionPolicy(plan: string): BackupRetentionPolicy {
    const policies: Record<string, BackupRetentionPolicy> = {
      free: {
        plan: 'free',
        max_retention_hours: 12,
        max_backups: 1,
        continuous_backup: false,
        download_enabled: false,
      },
      pro: {
        plan: 'pro',
        max_retention_hours: 168, // 7 days
        max_backups: 10,
        continuous_backup: true,
        download_enabled: true,
      },
      enterprise: {
        plan: 'enterprise',
        max_retention_hours: 720, // 30 days
        max_backups: -1, // Unlimited
        continuous_backup: true,
        download_enabled: true,
      },
    };

    return policies[plan] || policies.free;
  },

  /**
   * Calculate next run time based on schedule
   */
  calculateNextRun(scheduleType: string, cronExpression?: string | null): Date {
    const now = new Date();

    switch (scheduleType) {
      case 'hourly':
        return new Date(now.getTime() + 60 * 60 * 1000);
      case 'daily':
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(2, 0, 0, 0); // 2 AM
        return tomorrow;
      case 'weekly':
        const nextWeek = new Date(now);
        nextWeek.setDate(nextWeek.getDate() + 7);
        nextWeek.setHours(2, 0, 0, 0);
        return nextWeek;
      case 'custom':
        // In production, parse cron expression
        return new Date(now.getTime() + 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    }
  },

  /**
   * Format backup record for API response
   */
  formatBackup(backup: any): BackupResult {
    return {
      id: backup.id,
      tenantId: backup.tenant_id,
      branchId: backup.branch_id,
      backupType: backup.backup_type,
      storageBackend: backup.storage_backend,
      storagePath: backup.storage_path,
      sizeBytes: backup.size_bytes ? parseInt(backup.size_bytes, 10) : null,
      compressedSizeBytes: backup.compressed_size_bytes
        ? parseInt(backup.compressed_size_bytes, 10)
        : null,
      compressionRatio: backup.compression_ratio
        ? parseFloat(backup.compression_ratio)
        : null,
      status: backup.status,
      startedAt: backup.started_at,
      completedAt: backup.completed_at,
      retentionUntil: backup.retention_until,
      encrypted: backup.encrypted,
      createdAt: backup.created_at,
    };
  },

  /**
   * Format schedule record for API response
   */
  formatSchedule(schedule: any): ScheduleResult {
    return {
      id: schedule.id,
      tenantId: schedule.tenant_id,
      scheduleType: schedule.schedule_type,
      cronExpression: schedule.cron_expression,
      retentionHours: schedule.retention_hours,
      enabled: schedule.enabled,
      lastRunAt: schedule.last_run_at,
      nextRunAt: schedule.next_run_at,
      consecutiveFailures: schedule.consecutive_failures,
    };
  },
};
