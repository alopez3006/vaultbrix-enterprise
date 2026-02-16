/**
 * Audit Logging Service (Enterprise Feature + SOC 2 Security Logging)
 * ====================================================================
 * Provides comprehensive audit logging for enterprise tenants.
 * Tracks all significant actions for compliance and security.
 *
 * SOC 2 Controls:
 * - CC4.1: Security audit logging for ALL plans (tiered retention)
 * - CC6.1: Authentication event tracking
 * - CC7.2: Security monitoring integration
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { getPlanFeatures, type AuditAction, AUDIT_ACTIONS } from '../config/enterprise';

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  userId: string;
  userEmail?: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  ipAddress: string;
  userAgent: string;
  requestId?: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface AuditLogFilter {
  userId?: string;
  action?: AuditAction | AuditAction[];
  resource?: string;
  resourceId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface AuditLogStats {
  totalEntries: number;
  entriesByAction: Record<string, number>;
  entriesByUser: Record<string, number>;
  entriesByResource: Record<string, number>;
  period: {
    start: Date;
    end: Date;
  };
}

export const auditService = {
  /**
   * Check if tenant has audit logging enabled
   */
  async isEnabled(tenantId: string): Promise<boolean> {
    const [tenant] = await sql`
      SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;
    const plan = tenant?.plan || 'free';
    return getPlanFeatures(plan).audit_logging;
  },

  /**
   * Log an audit event
   */
  async log(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<string | null> {
    // Check if audit logging is enabled for this tenant
    const enabled = await this.isEnabled(entry.tenantId);
    if (!enabled) {
      logger.debug(
        { tenantId: entry.tenantId, action: entry.action },
        'Audit logging not enabled for tenant'
      );
      return null;
    }

    try {
      const [result] = await sql`
        INSERT INTO _vaultbrix.audit_logs (
          tenant_id,
          user_id,
          user_email,
          action,
          resource,
          resource_id,
          old_value,
          new_value,
          ip_address,
          user_agent,
          request_id,
          metadata
        )
        VALUES (
          ${entry.tenantId}::uuid,
          ${entry.userId},
          ${entry.userEmail || null},
          ${entry.action},
          ${entry.resource},
          ${entry.resourceId || null},
          ${entry.oldValue ? JSON.stringify(entry.oldValue) : null}::jsonb,
          ${entry.newValue ? JSON.stringify(entry.newValue) : null}::jsonb,
          ${entry.ipAddress},
          ${entry.userAgent},
          ${entry.requestId || null},
          ${entry.metadata ? JSON.stringify(entry.metadata) : null}::jsonb
        )
        RETURNING id
      `;

      logger.info(
        {
          auditId: result.id,
          tenantId: entry.tenantId,
          action: entry.action,
          userId: entry.userId,
        },
        'Audit event logged'
      );

      return result.id;
    } catch (error) {
      logger.error({ error, entry }, 'Failed to log audit event');
      return null;
    }
  },

  /**
   * Query audit logs
   */
  async query(tenantId: string, filter: AuditLogFilter = {}): Promise<AuditLogEntry[]> {
    const {
      userId,
      action,
      resource,
      resourceId,
      startDate,
      endDate,
      limit = 100,
      offset = 0,
    } = filter;

    // Execute query with filters
    const entries = await sql`
      SELECT * FROM _vaultbrix.audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        ${userId ? sql`AND user_id = ${userId}` : sql``}
        ${action ? (Array.isArray(action) ? sql`AND action = ANY(${action})` : sql`AND action = ${action}`) : sql``}
        ${resource ? sql`AND resource = ${resource}` : sql``}
        ${resourceId ? sql`AND resource_id = ${resourceId}` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    return entries.map(this.formatEntry);
  },

  /**
   * Get audit log statistics
   */
  async getStats(
    tenantId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<AuditLogStats> {
    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate || new Date();

    // Get total count
    const [countResult] = await sql`
      SELECT COUNT(*) as total FROM _vaultbrix.audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${start}
        AND created_at <= ${end}
    `;

    // Get counts by action
    const actionCounts = await sql`
      SELECT action, COUNT(*) as count FROM _vaultbrix.audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${start}
        AND created_at <= ${end}
      GROUP BY action
    `;

    // Get counts by user
    const userCounts = await sql`
      SELECT user_id, COUNT(*) as count FROM _vaultbrix.audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${start}
        AND created_at <= ${end}
      GROUP BY user_id
      ORDER BY count DESC
      LIMIT 10
    `;

    // Get counts by resource
    const resourceCounts = await sql`
      SELECT resource, COUNT(*) as count FROM _vaultbrix.audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${start}
        AND created_at <= ${end}
      GROUP BY resource
    `;

    return {
      totalEntries: parseInt(countResult.total, 10),
      entriesByAction: Object.fromEntries(
        actionCounts.map((r: any) => [r.action, parseInt(r.count, 10)])
      ),
      entriesByUser: Object.fromEntries(
        userCounts.map((r: any) => [r.user_id, parseInt(r.count, 10)])
      ),
      entriesByResource: Object.fromEntries(
        resourceCounts.map((r: any) => [r.resource, parseInt(r.count, 10)])
      ),
      period: { start, end },
    };
  },

  /**
   * Export audit logs (for compliance)
   */
  async export(
    tenantId: string,
    filter: AuditLogFilter = {},
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const entries = await this.query(tenantId, { ...filter, limit: 10000 });

    if (format === 'json') {
      return JSON.stringify(entries, null, 2);
    }

    // CSV format
    const headers = [
      'id',
      'timestamp',
      'user_id',
      'user_email',
      'action',
      'resource',
      'resource_id',
      'ip_address',
      'user_agent',
    ];

    const rows = entries.map((e) =>
      [
        e.id,
        e.timestamp.toISOString(),
        e.userId,
        e.userEmail || '',
        e.action,
        e.resource,
        e.resourceId || '',
        e.ipAddress,
        e.userAgent,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );

    return [headers.join(','), ...rows].join('\n');
  },

  /**
   * Clean up old audit logs based on retention policy
   */
  async cleanup(): Promise<number> {
    // Get tenants with their retention settings
    const tenants = await sql`
      SELECT id, plan FROM _vaultbrix.tenants
      WHERE plan IN ('pro', 'enterprise')
    `;

    let totalDeleted = 0;

    for (const tenant of tenants) {
      const features = getPlanFeatures(tenant.plan);
      const retentionDays = features.audit_log_retention_days;

      if (retentionDays > 0) {
        const cutoffDate = new Date(
          Date.now() - retentionDays * 24 * 60 * 60 * 1000
        );

        const result = await sql`
          DELETE FROM _vaultbrix.audit_logs
          WHERE tenant_id = ${tenant.id}::uuid
            AND created_at < ${cutoffDate}
        `;

        totalDeleted += result.count;
      }
    }

    if (totalDeleted > 0) {
      logger.info({ totalDeleted }, 'Cleaned up old audit logs');
    }

    return totalDeleted;
  },

  /**
   * Format database row to AuditLogEntry
   */
  formatEntry(row: any): AuditLogEntry {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      userId: row.user_id,
      userEmail: row.user_email,
      action: row.action,
      resource: row.resource,
      resourceId: row.resource_id,
      oldValue: row.old_value,
      newValue: row.new_value,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      requestId: row.request_id,
      timestamp: row.created_at,
      metadata: row.metadata,
    };
  },
};

/**
 * Audit logging middleware for Hono
 * Automatically logs API requests for enterprise tenants
 */
export function auditMiddleware() {
  return async (c: any, next: any) => {
    const startTime = Date.now();

    await next();

    // Get tenant info
    const jwtPayload = c.get('jwtPayload');
    const tenantId = jwtPayload?.tenant_id || c.req.header('X-Tenant-ID');

    if (!tenantId) return;

    // Only log for mutating requests
    const method = c.req.method;
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return;

    // Determine action and resource from path
    const path = c.req.path;
    const { action, resource, resourceId } = parsePathToAudit(path, method);

    if (!action) return;

    // Log the audit event
    auditService.log({
      tenantId,
      userId: jwtPayload?.sub || 'anonymous',
      userEmail: jwtPayload?.email,
      action,
      resource,
      resourceId,
      ipAddress:
        c.req.header('CF-Connecting-IP') ||
        c.req.header('X-Forwarded-For') ||
        'unknown',
      userAgent: c.req.header('User-Agent') || 'unknown',
      requestId: c.get('requestId'),
      metadata: {
        method,
        path,
        status: c.res.status,
        duration: Date.now() - startTime,
      },
    });
  };
}

/**
 * Parse request path to audit action and resource
 */
function parsePathToAudit(
  path: string,
  method: string
): { action: AuditAction | null; resource: string; resourceId?: string } {
  // Projects
  if (path.match(/^\/api\/v1\/projects\/?$/)) {
    if (method === 'POST') {
      return { action: AUDIT_ACTIONS.PROJECT_CREATED, resource: 'project' };
    }
  }

  const projectMatch = path.match(/^\/api\/v1\/projects\/([^\/]+)/);
  if (projectMatch) {
    const projectId = projectMatch[1];

    if (path.endsWith('/pause')) {
      return {
        action: AUDIT_ACTIONS.PROJECT_PAUSED,
        resource: 'project',
        resourceId: projectId,
      };
    }

    if (path.endsWith('/resume')) {
      return {
        action: AUDIT_ACTIONS.PROJECT_RESUMED,
        resource: 'project',
        resourceId: projectId,
      };
    }

    if (method === 'DELETE') {
      return {
        action: AUDIT_ACTIONS.PROJECT_DELETED,
        resource: 'project',
        resourceId: projectId,
      };
    }

    if (method === 'PUT' || method === 'PATCH') {
      return {
        action: AUDIT_ACTIONS.PROJECT_UPDATED,
        resource: 'project',
        resourceId: projectId,
      };
    }

    // Backups
    if (path.includes('/backups')) {
      if (method === 'POST') {
        return {
          action: AUDIT_ACTIONS.BACKUP_CREATED,
          resource: 'backup',
          resourceId: projectId,
        };
      }
      if (method === 'DELETE') {
        return {
          action: AUDIT_ACTIONS.BACKUP_DELETED,
          resource: 'backup',
          resourceId: projectId,
        };
      }
    }

    // Branches
    if (path.includes('/branches')) {
      if (method === 'POST' && path.includes('/merge')) {
        return {
          action: AUDIT_ACTIONS.BRANCH_MERGED,
          resource: 'branch',
          resourceId: projectId,
        };
      }
      if (method === 'POST') {
        return {
          action: AUDIT_ACTIONS.BRANCH_CREATED,
          resource: 'branch',
          resourceId: projectId,
        };
      }
      if (method === 'DELETE') {
        return {
          action: AUDIT_ACTIONS.BRANCH_DELETED,
          resource: 'branch',
          resourceId: projectId,
        };
      }
    }

    // Migrations
    if (path.includes('/migrations')) {
      if (method === 'POST') {
        return {
          action: AUDIT_ACTIONS.MIGRATION_STARTED,
          resource: 'migration',
          resourceId: projectId,
        };
      }
    }
  }

  // Users
  if (path.includes('/users')) {
    if (method === 'POST') {
      return { action: AUDIT_ACTIONS.USER_CREATED, resource: 'user' };
    }
    if (method === 'DELETE') {
      return { action: AUDIT_ACTIONS.USER_DELETED, resource: 'user' };
    }
    if (method === 'PUT' || method === 'PATCH') {
      return { action: AUDIT_ACTIONS.USER_UPDATED, resource: 'user' };
    }
  }

  // Billing
  if (path.includes('/billing')) {
    if (path.includes('/upgrade')) {
      return { action: AUDIT_ACTIONS.PLAN_UPGRADED, resource: 'billing' };
    }
    if (path.includes('/downgrade')) {
      return { action: AUDIT_ACTIONS.PLAN_DOWNGRADED, resource: 'billing' };
    }
  }

  // API Keys
  if (path.includes('/api-keys')) {
    if (method === 'POST') {
      return { action: AUDIT_ACTIONS.API_KEY_CREATED, resource: 'api_key' };
    }
    if (method === 'DELETE') {
      return { action: AUDIT_ACTIONS.API_KEY_REVOKED, resource: 'api_key' };
    }
  }

  return { action: null, resource: path };
}

export { AUDIT_ACTIONS };

// =============================================================================
// SECURITY EVENT LOGGING (for all tenants, not just enterprise)
// =============================================================================

/**
 * Security event types - logged regardless of plan for security monitoring
 */
export type SecurityEventType =
  | 'auth.login_failed'
  | 'auth.token_invalid'
  | 'auth.token_expired'
  | 'authz.access_denied'
  | 'authz.tenant_isolation_blocked'
  | 'security.rate_limit_exceeded'
  | 'security.rate_limit_store_error'
  | 'security.sql_injection_blocked'
  | 'security.system_schema_blocked'
  | 'security.invalid_identifier';

/**
 * Log a security event to activity_log (works for all plans)
 * These are critical security events that need to be tracked for incident response
 */
export async function logSecurityEvent(
  eventType: SecurityEventType,
  data: {
    tenantId?: string;
    userId?: string;
    ip?: string;
    path?: string;
    method?: string;
    details?: Record<string, unknown>;
    error?: string;
  }
): Promise<void> {
  try {
    // Always log to structured logger for immediate visibility
    logger.warn(
      {
        security: true,
        eventType,
        ...data,
      },
      `SECURITY: ${eventType}`
    );

    // Persist to activity_log for historical analysis
    await sql`
      INSERT INTO _vaultbrix.activity_log (tenant_id, event_type, event_data, user_id)
      VALUES (
        ${data.tenantId ? data.tenantId : null}::uuid,
        ${eventType},
        ${JSON.stringify({
          ip: data.ip,
          path: data.path,
          method: data.method,
          details: data.details,
          error: data.error,
          timestamp: new Date().toISOString(),
        })}::jsonb,
        ${data.userId || 'anonymous'}
      )
    `;
  } catch (error) {
    // Don't fail the request if security logging fails
    logger.error({ error, eventType }, 'Failed to log security event');
  }
}

/**
 * Get security metrics for monitoring dashboard
 */
export async function getSecurityMetrics(hours: number = 24): Promise<{
  authFailures: number;
  accessDenied: number;
  rateLimitHits: number;
  injectionAttempts: number;
  topOffendingIPs: Array<{ ip: string; count: number }>;
}> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const [metrics] = await sql`
    SELECT
      COUNT(*) FILTER (WHERE event_type LIKE 'auth.%' AND event_type != 'auth.login_success') as auth_failures,
      COUNT(*) FILTER (WHERE event_type LIKE 'authz.%') as access_denied,
      COUNT(*) FILTER (WHERE event_type = 'security.rate_limit_exceeded') as rate_limit_hits,
      COUNT(*) FILTER (WHERE event_type IN ('security.sql_injection_blocked', 'security.system_schema_blocked', 'security.invalid_identifier')) as injection_attempts
    FROM _vaultbrix.activity_log
    WHERE created_at >= ${since}
      AND event_type LIKE ANY(ARRAY['auth.%', 'authz.%', 'security.%'])
  `;

  // Get top offending IPs
  const topIPs = await sql`
    SELECT
      event_data->>'ip' as ip,
      COUNT(*) as count
    FROM _vaultbrix.activity_log
    WHERE created_at >= ${since}
      AND event_type LIKE ANY(ARRAY['auth.%', 'authz.%', 'security.%'])
      AND event_data->>'ip' IS NOT NULL
    GROUP BY event_data->>'ip'
    ORDER BY count DESC
    LIMIT 10
  `;

  return {
    authFailures: parseInt(metrics.auth_failures, 10) || 0,
    accessDenied: parseInt(metrics.access_denied, 10) || 0,
    rateLimitHits: parseInt(metrics.rate_limit_hits, 10) || 0,
    injectionAttempts: parseInt(metrics.injection_attempts, 10) || 0,
    topOffendingIPs: topIPs.map((r: any) => ({
      ip: r.ip,
      count: parseInt(r.count, 10),
    })),
  };
}

