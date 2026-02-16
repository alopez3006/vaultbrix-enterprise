/**
 * Health Check Service
 * ====================
 * Provides health check logic for liveness, readiness, and metrics endpoints.
 * Includes caching to prevent probe storms (5-second TTL).
 *
 * Monitors:
 * - PostgreSQL (required)
 * - Redis (optional)
 * - Supavisor/Pooler (required for external DB connections)
 * - Kong API Gateway (required for API access)
 * - Supabase Auth (required for authentication)
 */

import { sql } from '../db/queries';
import { getRateLimitStore, isUsingRedis } from '../lib/redis';
import { logger } from '../lib/logger';
import type {
  HealthCheckResult,
  LivenessResponse,
  ReadinessResponse,
  CachedHealthCheck,
  ServiceHealth,
  VpsHealthMetrics,
} from '../types/health';
import { getVpsHealthMetrics, getVpsHealthSummary } from './system-metrics';

// Service metadata
const SERVICE_NAME = 'vaultbrix-control-plane';
const SERVICE_VERSION = '0.4.0';

// Track process start time for uptime calculation
const startTime = Date.now();

// Cache configuration
const CACHE_TTL_MS = 5000; // 5 seconds

// Cached readiness check result
let cachedReadiness: CachedHealthCheck | null = null;

/**
 * Get process uptime in seconds
 */
function getUptimeSeconds(): number {
  return Math.floor((Date.now() - startTime) / 1000);
}

// Health check timeout (shorter in test mode to prevent CI hangs)
const HEALTH_CHECK_TIMEOUT_MS = process.env.NODE_ENV === 'test' ? 1000 : 5000;

/**
 * Check PostgreSQL connection health
 * Executes a simple SELECT 1 query with timing and timeout
 */
