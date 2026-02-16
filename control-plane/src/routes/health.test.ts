/**
 * Health Routes Tests
 * ===================
 * Integration tests for health check endpoints.
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { Hono } from 'hono';
import { healthRouter } from './health';
import { healthService } from '../services/health';

describe('Health Routes', () => {
  let app: Hono;

  beforeEach(() => {
    app = new Hono();
    app.route('/', healthRouter);
    healthService.clearCache();
  });

  describe('GET /health', () => {
    test('returns 200 status', async () => {
      const res = await app.request('/health');

      expect(res.status).toBe(200);
    });

    test('returns JSON content type', async () => {
      const res = await app.request('/health');

      expect(res.headers.get('content-type')).toContain('application/json');
    });

    test('returns liveness response body', async () => {
      const res = await app.request('/health');
      const body = await res.json();

      expect(body.status).toBe('ok');
      expect(body.service).toBe('vaultbrix-control-plane');
      expect(body.version).toBeDefined();
      expect(body.timestamp).toBeDefined();
      expect(body.uptime_seconds).toBeGreaterThanOrEqual(0);
    });

    test('response time is fast', async () => {
      const start = Date.now();
      await app.request('/health');
      const duration = Date.now() - start;

      // Should be under 50ms
      expect(duration).toBeLessThan(50);
    });
  });

  describe('GET /ready', () => {
    test('returns 200 or 503 status', async () => {
      const res = await app.request('/ready');

      expect([200, 503]).toContain(res.status);
    });

    test('returns JSON content type', async () => {
      const res = await app.request('/ready');

      expect(res.headers.get('content-type')).toContain('application/json');
    });

    test('returns readiness response body', async () => {
      const res = await app.request('/ready');
      const body = await res.json();

      expect(body).toHaveProperty('ready');
      expect(body).toHaveProperty('status');
      expect(body).toHaveProperty('timestamp');
      expect(body).toHaveProperty('checks');
    });

    test('status matches HTTP code', async () => {
      const res = await app.request('/ready');
      const body = await res.json();

      if (res.status === 200) {
        expect(body.ready).toBe(true);
        expect(body.status).toBe('ready');
      } else {
        expect(body.ready).toBe(false);
        expect(body.status).toBe('not_ready');
      }
    });

    test('includes postgres check', async () => {
      const res = await app.request('/ready');
      const body = await res.json();

      expect(body.checks).toHaveProperty('postgres');
      expect(body.checks.postgres).toHaveProperty('status');
    });
  });

  describe('GET /metrics', () => {
    test('returns 200 status', async () => {
      const res = await app.request('/metrics');

      expect(res.status).toBe(200);
    });

    test('returns text/plain content type', async () => {
      const res = await app.request('/metrics');
      const contentType = res.headers.get('content-type');

      expect(contentType).toContain('text/plain');
    });

    test('returns Prometheus format', async () => {
      const res = await app.request('/metrics');
      const body = await res.text();

      expect(body).toContain('# HELP');
      expect(body).toContain('# TYPE');
      expect(body).toContain('vaultbrix_');
    });

    test('includes uptime metric', async () => {
      const res = await app.request('/metrics');
      const body = await res.text();

      expect(body).toContain('vaultbrix_uptime_seconds');
    });

    test('includes health metrics', async () => {
      const res = await app.request('/metrics');
      const body = await res.text();

      expect(body).toContain('vaultbrix_health_ready');
      expect(body).toContain('vaultbrix_health_postgres_up');
    });
  });

  describe('Error handling', () => {
    test('unknown routes return 404', async () => {
      const res = await app.request('/unknown');

      expect(res.status).toBe(404);
    });
  });
});
