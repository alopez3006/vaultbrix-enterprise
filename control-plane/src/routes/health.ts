/**
 * Health Routes
 * =============
 * Kubernetes-compatible health check endpoints for liveness and readiness probes.
 *
 * Endpoints:
 * - GET /health  - Liveness probe (always returns 200 if process is alive)
 * - GET /ready   - Readiness probe (returns 200 if deps healthy, 503 otherwise)
 * - GET /metrics - Prometheus-compatible metrics
 */

import { Hono } from 'hono';
import { healthService } from '../services/health';

export const healthRouter = new Hono();

/**
 * GET /health - Liveness probe
 *
 * Returns 200 if the process is running.
 * Used by Kubernetes to determine if the pod should be restarted.
 *
 * Response time target: < 5ms
 */
healthRouter.get('/health', (c) => {
  const liveness = healthService.getLiveness();
  return c.json(liveness, 200);
});

/**
 * GET /ready - Readiness probe
 *
 * Returns 200 if all critical dependencies are healthy.
 * Returns 503 if the service cannot accept traffic.
 * Used by Kubernetes to determine if the pod should receive traffic.
 *
 * Checks:
 * - PostgreSQL connection (required)
 * - Redis connection (optional, if configured)
 *
 * Response time target: < 50ms (with 5s cache)
 */
healthRouter.get('/ready', async (c) => {
  const readiness = await healthService.getReadiness();
  const status = readiness.ready ? 200 : 503;
  return c.json(readiness, status);
});

/**
 * GET /metrics - Prometheus metrics
 *
 * Returns metrics in Prometheus text format for scraping.
 * Useful for monitoring with Prometheus/Grafana.
 *
 * Metrics exposed:
 * - vaultbrix_uptime_seconds
 * - vaultbrix_health_ready
 * - vaultbrix_health_postgres_up
 * - vaultbrix_health_postgres_latency_ms
 * - vaultbrix_health_redis_up (if Redis configured)
 * - vaultbrix_health_redis_latency_ms (if Redis configured)
 *
 * Response time target: < 100ms
 */
healthRouter.get('/metrics', async (c) => {
  const metrics = await healthService.getMetrics();
  return c.text(metrics, 200, {
    'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
  });
});