// =============================================================================
// SOC 2 SECURITY AUDIT LOGGING (CC4.1)
// =============================================================================
// Uses new security_audit_logs table with plan-based retention:
// - Free: 7 days
// - Starter: 30 days
// - Pro: 90 days
// - Enterprise: 365 days

/**
 * SOC 2 Security event types for comprehensive audit trail
 */
export type SOC2SecurityEventType =
  // Authentication events (CC6.1)
  | 'login_success'
  | 'login_failure'
  | 'logout'
  | 'session_expired'
  | 'session_revoked'
  // Password/Credential events
  | 'password_changed'
  | 'password_reset_requested'
  | 'password_reset_completed'
  // MFA events
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'mfa_challenge_success'
  | 'mfa_challenge_failure'
  // API Key events
  | 'api_key_created'
  | 'api_key_revoked'
  | 'api_key_used'
  // Team/Access events (CC6.3)
  | 'team_member_added'
  | 'team_member_removed'
  | 'role_changed'
  | 'invitation_sent'
  | 'invitation_accepted'
  // Data events (CC6.5)
  | 'data_export_requested'
  | 'data_export_completed'
  | 'data_deleted'
  | 'backup_created'
  | 'backup_restored'
  // Security events (CC7.2)
  | 'suspicious_activity_detected'
  | 'brute_force_detected'
  | 'geo_anomaly_detected'
  | 'rate_limit_exceeded'
  | 'unauthorized_access_attempt';

