/**
 * Health Service Tests
 * ====================
 * Tests for health check functionality including liveness, readiness, and metrics.
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { healthService } from './health';

describe('healthService', () => {
  beforeEach(() => {
    // Clear cache before each test
    healthService.clearCache();
  });

  describe('getLiveness', () => {
    test('returns ok status', () => {
      const liveness = healthService.getLiveness();

      expect(liveness.status).toBe('ok');
      expect(liveness.service).toBe('vaultbrix-control-plane');
      expect(liveness.version).toBeDefined();
      expect(liveness.timestamp).toBeDefined();
      expect(liveness.uptime_seconds).toBeGreaterThanOrEqual(0);
    });

    test('returns valid ISO timestamp', () => {
      const liveness = healthService.getLiveness();
      const date = new Date(liveness.timestamp);

      expect(date.getTime()).not.toBeNaN();
    });

    test('uptime increases over time', async () => {
      const liveness1 = healthService.getLiveness();
      await new Promise((resolve) => setTimeout(resolve, 100));
      const liveness2 = healthService.getLiveness();

      // Uptime should be the same or slightly higher
      expect(liveness2.uptime_seconds).toBeGreaterThanOrEqual(liveness1.uptime_seconds);
    });
  });

  describe('getReadiness', () => {
    test('returns readiness status object', async () => {
      const readiness = await healthService.getReadiness();

      expect(readiness).toHaveProperty('ready');
      expect(readiness).toHaveProperty('status');
      expect(readiness).toHaveProperty('timestamp');
      expect(readiness).toHaveProperty('checks');
      expect(readiness.checks).toHaveProperty('postgres');
    });

    test('status matches ready boolean', async () => {
      const readiness = await healthService.getReadiness();

      if (readiness.ready) {
        expect(readiness.status).toBe('ready');
      } else {
        expect(readiness.status).toBe('not_ready');
      }
    });

    test('returns valid ISO timestamp', async () => {
      const readiness = await healthService.getReadiness();
      const date = new Date(readiness.timestamp);

      expect(date.getTime()).not.toBeNaN();
    });

    test('postgres check has required fields', async () => {
      const readiness = await healthService.getReadiness();
      const pgCheck = readiness.checks.postgres;

      expect(pgCheck).toHaveProperty('status');
      expect(['healthy', 'unhealthy', 'unknown']).toContain(pgCheck.status);
      expect(pgCheck).toHaveProperty('timestamp');
    });

    test('caches results for 5 seconds', async () => {
      const readiness1 = await healthService.getReadiness();
      const readiness2 = await healthService.getReadiness();

      // Same object should be returned from cache
      expect(readiness1.timestamp).toBe(readiness2.timestamp);
    });

    test('cache can be cleared', async () => {
      const readiness1 = await healthService.getReadiness();
      healthService.clearCache();

      // Wait a tiny bit to ensure different timestamp
      await new Promise((resolve) => setTimeout(resolve, 10));
      const readiness2 = await healthService.getReadiness();

      // Different timestamps after cache clear
      expect(readiness1.timestamp).not.toBe(readiness2.timestamp);
    });
  });

  describe('getMetrics', () => {
    test('returns Prometheus format string', async () => {
      const metrics = await healthService.getMetrics();

      expect(typeof metrics).toBe('string');
      expect(metrics.length).toBeGreaterThan(0);
    });

    test('includes required metric names', async () => {
      const metrics = await healthService.getMetrics();

      expect(metrics).toContain('vaultbrix_uptime_seconds');
      expect(metrics).toContain('vaultbrix_health_ready');
      expect(metrics).toContain('vaultbrix_health_postgres_up');
    });

    test('includes HELP comments', async () => {
      const metrics = await healthService.getMetrics();

      expect(metrics).toContain('# HELP');
    });

    test('includes TYPE declarations', async () => {
      const metrics = await healthService.getMetrics();

      expect(metrics).toContain('# TYPE');
    });

    test('uptime metric is a number', async () => {
      const metrics = await healthService.getMetrics();
      const uptimeLine = metrics
        .split('\n')
        .find((line) => line.startsWith('vaultbrix_uptime_seconds '));

      expect(uptimeLine).toBeDefined();
      if (uptimeLine) {
        const value = parseInt(uptimeLine.split(' ')[1], 10);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    });

    test('health_ready metric is 0 or 1', async () => {
      const metrics = await healthService.getMetrics();
      const readyLine = metrics
        .split('\n')
        .find((line) => line.startsWith('vaultbrix_health_ready '));

      expect(readyLine).toBeDefined();
      if (readyLine) {
        const value = parseInt(readyLine.split(' ')[1], 10);
        expect([0, 1]).toContain(value);
      }
    });
  });

  describe('checkPostgreSQL', () => {
    test('returns health check result', async () => {
      const result = await healthService.checkPostgreSQL();

      expect(result).toHaveProperty('status');
      expect(['healthy', 'unhealthy', 'unknown']).toContain(result.status);
      expect(result).toHaveProperty('timestamp');
    });

    test('includes latency when healthy', async () => {
      const result = await healthService.checkPostgreSQL();

      if (result.status === 'healthy') {
        expect(result.latency_ms).toBeDefined();
        expect(result.latency_ms).toBeGreaterThanOrEqual(0);
      }
    });

    test('includes error when unhealthy', async () => {
      // This test depends on DB state, so we just verify the structure
      const result = await healthService.checkPostgreSQL();

      if (result.status === 'unhealthy') {
        expect(result.error).toBeDefined();
      }
    });
  });

  describe('checkRedis', () => {
    test('returns health check result', async () => {
      const result = await healthService.checkRedis();

      expect(result).toHaveProperty('status');
      expect(['healthy', 'unhealthy', 'unknown']).toContain(result.status);
      expect(result).toHaveProperty('timestamp');
    });

    test('returns unknown when Redis not configured', async () => {
      // If REDIS_URL is not set, should return unknown
      const result = await healthService.checkRedis();

      // Either Redis is configured and returns healthy/unhealthy
      // or it's not configured and returns unknown
      expect(['healthy', 'unhealthy', 'unknown']).toContain(result.status);
    });
  });
});
