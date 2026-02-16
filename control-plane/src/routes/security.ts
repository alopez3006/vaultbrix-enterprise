/**
 * Vaultbrix Security API Routes (SOC 2 CC7.2)
 * ============================================
 * RESTful endpoints for security monitoring and audit logging.
 *
 * SOC 2 Controls:
 * - CC4.1: Security audit logs
 * - CC7.2: Security alerts and monitoring
 * - CC7.3: Incident detection and response
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { securityAuditService } from '../services/audit';
import { securityMonitoringService } from '../services/security-monitoring';
import { jwtMiddleware, tenantMiddleware, TenantInfo } from '../middleware/auth';
import { requireFeature, enforceAuditLogRetention, enforceAlertLevelAccess } from '../middleware/featureGate';
import type { SOC2SecurityEventType, SOC2EventCategory, RiskLevel } from '../services/audit';
import type { AlertSeverity, AlertType, AlertStatus } from '../services/security-monitoring';

export const securityRouter = new Hono();

// All routes require authentication and tenant access
securityRouter.use('*', jwtMiddleware);
securityRouter.use('*', tenantMiddleware);

// Helper to get tenant ID from context
const getTenantId = (c: any): string => {
  const tenant = c.get('tenant') as TenantInfo | undefined;
  if (!tenant?.id) {
    throw new Error('Tenant context not available');
  }
  return tenant.id;
};

// =============================================================================
// SECURITY ALERTS
// =============================================================================

// GET /api/v1/projects/:projectId/security/alerts - List active alerts
// Enforces alert level access based on plan (Free: critical only, Pro+: all)
securityRouter.get('/alerts', enforceAlertLevelAccess(), async (c) => {
  const projectId = getTenantId(c);
  const severity = c.req.query('severity') as AlertSeverity | undefined;
  const alertType = c.req.query('type') as AlertType | undefined;
  const alertLevelAccess = c.get('alertLevelAccess') as 'critical_only' | 'all';

  let alerts = await securityMonitoringService.getActiveAlerts(projectId, {
    severity,
    alertType,
  });

  // Filter alerts based on plan's access level
  if (alertLevelAccess === 'critical_only') {
    alerts = alerts.filter((alert) => alert.severity === 'critical');
  }

  return c.json({
    success: true,
    alerts,
    count: alerts.length,
    alertLevelAccess,
  });
});

// GET /api/v1/projects/:projectId/security/alerts/stats - Get alert statistics
securityRouter.get('/alerts/stats', async (c) => {
  const projectId = getTenantId(c);
  const days = parseInt(c.req.query('days') || '30', 10);

  const stats = await securityMonitoringService.getAlertStats(projectId, days);

  return c.json({
    success: true,
    stats,
  });
});

// POST /api/v1/projects/:projectId/security/alerts/:alertId/acknowledge
// Requires Pro+ plan for alert management
securityRouter.post('/alerts/:alertId/acknowledge', requireFeature('alert_management'), async (c) => {
  const alertId = c.req.param('alertId')!;
  const jwtPayload = c.get('jwtPayload');
  const userId = jwtPayload?.sub || 'unknown';

  const alert = await securityMonitoringService.acknowledgeAlert(alertId, userId);

  if (!alert) {
    return c.json({ error: 'Alert not found' }, 404);
  }

  return c.json({
    success: true,
    alert,
  });
});

// POST /api/v1/projects/:projectId/security/alerts/:alertId/resolve
const resolveAlertSchema = z.object({
  status: z.enum(['resolved', 'false_positive']),
  notes: z.string().optional(),
});

// Requires Pro+ plan for alert management
securityRouter.post('/alerts/:alertId/resolve', requireFeature('alert_management'), async (c) => {
  const alertId = c.req.param('alertId')!;

  try {
    const body = await c.req.json();
    const data = resolveAlertSchema.parse(body);

    const alert = await securityMonitoringService.resolveAlert(alertId, data);

    if (!alert) {
      return c.json({ error: 'Alert not found' }, 404);
    }

    return c.json({
      success: true,
      alert,
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// =============================================================================
// SECURITY AUDIT LOGS
// =============================================================================

// GET /api/v1/projects/:projectId/security/audit-logs - Query audit logs
// Enforces retention limits based on plan
securityRouter.get('/audit-logs', enforceAuditLogRetention(), async (c) => {
  const projectId = getTenantId(c);
  const eventType = c.req.query('eventType') as SOC2SecurityEventType | undefined;
  const eventCategory = c.req.query('category') as SOC2EventCategory | undefined;
  const riskLevel = c.req.query('riskLevel') as RiskLevel | undefined;
  const userId = c.req.query('userId');
  const startDate = c.req.query('startDate');
  const endDate = c.req.query('endDate');
  const limit = parseInt(c.req.query('limit') || '100', 10);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  // Get retention limit from middleware
  const retentionDays = c.get('auditLogRetentionDays') as number;
  const retentionCutoff = new Date();
  retentionCutoff.setDate(retentionCutoff.getDate() - retentionDays);

  // Enforce retention: start date cannot be before cutoff
  let effectiveStartDate = startDate ? new Date(startDate) : undefined;
  if (effectiveStartDate && effectiveStartDate < retentionCutoff) {
    effectiveStartDate = retentionCutoff;
  }
  // If no start date provided, default to retention cutoff
  if (!effectiveStartDate) {
    effectiveStartDate = retentionCutoff;
  }

  const entries = await securityAuditService.query(projectId, {
    eventType,
    eventCategory,
    riskLevel,
    userId: userId || undefined,
    startDate: effectiveStartDate,
    endDate: endDate ? new Date(endDate) : undefined,
    limit: Math.min(limit, 1000),
    offset,
  });

  return c.json({
    success: true,
    entries,
    count: entries.length,
    pagination: { limit, offset },
    retentionDays,
  });
});

// GET /api/v1/projects/:projectId/security/audit-logs/stats - Get audit stats
securityRouter.get('/audit-logs/stats', async (c) => {
  const projectId = getTenantId(c);
  const hours = parseInt(c.req.query('hours') || '24', 10);

  const stats = await securityAuditService.getStats(projectId, hours);

  return c.json({
    success: true,
    stats,
  });
});

// GET /api/v1/projects/:projectId/security/audit-logs/export - Export audit logs
// Requires Business+ plan for audit log export
securityRouter.get('/audit-logs/export', requireFeature('audit_log_export'), async (c) => {
  const projectId = getTenantId(c);
  const format = (c.req.query('format') || 'json') as 'json' | 'csv';
  const startDate = c.req.query('startDate');
  const endDate = c.req.query('endDate');

  if (!startDate || !endDate) {
    return c.json({ error: 'startDate and endDate are required' }, 400);
  }

  const data = await securityAuditService.export(
    projectId,
    new Date(startDate),
    new Date(endDate),
    format
  );

  if (format === 'csv') {
    c.header('Content-Type', 'text/csv');
    c.header('Content-Disposition', `attachment; filename="audit-logs-${projectId}.csv"`);
    return c.body(data);
  }

  c.header('Content-Type', 'application/json');
  c.header('Content-Disposition', `attachment; filename="audit-logs-${projectId}.json"`);
  return c.body(data);
});

// =============================================================================
// LOGIN HISTORY
// =============================================================================

// GET /api/v1/projects/:projectId/security/login-history - Get login history
securityRouter.get('/login-history', async (c) => {
  const jwtPayload = c.get('jwtPayload');
  const email = jwtPayload?.email;

  if (!email) {
    return c.json({ error: 'Email not available' }, 400);
  }

  const limit = parseInt(c.req.query('limit') || '50', 10);
  const includeSuccessful = c.req.query('includeSuccessful') !== 'false';

  const history = await securityMonitoringService.getLoginHistory(email, {
    limit: Math.min(limit, 100),
    includeSuccessful,
  });

  return c.json({
    success: true,
    history,
    count: history.length,
  });
});

// =============================================================================
// SECURITY OVERVIEW
// =============================================================================

// GET /api/v1/projects/:projectId/security/overview - Security dashboard data
securityRouter.get('/overview', async (c) => {
  const projectId = getTenantId(c);

  // Get all stats in parallel
  const [alertStats, auditStats] = await Promise.all([
    securityMonitoringService.getAlertStats(projectId, 30),
    securityAuditService.getStats(projectId, 24),
  ]);

  // Get active critical/high alerts
  const activeAlerts = await securityMonitoringService.getActiveAlerts(projectId, {
    severity: 'critical',
  });

  return c.json({
    success: true,
    overview: {
      alerts: {
        open: alertStats.openCount,
        acknowledged: alertStats.acknowledgedCount,
        bySeverity: alertStats.bySeverity,
        averageResolutionHours: alertStats.averageResolutionHours,
      },
      auditLogs: {
        last24Hours: auditStats.total,
        byCategory: auditStats.byCategory,
        byRiskLevel: auditStats.byRiskLevel,
      },
      criticalAlerts: activeAlerts.slice(0, 5),
      criticalEvents: auditStats.criticalEvents.slice(0, 5),
    },
  });
});

// =============================================================================
// FEATURE FLAGS
// =============================================================================

// GET /api/v1/projects/:projectId/security/feature-flags - Get feature availability
securityRouter.get('/feature-flags', async (c) => {
  const projectId = getTenantId(c);

  // Import getFeatureFlags from middleware
  const { getFeatureFlags } = await import('../middleware/featureGate');
  const flags = await getFeatureFlags(projectId);

  return c.json({
    success: true,
    features: flags,
  });
});
