/**
 * Health Endpoints Integration Tests
 * ===================================
 * Tests for /health, /ready, and /metrics endpoints.
 */

import '../setup';
import { describe, test, expect, beforeEach } from 'bun:test';
import { Hono } from 'hono';
import { healthRouter } from '../../routes/health';
import { TestRequest } from '../helpers/request';

describe('Health Endpoints Integration', () => {
  let app: Hono;
  let request: TestRequest;

  beforeEach(() => {
    app = new Hono();
    app.route('/', healthRouter);
    request = new TestRequest(app);
  });

  describe('GET /health - Liveness Probe', () => {
    test('returns 200 for liveness check', async () => {
      const res = await request.get('/health');

      expect(res.status).toBe(200);
    });

    test('returns correct service info', async () => {
      const res = await request.get('/health');
      const body = await res.json();

      expect(body.status).toBe('ok');
      expect(body.service).toBe('vaultbrix-control-plane');
      expect(body.version).toBeDefined();
    });

    test('includes uptime in response', async () => {
      const res = await request.get('/health');
      const body = await res.json();

      expect(body.uptime_seconds).toBeGreaterThanOrEqual(0);
    });

    test('includes valid timestamp', async () => {
      const res = await request.get('/health');
      const body = await res.json();

      expect(body.timestamp).toBeDefined();
      const date = new Date(body.timestamp);
      expect(date.getTime()).not.toBeNaN();
    });

    test('is fast (< 50ms)', async () => {
      const start = Date.now();
      await request.get('/health');
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(50);
    });

    test('works without authentication', async () => {
      const res = await request.get('/health');

      expect(res.status).toBe(200);
    });
  });

  describe('GET /ready - Readiness Probe', () => {
    test('returns 200 or 503', async () => {
      const res = await request.get('/ready');

      expect([200, 503]).toContain(res.status);
    });

    test('includes readiness status', async () => {
      const res = await request.get('/ready');
      const body = await res.json();

      expect(body).toHaveProperty('ready');
      expect(body).toHaveProperty('status');
      expect(['ready', 'not_ready']).toContain(body.status);
    });

    test('includes postgres check', async () => {
      const res = await request.get('/ready');
      const body = await res.json();

      expect(body.checks).toHaveProperty('postgres');
      expect(body.checks.postgres).toHaveProperty('status');
    });

    test('status matches HTTP code', async () => {
      const res = await request.get('/ready');
      const body = await res.json();

      if (res.status === 200) {
        expect(body.ready).toBe(true);
        expect(body.status).toBe('ready');
      } else {
        expect(body.ready).toBe(false);
        expect(body.status).toBe('not_ready');
      }
    });

    test('works without authentication', async () => {
      const res = await request.get('/ready');

      expect([200, 503]).toContain(res.status);
    });
  });

  describe('GET /metrics - Prometheus Metrics', () => {
    test('returns 200', async () => {
      const res = await request.get('/metrics');

      expect(res.status).toBe(200);
    });

    test('returns text/plain content type', async () => {
      const res = await request.get('/metrics');
      const contentType = res.headers.get('content-type');

      expect(contentType).toContain('text/plain');
    });

    test('includes Prometheus format markers', async () => {
      const res = await request.get('/metrics');
      const body = await res.text();

      expect(body).toContain('# HELP');
      expect(body).toContain('# TYPE');
    });

    test('includes uptime metric', async () => {
      const res = await request.get('/metrics');
      const body = await res.text();

      expect(body).toContain('vaultbrix_uptime_seconds');
    });

    test('includes health metrics', async () => {
      const res = await request.get('/metrics');
      const body = await res.text();

      expect(body).toContain('vaultbrix_health_ready');
      expect(body).toContain('vaultbrix_health_postgres_up');
    });

    test('works without authentication', async () => {
      const res = await request.get('/metrics');

      expect(res.status).toBe(200);
    });
  });
});
