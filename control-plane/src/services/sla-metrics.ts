/**
 * SLA Metrics Service (SOC 2 PI1.3 - Processing Timeliness)
 * ==========================================================
 * Tracks API latency, database query times, and availability metrics.
 * Provides SLA compliance reporting and breach detection.
 *
 * SOC 2 Controls:
 * - PI1.3: Processing Timeliness - Track response times and SLA compliance
 * - A1.1: Availability Commitment - Track uptime and availability
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';

export type MetricType =
  | 'api_latency'
  | 'db_query'
  | 'db_mutation'
  | 'storage_read'
  | 'storage_write'
  | 'edge_function'
  | 'availability'
  | 'webhook_delivery';

export interface SLAMetric {
  id: string;
  tenantId: string;
  bucketStart: Date;
  bucketEnd: Date;
  metricType: MetricType;
  endpoint?: string;
  requestCount: number;
  totalDurationMs: number;
  minDurationMs?: number;
  maxDurationMs?: number;
  avgDurationMs?: number;
  p50DurationMs?: number;
  p95DurationMs?: number;
  p99DurationMs?: number;
  successCount: number;
  errorCount: number;
  timeoutCount: number;
  slaTargetMs?: number;
  slaBreaches: number;
  uptimeSeconds?: number;
  downtimeSeconds?: number;
  createdAt: Date;
}

export interface SLAReport {
  tenantId: string;
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    totalRequests: number;
    successRate: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    slaCompliance: number;
    totalBreaches: number;
  };
  byEndpoint: Array<{
    endpoint: string;
    requestCount: number;
    avgLatencyMs: number;
    successRate: number;
    slaBreaches: number;
  }>;
  availability: {
    uptimePercent: number;
    totalUptimeSeconds: number;
    totalDowntimeSeconds: number;
  };
}

// Default SLA targets by plan (milliseconds)
const DEFAULT_SLA_TARGETS: Record<string, Record<MetricType, number>> = {
  free: {
    api_latency: 1000,      // 1 second
    db_query: 500,          // 500ms
    db_mutation: 1000,      // 1 second
    storage_read: 2000,     // 2 seconds
    storage_write: 5000,    // 5 seconds
    edge_function: 10000,   // 10 seconds
    availability: 0,        // N/A
    webhook_delivery: 30000, // 30 seconds
  },
  starter: {
    api_latency: 500,
    db_query: 200,
    db_mutation: 500,
    storage_read: 1000,
    storage_write: 3000,
    edge_function: 5000,
    availability: 0,
    webhook_delivery: 15000,
  },
  pro: {
    api_latency: 200,
    db_query: 100,
    db_mutation: 200,
    storage_read: 500,
    storage_write: 2000,
    edge_function: 3000,
    availability: 0,
    webhook_delivery: 10000,
  },
  enterprise: {
    api_latency: 100,
    db_query: 50,
    db_mutation: 100,
    storage_read: 200,
    storage_write: 1000,
    edge_function: 2000,
    availability: 0,
    webhook_delivery: 5000,
  },
};

/**
 * Get SLA target for a metric type and plan
 */
function getSLATarget(plan: string, metricType: MetricType): number {
  const planTargets = DEFAULT_SLA_TARGETS[plan] || DEFAULT_SLA_TARGETS.free;
  return planTargets[metricType] || 1000;
}

/**
 * SLA Metrics Service
 */