/**
 * Event categories for filtering
 */
export type SOC2EventCategory =
  | 'authentication'
  | 'authorization'
  | 'data_access'
  | 'configuration'
  | 'security_incident';

/**
 * Risk levels for prioritization
 */
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

/**
 * SOC 2 Security audit log entry
 */
export interface SOC2SecurityAuditEntry {
  id: string;
  tenantId: string;
  userId?: string;
  eventType: SOC2SecurityEventType;
  eventCategory: SOC2EventCategory;
  resourceType?: string;
  resourceId?: string;
  ipAddress: string;
  userAgent?: string;
  geoLocation?: {
    country?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
  };
  details?: Record<string, unknown>;
  riskLevel: RiskLevel;
  createdAt: Date;
}

/**
 * Plan-based retention days for security audit logs
 */
const SECURITY_AUDIT_RETENTION_DAYS: Record<string, number> = {
  free: 7,
  starter: 30,
  pro: 90,
  enterprise: 365,
};

/**
 * Get retention days for a plan
 */
export function getSecurityAuditRetentionDays(plan: string): number {
  return SECURITY_AUDIT_RETENTION_DAYS[plan] || SECURITY_AUDIT_RETENTION_DAYS.free;
}

/**
 * Determine risk level based on event type
 */
function determineRiskLevel(eventType: SOC2SecurityEventType): RiskLevel {
  const criticalEvents: SOC2SecurityEventType[] = [
    'brute_force_detected',
    'suspicious_activity_detected',
    'unauthorized_access_attempt',
  ];
  const highEvents: SOC2SecurityEventType[] = [
    'login_failure',
    'mfa_challenge_failure',
    'mfa_disabled',
    'data_deleted',
    'geo_anomaly_detected',
    'rate_limit_exceeded',
  ];
  const mediumEvents: SOC2SecurityEventType[] = [
    'password_changed',
    'password_reset_completed',
    'api_key_created',
    'api_key_revoked',
    'team_member_removed',
    'role_changed',
    'data_export_requested',
  ];

  if (criticalEvents.includes(eventType)) return 'critical';
  if (highEvents.includes(eventType)) return 'high';
  if (mediumEvents.includes(eventType)) return 'medium';
  return 'low';
}

