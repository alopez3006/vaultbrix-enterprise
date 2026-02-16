/**
 * Health check types for Vaultbrix Control Plane
 * Used for Kubernetes-compatible liveness and readiness probes
 */

/**
 * Status of an individual health check
 */
export type HealthStatus = 'healthy' | 'unhealthy' | 'unknown';

/**
 * Result of a single dependency health check
 */
export interface HealthCheckResult {
  status: HealthStatus;
  latency_ms?: number;
  error?: string;
  timestamp?: string;
  details?: Record<string, unknown>;
}

/**
 * Liveness probe response - indicates if the process is alive
 * Used by Kubernetes to determine if the pod should be restarted
 */
export interface LivenessResponse {
  status: 'ok';
  service: string;
  version: string;
  timestamp: string;
  uptime_seconds: number;
}

/**
 * Readiness probe response - indicates if the service can accept traffic
 * Used by Kubernetes to determine if the pod should receive traffic
 *
 * Checks include:
 * - postgres: PostgreSQL database (required)
 * - redis: Redis cache (optional)
 * - supavisor: Connection pooler (required for external DB)
 * - kong: API gateway (required)
 * - auth: GoTrue authentication (required)
 * - rest: PostgREST API (optional)
 * - storage: File storage (optional)
 * - realtime: WebSocket subscriptions (optional)
 */
export interface ReadinessResponse {
  ready: boolean;
  status: 'ready' | 'not_ready';
  timestamp: string;
  checks: Record<string, HealthCheckResult>;
}

/**
 * Prometheus metrics line format
 */
export interface PrometheusMetric {
  name: string;
  help: string;
  type: 'gauge' | 'counter' | 'histogram';
  value: number;
  labels?: Record<string, string>;
}

/**
 * Cached health check result with expiry
 */
export interface CachedHealthCheck {
  result: ReadinessResponse;
  expiresAt: number;
}

/**
 * Service health status for admin dashboard
 * Provides a unified view of all services with metadata
 */
export interface ServiceHealth {
  name: string;
  key: string;
  status: HealthStatus | 'degraded';
  latency_ms: number | null;
  last_checked: string;
  url?: string;
  error?: string;
  required: boolean;
  description: string;
}

/**
 * VPS system health summary (lightweight)
 */
export interface VpsHealthSummary {
  status: 'healthy' | 'warning' | 'critical';
  cpu_percent: number;
  memory_percent: number;
  disk_percent: number;
  load_average: number;
  uptime: string;
  alerts: string[];
}

/**
 * VPS CPU information
 */
export interface VpsCpuInfo {
  cores: number;
  model: string;
  usage_percent: number;
  load_average: {
    one_minute: number;
    five_minutes: number;
    fifteen_minutes: number;
  };
}

/**
 * VPS memory information
 */
export interface VpsMemoryInfo {
  total_bytes: number;
  used_bytes: number;
  free_bytes: number;
  available_bytes: number;
  usage_percent: number;
  swap_total_bytes: number;
  swap_used_bytes: number;
  swap_usage_percent: number;
}

/**
 * VPS disk information
 */
export interface VpsDiskInfo {
  mount_point: string;
  filesystem: string;
  total_bytes: number;
  used_bytes: number;
  available_bytes: number;
  usage_percent: number;
}

/**
 * VPS network interface information
 */
export interface VpsNetworkInterface {
  name: string;
  rx_bytes: number;
  tx_bytes: number;
  rx_packets: number;
  tx_packets: number;
  rx_errors: number;
  tx_errors: number;
}

/**
 * VPS uptime information
 */
export interface VpsUptimeInfo {
  uptime_seconds: number;
  uptime_formatted: string;
  boot_time: string;
}

/**
 * Full VPS health metrics
 */
export interface VpsHealthMetrics {
  timestamp: string;
  hostname: string;
  cpu: VpsCpuInfo;
  memory: VpsMemoryInfo;
  disks: VpsDiskInfo[];
  network: VpsNetworkInterface[];
  uptime: VpsUptimeInfo;
  status: 'healthy' | 'warning' | 'critical';
  alerts: string[];
}

/**
 * Admin services health response
 */
export interface ServicesHealthResponse {
  success: boolean;
  services: ServiceHealth[];
  summary: {
    total: number;
    healthy: number;
    unhealthy: number;
    degraded: number;
  };
  vps?: VpsHealthMetrics;
  timestamp: string;
}
