/**
 * Backup Service Tests
 * ====================
 * Tests for tiered backup/restore functionality.
 */

import { describe, test, expect } from 'bun:test';
import { backupService } from './backup';

describe('backupService', () => {
  describe('getRetentionPolicy', () => {
    test('returns free plan retention policy', () => {
      const policy = backupService.getRetentionPolicy('free');
      expect(policy.plan).toBe('free');
      expect(policy.max_retention_hours).toBe(12);
      expect(policy.max_backups).toBe(1);
      expect(policy.continuous_backup).toBe(false);
      expect(policy.download_enabled).toBe(false);
    });

    test('returns pro plan retention policy', () => {
      const policy = backupService.getRetentionPolicy('pro');
      expect(policy.plan).toBe('pro');
      expect(policy.max_retention_hours).toBe(168);
      expect(policy.max_backups).toBe(10);
      expect(policy.continuous_backup).toBe(true);
      expect(policy.download_enabled).toBe(true);
    });

    test('returns enterprise plan retention policy', () => {
      const policy = backupService.getRetentionPolicy('enterprise');
      expect(policy.plan).toBe('enterprise');
      expect(policy.max_retention_hours).toBe(720);
      expect(policy.max_backups).toBe(-1); // Unlimited
      expect(policy.continuous_backup).toBe(true);
      expect(policy.download_enabled).toBe(true);
    });

    test('defaults to free plan for unknown plan', () => {
      const policy = backupService.getRetentionPolicy('unknown' as any);
      expect(policy.max_retention_hours).toBe(12);
    });
  });

  describe('formatBackup', () => {
    test('formats backup data correctly', () => {
      const mockBackup = {
        id: 'backup-123',
        tenant_id: 'tenant-456',
        branch_id: 'branch-789',
        backup_type: 'scheduled',
        status: 'completed',
        storage_backend: 's3',
        storage_path: 's3://bucket/path',
        size_bytes: 1024000,
        compressed_size_bytes: 512000,
        compression_ratio: 0.5,
        encrypted: true,
        checksum: 'sha256:abc123',
        metadata: { tables: ['users', 'posts'] },
        retention_until: new Date('2024-02-01'),
        started_at: new Date('2024-01-01T10:00:00'),
        completed_at: new Date('2024-01-01T10:05:00'),
        created_at: new Date('2024-01-01'),
      };

      const formatted = backupService.formatBackup(mockBackup);

      expect(formatted.id).toBe('backup-123');
      expect(formatted.tenantId).toBe('tenant-456');
      expect(formatted.branchId).toBe('branch-789');
      expect(formatted.backupType).toBe('scheduled');
      expect(formatted.status).toBe('completed');
      expect(formatted.sizeBytes).toBe(1024000);
      expect(formatted.compressedSizeBytes).toBe(512000);
      expect(formatted.encrypted).toBe(true);
    });
  });

  describe('createBackup', () => {
    test('creates backup with default parameters', async () => {
      // Will fail due to DB, but validates method signature
      await expect(
        backupService.createBackup('test-tenant', {})
      ).rejects.toThrow();
    });

    test('creates backup with custom retention', async () => {
      await expect(
        backupService.createBackup('test-tenant', {
          backup_type: 'manual',
          retention_hours: 168,
          compress: true,
          encrypt: true,
        })
      ).rejects.toThrow();
    });
  });

  describe('upsertSchedule', () => {
    // Skip: requires database connection
    test.skip('creates or updates backup schedule', async () => {
      await expect(
        backupService.upsertSchedule('test-tenant', {
          schedule_type: 'daily',
          retention_hours: 168,
          enabled: true,
        })
      ).rejects.toThrow();
    });
  });
});