/**
 * Determine event category based on event type
 */
function determineEventCategory(eventType: SOC2SecurityEventType): SOC2EventCategory {
  const authEvents: SOC2SecurityEventType[] = [
    'login_success', 'login_failure', 'logout', 'session_expired', 'session_revoked',
    'password_changed', 'password_reset_requested', 'password_reset_completed',
    'mfa_enabled', 'mfa_disabled', 'mfa_challenge_success', 'mfa_challenge_failure',
  ];
  const authzEvents: SOC2SecurityEventType[] = [
    'team_member_added', 'team_member_removed', 'role_changed',
    'invitation_sent', 'invitation_accepted',
    'api_key_created', 'api_key_revoked', 'api_key_used',
  ];
  const dataEvents: SOC2SecurityEventType[] = [
    'data_export_requested', 'data_export_completed', 'data_deleted',
    'backup_created', 'backup_restored',
  ];
  const securityEvents: SOC2SecurityEventType[] = [
    'suspicious_activity_detected', 'brute_force_detected', 'geo_anomaly_detected',
    'rate_limit_exceeded', 'unauthorized_access_attempt',
  ];

  if (authEvents.includes(eventType)) return 'authentication';
  if (authzEvents.includes(eventType)) return 'authorization';
  if (dataEvents.includes(eventType)) return 'data_access';
  if (securityEvents.includes(eventType)) return 'security_incident';
  return 'configuration';
}

