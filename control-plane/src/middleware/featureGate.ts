/**
 * Feature Gating Middleware
 * =========================
 * Middleware to check if a SOC 2 compliance feature is available for the tenant's plan.
 *
 * Usage:
 *   router.post('/access-reviews', requireFeature('access_reviews'), async (c) => { ... });
 */

import { Context, Next, MiddlewareHandler } from 'hono';
import { sql } from '../db/queries';
import { PLANS, PlanType, SOC2Feature, isFeatureAvailable, getMinimumPlanForFeature } from '../services/billing';
import { TenantInfo } from './auth';

/**
 * Middleware to require a specific SOC 2 feature
 * Returns 403 with upgrade instructions if feature is not available
 */
export function requireFeature(feature: SOC2Feature): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    const tenant = c.get('tenant') as TenantInfo | undefined;

    if (!tenant?.id) {
      return c.json({ error: 'Tenant context required' }, 400);
    }

    // Get the tenant's current plan
    const [tenantRecord] = await sql`
      SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenant.id}
    `;

    if (!tenantRecord) {
      return c.json({ error: 'Tenant not found' }, 404);
    }

    const plan = (tenantRecord.plan || 'free') as PlanType;

    // Check if the feature is available for this plan
    if (!isFeatureAvailable(plan, feature)) {
      const minimumPlan = getMinimumPlanForFeature(feature);
      const minimumPlanName = PLANS[minimumPlan].name;

      return c.json({
        error: 'Feature not available',
        code: 'FEATURE_UPGRADE_REQUIRED',
        feature,
        currentPlan: plan,
        minimumPlan,
        minimumPlanName,
        upgradeUrl: 'https://app.vaultbrix.com/billing',
        message: `This feature requires the ${minimumPlanName} plan or higher. Upgrade to access ${formatFeatureName(feature)}.`,
      }, 403);
    }

    // Feature is available, continue
    await next();
  };
}

/**
 * Middleware to check audit log retention limits
 * Filters audit logs based on plan's retention days
 */
export function enforceAuditLogRetention(): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    const tenant = c.get('tenant') as TenantInfo | undefined;

    if (!tenant?.id) {
      return c.json({ error: 'Tenant context required' }, 400);
    }

    // Get the tenant's current plan
    const [tenantRecord] = await sql`
      SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenant.id}
    `;

    const plan = (tenantRecord?.plan || 'free') as PlanType;
    const retentionDays = PLANS[plan].limits.audit_log_retention_days;

    // Store retention days in context for use in the route handler
    c.set('auditLogRetentionDays', retentionDays);

    await next();
  };
}

/**
 * Middleware to filter security alerts based on plan
 * Free plan only sees critical alerts
 */
export function enforceAlertLevelAccess(): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    const tenant = c.get('tenant') as TenantInfo | undefined;

    if (!tenant?.id) {
      return c.json({ error: 'Tenant context required' }, 400);
    }

    // Get the tenant's current plan
    const [tenantRecord] = await sql`
      SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenant.id}
    `;

    const plan = (tenantRecord?.plan || 'free') as PlanType;
    const alertLevel = PLANS[plan].limits.security_alerts;

    // Store alert level access in context
    c.set('alertLevelAccess', alertLevel);

    await next();
  };
}

/**
 * Helper to format feature names for user-friendly messages
 */
function formatFeatureName(feature: SOC2Feature): string {
  const names: Record<SOC2Feature, string> = {
    security_alerts_all: 'all security alert severities',
    alert_management: 'alert acknowledgment and resolution',
    audit_log_export: 'audit log export',
    access_reviews: 'access review campaigns',
    orphan_account_detection: 'orphan account detection',
    over_privileged_detection: 'over-privileged user detection',
    recovery_testing: 'recovery testing',
    compliance_reports: 'compliance reports',
    soc2_evidence_export: 'SOC 2 evidence export',
  };

  return names[feature] || feature;
}

/**
 * Get all SOC 2 features and their availability for the current tenant
 * Useful for frontend feature flag checking
 */
export async function getFeatureFlags(tenantId: string): Promise<Record<SOC2Feature, boolean>> {
  const [tenantRecord] = await sql`
    SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenantId}
  `;

  const plan = (tenantRecord?.plan || 'free') as PlanType;

  const features: SOC2Feature[] = [
    'security_alerts_all',
    'alert_management',
    'audit_log_export',
    'access_reviews',
    'orphan_account_detection',
    'over_privileged_detection',
    'recovery_testing',
    'compliance_reports',
    'soc2_evidence_export',
  ];

  const flags: Record<SOC2Feature, boolean> = {} as Record<SOC2Feature, boolean>;
  for (const feature of features) {
    flags[feature] = isFeatureAvailable(plan, feature);
  }

  return flags;
}