export const slaMetricsService = {
  /**
   * Record a single metric measurement
   * Uses the database function for efficient upsert
   */
  async recordMetric(params: {
    tenantId: string;
    metricType: MetricType;
    endpoint?: string;
    durationMs: number;
    success: boolean;
    plan?: string;
  }): Promise<void> {
    try {
      const slaTarget = params.plan
        ? getSLATarget(params.plan, params.metricType)
        : null;

      await sql`
        SELECT _vaultbrix.record_sla_metric(
          ${params.tenantId}::uuid,
          ${params.metricType},
          ${params.endpoint || null},
          ${params.durationMs},
          ${params.success},
          ${slaTarget}
        )
      `;
    } catch (error) {
      // Don't fail the request if metrics recording fails
      logger.error({ error, params }, 'Failed to record SLA metric');
    }
  },

  /**
   * Record multiple metrics in batch
   */
  async recordMetricsBatch(
    metrics: Array<{
      tenantId: string;
      metricType: MetricType;
      endpoint?: string;
      durationMs: number;
      success: boolean;
      plan?: string;
    }>
  ): Promise<void> {
    try {
      // Use a transaction for batch insert
      // Note: tx type assertion needed due to postgres.js type definitions
      await sql.begin(async (tx) => {
        const txSql = tx as unknown as typeof sql;
        for (const metric of metrics) {
          const slaTarget = metric.plan
            ? getSLATarget(metric.plan, metric.metricType)
            : null;

          await txSql`
            SELECT _vaultbrix.record_sla_metric(
              ${metric.tenantId}::uuid,
              ${metric.metricType},
              ${metric.endpoint || null},
              ${metric.durationMs},
              ${metric.success},
              ${slaTarget}
            )
          `;
        }
      });
    } catch (error) {
      logger.error({ error, count: metrics.length }, 'Failed to record batch SLA metrics');
    }
  },

  /**
   * Get SLA metrics for a tenant
   */
  async getMetrics(
    tenantId: string,
    filters: {
      metricType?: MetricType | MetricType[];
      endpoint?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
    } = {}
  ): Promise<SLAMetric[]> {
    const {
      metricType,
      endpoint,
      startDate = new Date(Date.now() - 24 * 60 * 60 * 1000),
      endDate = new Date(),
      limit = 1000,
    } = filters;

    const rows = await sql`
      SELECT * FROM _vaultbrix.sla_metrics
      WHERE tenant_id = ${tenantId}::uuid
        AND bucket_start >= ${startDate}
        AND bucket_end <= ${endDate}
        ${metricType
          ? Array.isArray(metricType)
            ? sql`AND metric_type = ANY(${metricType}::text[])`
            : sql`AND metric_type = ${metricType}`
          : sql``}
        ${endpoint ? sql`AND endpoint = ${endpoint}` : sql``}
      ORDER BY bucket_start DESC
      LIMIT ${limit}
    `;

    return rows.map(this.formatRow);
  },

  /**
   * Generate SLA compliance report
   */
  async generateReport(
    tenantId: string,
    startDate: Date,
    endDate: Date
  ): Promise<SLAReport> {
    // Get summary stats
    const [summary] = await sql`
      SELECT
        COALESCE(SUM(request_count), 0) as total_requests,
        COALESCE(SUM(success_count), 0) as success_count,
        COALESCE(SUM(error_count), 0) as error_count,
        COALESCE(AVG(avg_duration_ms), 0) as avg_latency,
        COALESCE(MAX(p95_duration_ms), 0) as p95_latency,
        COALESCE(MAX(p99_duration_ms), 0) as p99_latency,
        COALESCE(SUM(sla_breaches), 0) as total_breaches
      FROM _vaultbrix.sla_metrics
      WHERE tenant_id = ${tenantId}::uuid
        AND bucket_start >= ${startDate}
        AND bucket_end <= ${endDate}
        AND metric_type != 'availability'
    `;

    // Get by endpoint
    const byEndpoint = await sql`
      SELECT
        COALESCE(endpoint, 'unknown') as endpoint,
        SUM(request_count) as request_count,
        AVG(avg_duration_ms) as avg_latency,
        SUM(success_count)::FLOAT / NULLIF(SUM(request_count), 0) * 100 as success_rate,
        SUM(sla_breaches) as sla_breaches
      FROM _vaultbrix.sla_metrics
      WHERE tenant_id = ${tenantId}::uuid
        AND bucket_start >= ${startDate}
        AND bucket_end <= ${endDate}
        AND metric_type = 'api_latency'
      GROUP BY endpoint
      ORDER BY request_count DESC
      LIMIT 50
    `;

    // Get availability
    const [availability] = await sql`
      SELECT
        COALESCE(SUM(uptime_seconds), 0) as uptime,
        COALESCE(SUM(downtime_seconds), 0) as downtime
      FROM _vaultbrix.sla_metrics
      WHERE tenant_id = ${tenantId}::uuid
        AND bucket_start >= ${startDate}
        AND bucket_end <= ${endDate}
        AND metric_type = 'availability'
    `;

    const totalRequests = parseInt(summary.total_requests, 10) || 0;
    const successCount = parseInt(summary.success_count, 10) || 0;
    const totalBreaches = parseInt(summary.total_breaches, 10) || 0;
    const uptimeSeconds = parseInt(availability?.uptime || '0', 10);
    const downtimeSeconds = parseInt(availability?.downtime || '0', 10);
    const totalSeconds = uptimeSeconds + downtimeSeconds;

    return {
      tenantId,
      period: { start: startDate, end: endDate },
      summary: {
        totalRequests,
        successRate: totalRequests > 0 ? (successCount / totalRequests) * 100 : 100,
        avgLatencyMs: parseFloat(summary.avg_latency) || 0,
        p95LatencyMs: parseInt(summary.p95_latency, 10) || 0,
        p99LatencyMs: parseInt(summary.p99_latency, 10) || 0,
        slaCompliance: totalRequests > 0
          ? ((totalRequests - totalBreaches) / totalRequests) * 100
          : 100,
        totalBreaches,
      },
      byEndpoint: byEndpoint.map((r: any) => ({
        endpoint: r.endpoint,
        requestCount: parseInt(r.request_count, 10),
        avgLatencyMs: parseFloat(r.avg_latency) || 0,
        successRate: parseFloat(r.success_rate) || 100,
        slaBreaches: parseInt(r.sla_breaches, 10) || 0,
      })),
      availability: {
        uptimePercent: totalSeconds > 0 ? (uptimeSeconds / totalSeconds) * 100 : 100,
        totalUptimeSeconds: uptimeSeconds,
        totalDowntimeSeconds: downtimeSeconds,
      },
    };
  },

  /**
   * Get real-time SLA status
   */
  async getCurrentStatus(tenantId: string): Promise<{
    currentAvgLatencyMs: number;
    currentSuccessRate: number;
    currentSlaCompliance: number;
    recentBreaches: number;
    status: 'healthy' | 'degraded' | 'critical';
  }> {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const [stats] = await sql`
      SELECT
        COALESCE(AVG(avg_duration_ms), 0) as avg_latency,
        COALESCE(SUM(success_count), 0) as success_count,
        COALESCE(SUM(request_count), 0) as request_count,
        COALESCE(SUM(sla_breaches), 0) as breaches
      FROM _vaultbrix.sla_metrics
      WHERE tenant_id = ${tenantId}::uuid
        AND bucket_start >= ${oneHourAgo}
        AND metric_type = 'api_latency'
    `;

    const requestCount = parseInt(stats.request_count, 10) || 0;
    const successCount = parseInt(stats.success_count, 10) || 0;
    const breaches = parseInt(stats.breaches, 10) || 0;

    const successRate = requestCount > 0 ? (successCount / requestCount) * 100 : 100;
    const slaCompliance = requestCount > 0
      ? ((requestCount - breaches) / requestCount) * 100
      : 100;

    // Determine status
    let status: 'healthy' | 'degraded' | 'critical' = 'healthy';
    if (slaCompliance < 95 || successRate < 95) {
      status = 'degraded';
    }
    if (slaCompliance < 90 || successRate < 90) {
      status = 'critical';
    }

    return {
      currentAvgLatencyMs: parseFloat(stats.avg_latency) || 0,
      currentSuccessRate: successRate,
      currentSlaCompliance: slaCompliance,
      recentBreaches: breaches,
      status,
    };
  },

  /**
   * Record availability data point
   */
  async recordAvailability(
    tenantId: string,
    uptimeSeconds: number,
    downtimeSeconds: number
  ): Promise<void> {
    try {
      const bucketStart = new Date();
      bucketStart.setMinutes(0, 0, 0);
      const bucketEnd = new Date(bucketStart.getTime() + 60 * 60 * 1000);

      await sql`
        INSERT INTO _vaultbrix.sla_metrics (
          tenant_id, bucket_start, bucket_end, metric_type,
          request_count, total_duration_ms, uptime_seconds, downtime_seconds
        )
        VALUES (
          ${tenantId}::uuid, ${bucketStart}, ${bucketEnd}, 'availability',
          1, 0, ${uptimeSeconds}, ${downtimeSeconds}
        )
        ON CONFLICT (tenant_id, bucket_start, metric_type, COALESCE(endpoint, ''))
        DO UPDATE SET
          uptime_seconds = _vaultbrix.sla_metrics.uptime_seconds + ${uptimeSeconds},
          downtime_seconds = _vaultbrix.sla_metrics.downtime_seconds + ${downtimeSeconds}
      `;
    } catch (error) {
      logger.error({ error, tenantId }, 'Failed to record availability');
    }
  },

  /**
   * Clean up old SLA metrics
   */
  async cleanup(retentionDays: number = 365): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const result = await sql`
      DELETE FROM _vaultbrix.sla_metrics
      WHERE bucket_start < ${cutoff}
    `;

    if (result.count > 0) {
      logger.info({ deleted: result.count, retentionDays }, 'Cleaned up old SLA metrics');
    }

    return result.count;
  },

  /**
   * Format database row to SLAMetric
   */
  formatRow(row: any): SLAMetric {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      bucketStart: row.bucket_start,
      bucketEnd: row.bucket_end,
      metricType: row.metric_type,
      endpoint: row.endpoint,
      requestCount: row.request_count,
      totalDurationMs: parseInt(row.total_duration_ms, 10),
      minDurationMs: row.min_duration_ms,
      maxDurationMs: row.max_duration_ms,
      avgDurationMs: row.avg_duration_ms ? parseFloat(row.avg_duration_ms) : undefined,
      p50DurationMs: row.p50_duration_ms,
      p95DurationMs: row.p95_duration_ms,
      p99DurationMs: row.p99_duration_ms,
      successCount: row.success_count,
      errorCount: row.error_count,
      timeoutCount: row.timeout_count,
      slaTargetMs: row.sla_target_ms,
      slaBreaches: row.sla_breaches,
      uptimeSeconds: row.uptime_seconds,
      downtimeSeconds: row.downtime_seconds,
      createdAt: row.created_at,
    };
  },
};

/**
 * Middleware to automatically record API latency metrics
 */
export function slaMetricsMiddleware() {
  return async (c: any, next: any) => {
    const startTime = Date.now();

    await next();

    // Get tenant info
    const jwtPayload = c.get('jwtPayload');
    const tenantId = jwtPayload?.tenant_id || c.req.header('X-Tenant-ID');

    if (!tenantId) return;

    const durationMs = Date.now() - startTime;
    const success = c.res.status < 400;
    const endpoint = c.req.path;
    const plan = jwtPayload?.plan || 'free';

    // Record metric asynchronously (don't block response)
    slaMetricsService.recordMetric({
      tenantId,
      metricType: 'api_latency',
      endpoint,
      durationMs,
      success,
      plan,
    }).catch((err) => {
      logger.error({ error: err }, 'Failed to record SLA metric in middleware');
    });
  };
}