/**
 * SOC 2 Security Audit Service
 * Logs to security_audit_logs table with plan-based retention
 */
export const securityAuditService = {
  /**
   * Log a SOC 2 security audit event
   * Works for ALL plans with tiered retention
   */
  async log(params: {
    tenantId: string;
    userId?: string;
    eventType: SOC2SecurityEventType;
    resourceType?: string;
    resourceId?: string;
    ipAddress: string;
    userAgent?: string;
    geoLocation?: SOC2SecurityAuditEntry['geoLocation'];
    details?: Record<string, unknown>;
    riskLevel?: RiskLevel;
  }): Promise<string | null> {
    const riskLevel = params.riskLevel || determineRiskLevel(params.eventType);
    const eventCategory = determineEventCategory(params.eventType);

    try {
      const [result] = await sql`
        INSERT INTO _vaultbrix.security_audit_logs (
          tenant_id,
          user_id,
          event_type,
          event_category,
          resource_type,
          resource_id,
          ip_address,
          user_agent,
          geo_location,
          details,
          risk_level
        )
        VALUES (
          ${params.tenantId}::uuid,
          ${params.userId || null},
          ${params.eventType},
          ${eventCategory},
          ${params.resourceType || null},
          ${params.resourceId || null},
          ${params.ipAddress},
          ${params.userAgent || null},
          ${params.geoLocation ? JSON.stringify(params.geoLocation) : null}::jsonb,
          ${params.details ? JSON.stringify(params.details) : null}::jsonb,
          ${riskLevel}
        )
        RETURNING id
      `;

      // Log high/critical events to structured logger for immediate alerting
      if (riskLevel === 'high' || riskLevel === 'critical') {
        logger.warn(
          {
            security_audit: true,
            eventType: params.eventType,
            riskLevel,
            tenantId: params.tenantId,
            userId: params.userId,
            ipAddress: params.ipAddress,
          },
          `SOC2 SECURITY: ${params.eventType} [${riskLevel}]`
        );
      } else {
        logger.info(
          {
            security_audit: true,
            eventType: params.eventType,
            tenantId: params.tenantId,
          },
          `SOC2 SECURITY: ${params.eventType}`
        );
      }

      return result.id;
    } catch (error) {
      logger.error({ error, params }, 'Failed to log SOC 2 security audit event');
      return null;
    }
  },

  /**
   * Query security audit logs with filters
   */
  async query(
    tenantId: string,
    filters: {
      eventType?: SOC2SecurityEventType | SOC2SecurityEventType[];
      eventCategory?: SOC2EventCategory;
      riskLevel?: RiskLevel | RiskLevel[];
      userId?: string;
      ipAddress?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<SOC2SecurityAuditEntry[]> {
    const {
      eventType,
      eventCategory,
      riskLevel,
      userId,
      ipAddress,
      startDate,
      endDate,
      limit = 100,
      offset = 0,
    } = filters;

    const entries = await sql`
      SELECT * FROM _vaultbrix.security_audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        ${eventType
          ? Array.isArray(eventType)
            ? sql`AND event_type = ANY(${eventType})`
            : sql`AND event_type = ${eventType}`
          : sql``}
        ${eventCategory ? sql`AND event_category = ${eventCategory}` : sql``}
        ${riskLevel
          ? Array.isArray(riskLevel)
            ? sql`AND risk_level = ANY(${riskLevel})`
            : sql`AND risk_level = ${riskLevel}`
          : sql``}
        ${userId ? sql`AND user_id = ${userId}` : sql``}
        ${ipAddress ? sql`AND ip_address = ${ipAddress}` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    return entries.map(this.formatEntry);
  },

  /**
   * Get security audit statistics
   */
  async getStats(
    tenantId: string,
    hours: number = 24
  ): Promise<{
    total: number;
    byCategory: Record<SOC2EventCategory, number>;
    byRiskLevel: Record<RiskLevel, number>;
    criticalEvents: SOC2SecurityAuditEntry[];
  }> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const [stats] = await sql`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE event_category = 'authentication') as auth_count,
        COUNT(*) FILTER (WHERE event_category = 'authorization') as authz_count,
        COUNT(*) FILTER (WHERE event_category = 'data_access') as data_count,
        COUNT(*) FILTER (WHERE event_category = 'configuration') as config_count,
        COUNT(*) FILTER (WHERE event_category = 'security_incident') as security_count,
        COUNT(*) FILTER (WHERE risk_level = 'low') as low_count,
        COUNT(*) FILTER (WHERE risk_level = 'medium') as medium_count,
        COUNT(*) FILTER (WHERE risk_level = 'high') as high_count,
        COUNT(*) FILTER (WHERE risk_level = 'critical') as critical_count
      FROM _vaultbrix.security_audit_logs
      WHERE tenant_id = ${tenantId}::uuid
        AND created_at >= ${since}
    `;

    // Get recent critical events
    const criticalEvents = await this.query(tenantId, {
      riskLevel: ['critical', 'high'],
      startDate: since,
      limit: 10,
    });

    return {
      total: parseInt(stats.total, 10) || 0,
      byCategory: {
        authentication: parseInt(stats.auth_count, 10) || 0,
        authorization: parseInt(stats.authz_count, 10) || 0,
        data_access: parseInt(stats.data_count, 10) || 0,
        configuration: parseInt(stats.config_count, 10) || 0,
        security_incident: parseInt(stats.security_count, 10) || 0,
      },
      byRiskLevel: {
        low: parseInt(stats.low_count, 10) || 0,
        medium: parseInt(stats.medium_count, 10) || 0,
        high: parseInt(stats.high_count, 10) || 0,
        critical: parseInt(stats.critical_count, 10) || 0,
      },
      criticalEvents,
    };
  },

  /**
   * Clean up expired security audit logs based on plan retention
   */
  async cleanupExpiredLogs(): Promise<{ totalDeleted: number; byTenant: Record<string, number> }> {
    const tenants = await sql`
      SELECT id, plan FROM _vaultbrix.tenants
    `;

    const byTenant: Record<string, number> = {};
    let totalDeleted = 0;

    for (const tenant of tenants) {
      const retentionDays = getSecurityAuditRetentionDays(tenant.plan);
      const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

      const result = await sql`
        DELETE FROM _vaultbrix.security_audit_logs
        WHERE tenant_id = ${tenant.id}::uuid
          AND created_at < ${cutoffDate}
      `;

      if (result.count > 0) {
        byTenant[tenant.id] = result.count;
        totalDeleted += result.count;
      }
    }

    if (totalDeleted > 0) {
      logger.info(
        { totalDeleted, tenantsAffected: Object.keys(byTenant).length },
        'Cleaned up expired security audit logs'
      );
    }

    return { totalDeleted, byTenant };
  },

  /**
   * Export security audit logs for compliance reports
   */
  async export(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const entries = await this.query(tenantId, {
      startDate,
      endDate,
      limit: 50000, // Higher limit for exports
    });

    if (format === 'json') {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          tenantId,
          period: { start: startDate.toISOString(), end: endDate.toISOString() },
          totalEntries: entries.length,
          entries,
        },
        null,
        2
      );
    }

    // CSV format
    const headers = [
      'id',
      'timestamp',
      'event_type',
      'event_category',
      'risk_level',
      'user_id',
      'ip_address',
      'resource_type',
      'resource_id',
      'details',
    ];

    const rows = entries.map((e) =>
      [
        e.id,
        e.createdAt.toISOString(),
        e.eventType,
        e.eventCategory,
        e.riskLevel,
        e.userId || '',
        e.ipAddress,
        e.resourceType || '',
        e.resourceId || '',
        e.details ? JSON.stringify(e.details) : '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );

    return [headers.join(','), ...rows].join('\n');
  },

  /**
   * Format database row to SOC2SecurityAuditEntry
   */
  formatEntry(row: any): SOC2SecurityAuditEntry {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      userId: row.user_id,
      eventType: row.event_type,
      eventCategory: row.event_category,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      geoLocation: row.geo_location,
      details: row.details,
      riskLevel: row.risk_level,
      createdAt: row.created_at,
    };
  },

  /**
   * Log a security event (simplified interface for security scanner)
   * Used for system-level security events that don't belong to a specific tenant
   */
  async logSecurityEvent(
    eventName: string,
    category: string,
    riskLevel: RiskLevel,
    details: Record<string, unknown>
  ): Promise<void> {
    try {
      // Log to structured logger for immediate visibility
      logger.info(
        {
          security_event: true,
          eventName,
          category,
          riskLevel,
          details,
        },
        `SECURITY EVENT: ${eventName}`
      );

      // Persist to security_audit_logs for historical analysis (supports system-level events)
      await sql`
        INSERT INTO _vaultbrix.security_audit_logs (
          tenant_id,
          event_type,
          event_category,
          risk_level,
          ip_address,
          details
        )
        VALUES (
          NULL,
          ${eventName.toLowerCase()},
          ${category.toLowerCase()},
          ${riskLevel},
          '127.0.0.1'::inet,
          ${JSON.stringify({ ...details, source: 'system' })}::jsonb
        )
      `;
    } catch (error) {
      // Don't fail the operation if logging fails
      logger.error({ error, eventName }, 'Failed to log security event');
    }
  },
};
