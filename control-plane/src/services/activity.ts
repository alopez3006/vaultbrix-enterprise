/**
 * Vaultbrix Activity Tracking Service
 * ====================================
 * Tracks tenant activity for scale-to-zero and usage analytics.
 * Part of Feature 3: Scale-to-Zero implementation.
 */

import { sql } from '../db/queries';
import type {
  TenantActivity,
  ActivityLog,
  ActivityStats,
  ScaleToZeroConfig
} from '../types/competitive-features';

export interface RecordActivityInput {
  tenantId: string;
  queryCount?: number;
  bytesTransferred?: number;
}

export interface UpdateScaleToZeroInput {
  tenantId: string;
  enabled?: boolean;
  idleTimeoutMinutes?: number;
}

export interface IdleTenant {
  id: string;
  slug: string;
  name: string;
  lastActivityAt: Date;
  idleDurationMinutes: number;
}

export const activityService = {
  /**
   * Record activity for a tenant (called on each query/connection)
   */
  async recordActivity(input: RecordActivityInput): Promise<void> {
    const { tenantId, queryCount = 1, bytesTransferred = 0 } = input;

    // Update tenant's last_activity_at
    await sql`
      UPDATE _vaultbrix.tenants
      SET last_activity_at = now()
      WHERE id = ${tenantId}::uuid
    `;

    // Upsert activity log for current hour
    await sql`
      INSERT INTO _vaultbrix.activity_log (
        tenant_id,
        period_start,
        query_count,
        last_query_at,
        bytes_transferred
      )
      VALUES (
        ${tenantId}::uuid,
        date_trunc('hour', now()),
        ${queryCount},
        now(),
        ${bytesTransferred}
      )
      ON CONFLICT (tenant_id, period_start)
      DO UPDATE SET
        query_count = _vaultbrix.activity_log.query_count + ${queryCount},
        last_query_at = now(),
        bytes_transferred = _vaultbrix.activity_log.bytes_transferred + ${bytesTransferred}
    `;
  },

  /**
   * Record a wake-up event (when paused tenant is accessed)
   */
  async recordWakeUp(tenantId: string): Promise<void> {
    await sql`
      UPDATE _vaultbrix.tenants
      SET
        wake_up_count = COALESCE(wake_up_count, 0) + 1,
        last_activity_at = now(),
        status = 'active'
      WHERE id = ${tenantId}::uuid
    `;
  },

  /**
   * Get activity stats for a tenant
   */
  async getActivityStats(tenantId: string): Promise<ActivityStats | null> {
    const result = await sql`
      WITH hourly_stats AS (
        SELECT
          query_count,
          last_query_at,
          EXTRACT(HOUR FROM period_start) as hour
        FROM _vaultbrix.activity_log
        WHERE tenant_id = ${tenantId}::uuid
          AND period_start > now() - interval '7 days'
      ),
      daily_stats AS (
        SELECT
          SUM(CASE WHEN last_query_at > now() - interval '24 hours' THEN query_count ELSE 0 END) as total_24h,
          SUM(query_count) as total_7d,
          AVG(query_count) as avg_per_hour
        FROM hourly_stats
      ),
      peak_hour AS (
        SELECT hour, SUM(query_count) as total
        FROM hourly_stats
        GROUP BY hour
        ORDER BY total DESC
        LIMIT 1
      )
      SELECT
        t.id as tenant_id,
        COALESCE(d.total_24h, 0) as total_queries_24h,
        COALESCE(d.total_7d, 0) as total_queries_7d,
        COALESCE(d.avg_per_hour, 0) as avg_queries_per_hour,
        COALESCE(p.hour::text || ':00', 'N/A') as peak_hour,
        t.last_activity_at,
        CASE WHEN t.last_activity_at < now() - (t.idle_timeout_minutes || ' minutes')::interval
             THEN true ELSE false END as is_idle,
        CASE WHEN t.last_activity_at IS NOT NULL
             THEN EXTRACT(EPOCH FROM (now() - t.last_activity_at)) / 60
             ELSE NULL END as idle_duration_minutes
      FROM _vaultbrix.tenants t
      LEFT JOIN daily_stats d ON true
      LEFT JOIN peak_hour p ON true
      WHERE t.id = ${tenantId}::uuid
    `;

    if (result.length === 0) return null;

    const row = result[0];
    return {
      tenant_id: row.tenant_id,
      total_queries_24h: parseInt(String(row.total_queries_24h), 10),
      total_queries_7d: parseInt(String(row.total_queries_7d), 10),
      avg_queries_per_hour: parseFloat(String(row.avg_queries_per_hour)),
      peak_hour: row.peak_hour,
      last_activity: row.last_activity_at,
      is_idle: row.is_idle,
      idle_duration_minutes: row.idle_duration_minutes
        ? parseFloat(String(row.idle_duration_minutes))
        : null,
    };
  },

  /**
   * Get tenant's activity tracking settings
   */
  async getTenantActivity(tenantId: string): Promise<TenantActivity | null> {
    const result = await sql`
      SELECT
        id as tenant_id,
        last_activity_at,
        auto_pause_enabled,
        idle_timeout_minutes,
        wake_up_count
      FROM _vaultbrix.tenants
      WHERE id = ${tenantId}::uuid
    `;

    if (result.length === 0) return null;

    const row = result[0];
    return {
      tenant_id: row.tenant_id,
      last_activity_at: row.last_activity_at,
      auto_pause_enabled: row.auto_pause_enabled,
      idle_timeout_minutes: row.idle_timeout_minutes,
      wake_up_count: row.wake_up_count,
    };
  },

  /**
   * Update scale-to-zero settings for a tenant
   */
  async updateScaleToZeroConfig(input: UpdateScaleToZeroInput): Promise<TenantActivity | null> {
    const { tenantId, enabled, idleTimeoutMinutes } = input;

    // Build dynamic update
    if (enabled !== undefined && idleTimeoutMinutes !== undefined) {
      const [row] = await sql`
        UPDATE _vaultbrix.tenants
        SET auto_pause_enabled = ${enabled}, idle_timeout_minutes = ${idleTimeoutMinutes}
        WHERE id = ${tenantId}::uuid
        RETURNING id as tenant_id, last_activity_at, auto_pause_enabled, idle_timeout_minutes, wake_up_count
      `;
      if (!row) return null;
      return {
        tenant_id: row.tenant_id,
        last_activity_at: row.last_activity_at,
        auto_pause_enabled: row.auto_pause_enabled,
        idle_timeout_minutes: row.idle_timeout_minutes,
        wake_up_count: row.wake_up_count,
      };
    } else if (enabled !== undefined) {
      const [row] = await sql`
        UPDATE _vaultbrix.tenants
        SET auto_pause_enabled = ${enabled}
        WHERE id = ${tenantId}::uuid
        RETURNING id as tenant_id, last_activity_at, auto_pause_enabled, idle_timeout_minutes, wake_up_count
      `;
      if (!row) return null;
      return {
        tenant_id: row.tenant_id,
        last_activity_at: row.last_activity_at,
        auto_pause_enabled: row.auto_pause_enabled,
        idle_timeout_minutes: row.idle_timeout_minutes,
        wake_up_count: row.wake_up_count,
      };
    } else if (idleTimeoutMinutes !== undefined) {
      const [row] = await sql`
        UPDATE _vaultbrix.tenants
        SET idle_timeout_minutes = ${idleTimeoutMinutes}
        WHERE id = ${tenantId}::uuid
        RETURNING id as tenant_id, last_activity_at, auto_pause_enabled, idle_timeout_minutes, wake_up_count
      `;
      if (!row) return null;
      return {
        tenant_id: row.tenant_id,
        last_activity_at: row.last_activity_at,
        auto_pause_enabled: row.auto_pause_enabled,
        idle_timeout_minutes: row.idle_timeout_minutes,
        wake_up_count: row.wake_up_count,
      };
    }

    return this.getTenantActivity(tenantId);
  },

  /**
   * Get list of tenants that should be paused (idle beyond timeout)
   */
  async getIdleTenants(): Promise<IdleTenant[]> {
    const result = await sql`
      SELECT
        id,
        slug,
        name,
        last_activity_at,
        EXTRACT(EPOCH FROM (now() - last_activity_at)) / 60 as idle_duration_minutes
      FROM _vaultbrix.tenants
      WHERE status = 'active'
        AND auto_pause_enabled = true
        AND last_activity_at < now() - (idle_timeout_minutes || ' minutes')::interval
      ORDER BY last_activity_at ASC
    `;

    return result.map((row: any) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      lastActivityAt: row.last_activity_at,
      idleDurationMinutes: parseFloat(String(row.idle_duration_minutes)),
    }));
  },

  /**
   * Pause idle tenants (called by scheduler)
   */
  async pauseIdleTenants(): Promise<string[]> {
    const idleTenants = await this.getIdleTenants();
    const pausedIds: string[] = [];

    for (const tenant of idleTenants) {
      try {
        await sql`
          UPDATE _vaultbrix.tenants
          SET status = 'paused', paused_at = now()
          WHERE id = ${tenant.id}::uuid AND status = 'active'
        `;

        pausedIds.push(tenant.id);
        console.log(`Paused idle tenant: ${tenant.slug} (idle ${tenant.idleDurationMinutes.toFixed(1)} min)`);
      } catch (error) {
        console.error(`Failed to pause tenant ${tenant.slug}:`, error);
      }
    }

    return pausedIds;
  },

  /**
   * Get activity log entries for a tenant
   */
  async getActivityLog(
    tenantId: string,
    hours: number = 24
  ): Promise<ActivityLog[]> {
    const result = await sql`
      SELECT
        tenant_id,
        period_start,
        query_count,
        last_query_at,
        connection_count,
        bytes_transferred
      FROM _vaultbrix.activity_log
      WHERE tenant_id = ${tenantId}::uuid
        AND period_start > now() - (${hours} || ' hours')::interval
      ORDER BY period_start DESC
    `;

    return result.map((row: any) => ({
      tenant_id: row.tenant_id,
      period_start: row.period_start,
      query_count: row.query_count,
      last_query_at: row.last_query_at,
      connection_count: row.connection_count,
      bytes_transferred: parseInt(String(row.bytes_transferred), 10),
    }));
  },

  /**
   * Clean up old activity log entries (keep last 30 days)
   */
  async cleanupActivityLog(retentionDays: number = 30): Promise<number> {
    const result = await sql`
      DELETE FROM _vaultbrix.activity_log
      WHERE period_start < now() - (${retentionDays} || ' days')::interval
    `;

    return result.count;
  },

  /**
   * Get scale-to-zero config for a tenant based on plan
   */
  getScaleToZeroConfig(plan: 'free' | 'pro' | 'enterprise'): ScaleToZeroConfig {
    const configs: Record<string, ScaleToZeroConfig> = {
      free: {
        enabled: true,
        idle_timeout_minutes: 30, // Was 5, increased to prevent aggressive pausing
        wake_timeout_seconds: 10,
        min_uptime_minutes: 0,
      },
      pro: {
        enabled: true,
        idle_timeout_minutes: 30,
        wake_timeout_seconds: 5,
        min_uptime_minutes: 5,
      },
      enterprise: {
        enabled: false, // Disabled by default for enterprise
        idle_timeout_minutes: 60,
        wake_timeout_seconds: 3,
        min_uptime_minutes: 15,
      },
    };

    return configs[plan] || configs.free;
  },
};