async function checkPostgreSQL(): Promise<HealthCheckResult> {
  const start = Date.now();

  try {
    // Race between the query and a timeout
    const queryPromise = sql`SELECT 1`;
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Health check timeout')), HEALTH_CHECK_TIMEOUT_MS);
    });

    await Promise.race([queryPromise, timeoutPromise]);
    const latency = Date.now() - start;

    return {
      status: 'healthy',
      latency_ms: latency,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const latency = Date.now() - start;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    logger.error({ error }, 'PostgreSQL health check failed');

    return {
      status: 'unhealthy',
      latency_ms: latency,
      error: errorMessage,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Supabase service endpoints (internal Docker network)
 */
const SUPABASE_SERVICES: Record<string, {
  name: string;
  url: string;
  required: boolean;
  description: string;
  acceptCodes?: number[];
  headers?: Record<string, string>;
}> = {
  supavisor: {
    name: 'Supavisor (Pooler)',
    url: process.env.SUPAVISOR_HEALTH_URL || 'http://supabase-pooler:4000/api/health',
    required: true,
    description: 'Connection pooler for external database access',
  },
  kong: {
    name: 'Kong API Gateway',
    // Kong returns 401 without auth on public port, which is acceptable (means it's running)
    url: process.env.KONG_HEALTH_URL || 'http://supabase-kong:8000/',
    required: true,
    description: 'API gateway for REST/GraphQL',
    // Accept 401 as healthy - Kong is running but requires auth
    acceptCodes: [200, 401],
  },
  auth: {
    name: 'GoTrue Auth',
    url: process.env.AUTH_HEALTH_URL || 'http://supabase-auth:9999/health',
    required: true,
    description: 'Authentication service',
  },
  rest: {
    name: 'PostgREST',
    url: process.env.REST_HEALTH_URL || 'http://supabase-rest:3000/',
    required: false,
    description: 'REST API for database',
  },
  storage: {
    name: 'Storage',
    url: process.env.STORAGE_HEALTH_URL || 'http://supabase-storage:5000/status',
    required: false,
    description: 'File storage service',
  },
  realtime: {
    name: 'Realtime',
    // Realtime requires tenant-specific health endpoint with authorization
    url: process.env.REALTIME_HEALTH_URL || 'http://realtime-dev.supabase-realtime:4000/api/tenants/realtime-dev/health',
    required: false,
    description: 'WebSocket realtime subscriptions',
    // Realtime requires anon key for health check
    headers: {
      'Authorization': `Bearer ${process.env.ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'}`,
    },
  },
};

/**
 * Check a Supabase service health via HTTP
 */
async function checkSupabaseService(
  serviceKey: string
): Promise<HealthCheckResult> {
  const service = SUPABASE_SERVICES[serviceKey];
  const start = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS);

    const response = await fetch(service.url, {
      method: 'GET',
      signal: controller.signal,
      headers: service.headers,
    });

    clearTimeout(timeout);
    const latency = Date.now() - start;

    // Check if status is in acceptCodes (if specified) or is 2xx/3xx
    const acceptCodes = service.acceptCodes || [];
    const isAcceptedCode = acceptCodes.includes(response.status);
    const isSuccessCode = response.ok || response.status < 400;

    if (isAcceptedCode || isSuccessCode) {
      return {
        status: 'healthy',
        latency_ms: latency,
        timestamp: new Date().toISOString(),
        details: { httpStatus: response.status },
      };
    }

    return {
      status: 'unhealthy',
      latency_ms: latency,
      error: `HTTP ${response.status}`,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const latency = Date.now() - start;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Don't log as error if it's just a connection refused (service not running)
    if (errorMessage.includes('ECONNREFUSED') || errorMessage.includes('fetch failed')) {
      logger.warn({ service: serviceKey }, `${service.name} not reachable`);
    } else {
      logger.error({ error, service: serviceKey }, `${service.name} health check failed`);
    }

    return {
      status: 'unhealthy',
      latency_ms: latency,
      error: errorMessage,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check all Supabase services health
 */
async function checkAllSupabaseServices(): Promise<Record<string, HealthCheckResult>> {
  const results: Record<string, HealthCheckResult> = {};

  const checks = await Promise.all(
    Object.keys(SUPABASE_SERVICES).map(async (key) => {
      const result = await checkSupabaseService(key);
      return { key, result };
    })
  );

  for (const { key, result } of checks) {
    results[key] = result;
  }

  return results;
}

/**
 * Check Redis connection health
 * Returns 'unknown' if Redis is not configured
 */
async function checkRedis(): Promise<HealthCheckResult> {
  // Check if Redis is being used
  if (!isUsingRedis()) {
    return {
      status: 'unknown',
      timestamp: new Date().toISOString(),
      details: { reason: 'Redis not configured' },
    };
  }

  const start = Date.now();

  try {
    const store = getRateLimitStore();

    if (!store.isConnected()) {
      return {
        status: 'unhealthy',
        error: 'Redis not connected',
        timestamp: new Date().toISOString(),
      };
    }

    // Test with a simple set/get operation
    const testKey = 'health:ping';
    const testValue = Date.now().toString();
    await store.set(testKey, testValue, 10);
    const retrieved = await store.get(testKey);

    const latency = Date.now() - start;

    if (retrieved === testValue) {
      return {
        status: 'healthy',
        latency_ms: latency,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      status: 'unhealthy',
      latency_ms: latency,
      error: 'Redis read/write mismatch',
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const latency = Date.now() - start;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    logger.error({ error }, 'Redis health check failed');

    return {
      status: 'unhealthy',
      latency_ms: latency,
      error: errorMessage,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Get liveness status
 * Always returns success if the process is running
 */
export function getLiveness(): LivenessResponse {
  return {
    status: 'ok',
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    timestamp: new Date().toISOString(),
    uptime_seconds: getUptimeSeconds(),
  };
}

/**
 * Get readiness status with dependency checks
 * Uses caching to prevent probe storms
 */
export async function getReadiness(): Promise<ReadinessResponse> {
  // Check cache first
  if (cachedReadiness && Date.now() < cachedReadiness.expiresAt) {
    return cachedReadiness.result;
  }

  // Perform health checks in parallel
  const [postgresResult, redisResult, supabaseResults] = await Promise.all([
    checkPostgreSQL(),
    checkRedis(),
    checkAllSupabaseServices(),
  ]);

  // Determine overall readiness
  // PostgreSQL is required, Redis is optional
  const isPostgresHealthy = postgresResult.status === 'healthy';
  const isRedisHealthyOrUnknown = redisResult.status !== 'unhealthy';

  // Check required Supabase services
  const requiredServicesHealthy = Object.entries(SUPABASE_SERVICES)
    .filter(([_, config]) => config.required)
    .every(([key]) => supabaseResults[key]?.status === 'healthy');

  const ready = isPostgresHealthy && isRedisHealthyOrUnknown && requiredServicesHealthy;

  // Build checks object with all services
  const checks: Record<string, HealthCheckResult> = {
    postgres: postgresResult,
    ...(isUsingRedis() && { redis: redisResult }),
    ...supabaseResults,
  };

  const result: ReadinessResponse = {
    ready,
    status: ready ? 'ready' : 'not_ready',
    timestamp: new Date().toISOString(),
    checks,
  };

  // Cache the result
  cachedReadiness = {
    result,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };

  return result;
}

/**
 * Get Prometheus-compatible metrics
 */
export async function getMetrics(): Promise<string> {
  const readiness = await getReadiness();
  const uptime = getUptimeSeconds();

  const lines: string[] = [];

  // Helper to add metric
  const addMetric = (
    name: string,
    help: string,
    type: string,
    value: number,
    labels?: Record<string, string>
  ) => {
    lines.push(`# HELP ${name} ${help}`);
    lines.push(`# TYPE ${name} ${type}`);

    if (labels && Object.keys(labels).length > 0) {
      const labelStr = Object.entries(labels)
        .map(([k, v]) => `${k}="${v}"`)
        .join(',');
      lines.push(`${name}{${labelStr}} ${value}`);
    } else {
      lines.push(`${name} ${value}`);
    }
  };

  // Service uptime
  addMetric(
    'vaultbrix_uptime_seconds',
    'Service uptime in seconds',
    'counter',
    uptime
  );

  // Overall health
  addMetric(
    'vaultbrix_health_ready',
    'Service readiness status (1=ready, 0=not ready)',
    'gauge',
    readiness.ready ? 1 : 0
  );

  // PostgreSQL health
  addMetric(
    'vaultbrix_health_postgres_up',
    'PostgreSQL connection health (1=healthy, 0=unhealthy)',
    'gauge',
    readiness.checks.postgres.status === 'healthy' ? 1 : 0
  );

  if (readiness.checks.postgres.latency_ms !== undefined) {
    addMetric(
      'vaultbrix_health_postgres_latency_ms',
      'PostgreSQL query latency in milliseconds',
      'gauge',
      readiness.checks.postgres.latency_ms
    );
  }

  // Redis health (if configured)
  if (readiness.checks.redis) {
    addMetric(
      'vaultbrix_health_redis_up',
      'Redis connection health (1=healthy, 0=unhealthy, -1=unknown)',
      'gauge',
      readiness.checks.redis.status === 'healthy'
        ? 1
        : readiness.checks.redis.status === 'unhealthy'
          ? 0
          : -1
    );

    if (readiness.checks.redis.latency_ms !== undefined) {
      addMetric(
        'vaultbrix_health_redis_latency_ms',
        'Redis operation latency in milliseconds',
        'gauge',
        readiness.checks.redis.latency_ms
      );
    }
  }

  return lines.join('\n') + '\n';
}

/**
 * Clear the readiness cache
 * Useful for testing or forcing a fresh check
 */
export function clearCache(): void {
  cachedReadiness = null;
}

/**
 * Get health status of all services for admin dashboard
 * Returns a unified array with all services and their status
 */
export async function getAllServicesHealth(): Promise<ServiceHealth[]> {
  const services: ServiceHealth[] = [];
  const timestamp = new Date().toISOString();

  // Check all services in parallel
  const [postgresResult, redisResult, supabaseResults] = await Promise.all([
    checkPostgreSQL(),
    checkRedis(),
    checkAllSupabaseServices(),
  ]);

  // Add Control Plane (self - always healthy if we're responding)
  services.push({
    name: 'Control Plane',
    key: 'control-plane',
    status: 'healthy',
    latency_ms: 0,
    last_checked: timestamp,
    required: true,
    description: 'Vaultbrix API server',
  });

  // Add PostgreSQL
  services.push({
    name: 'PostgreSQL',
    key: 'postgres',
    status: postgresResult.status,
    latency_ms: postgresResult.latency_ms ?? null,
    last_checked: postgresResult.timestamp || timestamp,
    error: postgresResult.error,
    required: true,
    description: 'Primary database',
  });

  // Add Redis (only if configured)
  if (isUsingRedis()) {
    services.push({
      name: 'Redis',
      key: 'redis',
      status: redisResult.status,
      latency_ms: redisResult.latency_ms ?? null,
      last_checked: redisResult.timestamp || timestamp,
      error: redisResult.error,
      required: false,
      description: 'Rate limiting cache',
    });
  }

  // Add all Supabase services
  for (const [key, config] of Object.entries(SUPABASE_SERVICES)) {
    const result = supabaseResults[key];
    services.push({
      name: config.name,
      key,
      status: result?.status || 'unknown',
      latency_ms: result?.latency_ms ?? null,
      last_checked: result?.timestamp || timestamp,
      url: config.url,
      error: result?.error,
      required: config.required,
      description: config.description,
    });
  }

  // Check Frontend health (optional)
  // Frontend runs on VPS via Docker
  const frontendUrl = process.env.FRONTEND_HEALTH_URL || 'http://vaultbrix-frontend:3001/api/health';
  try {
    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(frontendUrl, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeout);
    const latency = Date.now() - start;

    services.push({
      name: 'Frontend',
      key: 'frontend',
      status: response.ok ? 'healthy' : 'unhealthy',
      latency_ms: latency,
      last_checked: timestamp,
      url: frontendUrl,
      error: response.ok ? undefined : `HTTP ${response.status}`,
      required: false,
      description: 'Next.js dashboard',
    });
  } catch (error) {
    services.push({
      name: 'Frontend',
      key: 'frontend',
      status: 'unhealthy',
      latency_ms: null,
      last_checked: timestamp,
      url: frontendUrl,
      error: error instanceof Error ? error.message : 'Connection failed',
      required: false,
      description: 'Next.js dashboard',
    });
  }

  return services;
}

// Export for testing
export const healthService = {
  getLiveness,
  getReadiness,
  getMetrics,
  clearCache,
  checkPostgreSQL,
  checkRedis,
  getAllServicesHealth,
  getVpsHealthMetrics,
  getVpsHealthSummary,
};

// Re-export VPS metrics for direct use
export { getVpsHealthMetrics, getVpsHealthSummary } from './system-metrics';
export type { VpsHealthMetrics } from '../types/health';
