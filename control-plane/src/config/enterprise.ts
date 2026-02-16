/**
 * Enterprise Plan Features Configuration
 * =======================================
 * Defines all plan features, limits, and capabilities.
 *
 * Pricing Tiers:
 * - Free:        €0/mo   - Discovery tier
 * - Starter:     €39/mo  - For builders
 * - Pro:         €79/mo  - Production workloads
 * - Business:    €149/mo - SMBs, compliance needs
 * - Enterprise:  €499/mo - Dedicated container, BYOK
 * - Enterprise+: Custom  - Dedicated VPS, full isolation
 */

export type PlanTier = 'free' | 'starter' | 'pro' | 'business' | 'enterprise' | 'enterprise_plus';

export interface PlanPricing {
  monthly: number;  // Monthly price in EUR (0 for free, -1 for custom)
  annual: number;   // Annual price in EUR (0 for free, -1 for custom)
}

export interface EnterprisePlanFeatures {
  // Plan metadata
  name: string;
  tier: PlanTier;
  pricing: PlanPricing;

  // Infrastructure
  dedicated_vps: boolean;
  dedicated_container: boolean;
  // Core limits
  databases: number;
  storage_gb: number;
  bandwidth_gb: number;

  // Snipara AI Context Engine
  snipara_requests: number; // -1 = unlimited
  snipara_memory_entries: number;
  snipara_mcp: boolean;
  snipara_custom_embeddings: boolean;
  snipara_priority_processing: boolean;

  // Backup & Recovery
  backup_retention_days: number;
  max_backups: number; // -1 = unlimited
  continuous_backup: boolean;
  pitr_enabled: boolean;
  pitr_retention_hours: number;
  pitr_granularity: 'minute' | 'hour' | 'day';
  cross_region_backup: boolean;

  // Database Branching
  max_branches: number; // -1 = unlimited
  branch_ttl_days: number;
  branch_snapshots: boolean;

  // Security & Compliance
  sso_saml: boolean;
  sso_oidc: boolean;
  custom_domains: boolean;
  ip_allowlisting: boolean;
  audit_logging: boolean;
  audit_log_retention_days: number;
  data_encryption_at_rest: boolean;
  byok_encryption: boolean; // Bring Your Own Key

  // Support & SLA
  sla_uptime: number; // percentage
  support_priority: 'community' | 'email' | 'priority' | 'dedicated';
  support_response_hours: number;
  dedicated_account_manager: boolean;

  // Performance
  connection_pooling: boolean;
  read_replicas: number;
  dedicated_resources: boolean;
  priority_scheduling: boolean;

  // Integrations
  webhooks: boolean;
  api_priority: boolean;
  custom_integrations: boolean;

  // Rate Limits
  rate_limits: {
    api: number;
    auth: number;
    backup: number;
    migration: number;
    snipara: number; // -1 = unlimited
  };
}

/**
 * Starter plan feature set (€39/mo)
 */
export const STARTER_FEATURES: EnterprisePlanFeatures = {
  name: 'Starter',
  tier: 'starter',
  pricing: { monthly: 39, annual: 390 },

  // Infrastructure
  dedicated_vps: false,
  dedicated_container: false,

  // Core limits
  databases: 2,
  storage_gb: 5,
  bandwidth_gb: 20,

  // Snipara AI Context Engine
  snipara_requests: 2000,
  snipara_memory_entries: 200,
  snipara_mcp: true,
  snipara_custom_embeddings: false,
  snipara_priority_processing: false,

  // Backup & Recovery
  backup_retention_days: 7,
  max_backups: 5,
  continuous_backup: true,
  pitr_enabled: true,
  pitr_retention_hours: 24,
  pitr_granularity: 'hour',
  cross_region_backup: false,

  // Database Branching
  max_branches: 2,
  branch_ttl_days: 3,
  branch_snapshots: false,

  // Security & Compliance
  sso_saml: false,
  sso_oidc: false,
  custom_domains: false,
  ip_allowlisting: false,
  audit_logging: false,
  audit_log_retention_days: 0,
  data_encryption_at_rest: true,
  byok_encryption: false,

  // Support & SLA
  sla_uptime: 99.5,
  support_priority: 'email',
  support_response_hours: 24,
  dedicated_account_manager: false,

  // Performance
  connection_pooling: true,
  read_replicas: 0,
  dedicated_resources: false,
  priority_scheduling: false,

  // Integrations
  webhooks: true,
  api_priority: false,
  custom_integrations: false,

  // Rate Limits
  rate_limits: {
    api: 100,
    auth: 10,
    backup: 10,
    migration: 5,
    snipara: 50,
  },
};

/**
 * Business plan feature set (€149/mo)
 */
export const BUSINESS_FEATURES: EnterprisePlanFeatures = {
  name: 'Business',
  tier: 'business',
  pricing: { monthly: 149, annual: 1490 },

  // Infrastructure
  dedicated_vps: false,
  dedicated_container: false,

  // Core limits
  databases: 10,
  storage_gb: 100,
  bandwidth_gb: 500,

  // Snipara AI Context Engine
  snipara_requests: 50000,
  snipara_memory_entries: -1, // Unlimited
  snipara_mcp: true,
  snipara_custom_embeddings: true,
  snipara_priority_processing: true,

  // Backup & Recovery
  backup_retention_days: 30,
  max_backups: -1, // Unlimited
  continuous_backup: true,
  pitr_enabled: true,
  pitr_retention_hours: 168, // 7 days
  pitr_granularity: 'hour',
  cross_region_backup: true,

  // Database Branching
  max_branches: -1, // Unlimited
  branch_ttl_days: 14,
  branch_snapshots: true,

  // Security & Compliance
  sso_saml: true,
  sso_oidc: false,
  custom_domains: true,
  ip_allowlisting: true,
  audit_logging: true,
  audit_log_retention_days: 90,
  data_encryption_at_rest: true,
  byok_encryption: false,

  // Support & SLA
  sla_uptime: 99.5,
  support_priority: 'priority',
  support_response_hours: 8,
  dedicated_account_manager: false,

  // Performance
  connection_pooling: true,
  read_replicas: 1,
  dedicated_resources: false,
  priority_scheduling: false,

  // Integrations
  webhooks: true,
  api_priority: true,
  custom_integrations: false,

  // Rate Limits
  rate_limits: {
    api: 500,
    auth: 30,
    backup: 50,
    migration: 20,
    snipara: 500,
  },
};

/**
 * Enterprise plan feature set (€499/mo)
 */
export const ENTERPRISE_FEATURES: EnterprisePlanFeatures = {
  name: 'Enterprise',
  tier: 'enterprise',
  pricing: { monthly: 499, annual: 4990 },

  // Infrastructure
  dedicated_vps: false,
  dedicated_container: true,

  // Core limits
  databases: 25,
  storage_gb: 500,
  bandwidth_gb: 2000,

  // Snipara AI Context Engine
  snipara_requests: 200000,
  snipara_memory_entries: -1, // Unlimited
  snipara_mcp: true,
  snipara_custom_embeddings: true,
  snipara_priority_processing: true,

  // Backup & Recovery
  backup_retention_days: 30,
  max_backups: -1, // Unlimited
  continuous_backup: true,
  pitr_enabled: true,
  pitr_retention_hours: 168, // 7 days
  pitr_granularity: 'minute',
  cross_region_backup: true,

  // Database Branching
  max_branches: -1, // Unlimited
  branch_ttl_days: 30,
  branch_snapshots: true,

  // Security & Compliance
  sso_saml: true,
  sso_oidc: true,
  custom_domains: true,
  ip_allowlisting: true,
  audit_logging: true,
  audit_log_retention_days: 365,
  data_encryption_at_rest: true,
  byok_encryption: true,

  // Support & SLA
  sla_uptime: 99.9,
  support_priority: 'priority',
  support_response_hours: 4,
  dedicated_account_manager: false, // Available at Enterprise+

  // Performance
  connection_pooling: true,
  read_replicas: 5,
  dedicated_resources: true,
  priority_scheduling: true,

  // Integrations
  webhooks: true,
  api_priority: true,
  custom_integrations: true,

  // Rate Limits
  rate_limits: {
    api: 1000,
    auth: 50,
    backup: 100,
    migration: 50,
    snipara: -1,
  },
};

/**
 * Enterprise+ plan feature set (€499/mo base)
 * Dedicated VPS with full isolation
 *
 * Three tiers with fixed pricing:
 * - Enterprise+:     4 vCPU, 16GB, 500GB  = €499/mo  (€5,390/yr)
 * - Enterprise+ Pro: 8 vCPU, 32GB, 1TB    = €799/mo  (€8,630/yr)
 * - Enterprise+ Max: 16 vCPU, 64GB, 2TB   = €1,299/mo (€14,030/yr)
 *
 * Add-ons:
 * - Additional region: €200/mo
 * - Extra storage: €0.15/GB/mo
 * - Read replica: €99/mo
 * - HIPAA BAA: €200/mo
 */
export const ENTERPRISE_PLUS_FEATURES: EnterprisePlanFeatures = {
  name: 'Enterprise+',
  tier: 'enterprise_plus',
  pricing: { monthly: 499, annual: 5390 }, // Base tier, Pro=799, Max=1299

  // Infrastructure
  dedicated_vps: true,
  dedicated_container: true,

  // Core limits (unlimited/custom)
  databases: -1,
  storage_gb: -1,
  bandwidth_gb: -1,

  // Snipara AI Context Engine (unlimited)
  snipara_requests: -1,
  snipara_memory_entries: -1,
  snipara_mcp: true,
  snipara_custom_embeddings: true,
  snipara_priority_processing: true,

  // Backup & Recovery
  backup_retention_days: 90,
  max_backups: -1,
  continuous_backup: true,
  pitr_enabled: true,
  pitr_retention_hours: 720, // 30 days
  pitr_granularity: 'minute',
  cross_region_backup: true,

  // Database Branching
  max_branches: -1,
  branch_ttl_days: 90,
  branch_snapshots: true,

  // Security & Compliance
  sso_saml: true,
  sso_oidc: true,
  custom_domains: true,
  ip_allowlisting: true,
  audit_logging: true,
  audit_log_retention_days: 365,
  data_encryption_at_rest: true,
  byok_encryption: true,

  // Support & SLA
  sla_uptime: 99.95,
  support_priority: 'dedicated',
  support_response_hours: 1,
  dedicated_account_manager: true,

  // Performance
  connection_pooling: true,
  read_replicas: -1, // Custom
  dedicated_resources: true,
  priority_scheduling: true,

  // Integrations
  webhooks: true,
  api_priority: true,
  custom_integrations: true,

  // Rate Limits (unlimited)
  rate_limits: {
    api: -1,
    auth: -1,
    backup: -1,
    migration: -1,
    snipara: -1,
  },
};

/**
 * Pro plan feature set (€79/mo)
 */
export const PRO_FEATURES: EnterprisePlanFeatures = {
  name: 'Pro',
  tier: 'pro',
  pricing: { monthly: 79, annual: 790 },

  // Infrastructure
  dedicated_vps: false,
  dedicated_container: false,

  // Core limits
  databases: 5,
  storage_gb: 20,
  bandwidth_gb: 50,

  snipara_requests: 10000,
  snipara_memory_entries: 500,
  snipara_mcp: true,
  snipara_custom_embeddings: false,
  snipara_priority_processing: false,

  backup_retention_days: 7,
  max_backups: 10,
  continuous_backup: true,
  pitr_enabled: true,
  pitr_retention_hours: 24,
  pitr_granularity: 'hour',
  cross_region_backup: false,

  max_branches: 5,
  branch_ttl_days: 7,
  branch_snapshots: false,

  sso_saml: false,
  sso_oidc: false,
  custom_domains: true,
  ip_allowlisting: false,
  audit_logging: false,
  audit_log_retention_days: 0,
  data_encryption_at_rest: true,
  byok_encryption: false,

  sla_uptime: 99.9,
  support_priority: 'email',
  support_response_hours: 24,
  dedicated_account_manager: false,

  connection_pooling: true,
  read_replicas: 0,
  dedicated_resources: false,
  priority_scheduling: false,

  webhooks: true,
  api_priority: false,
  custom_integrations: false,

  rate_limits: {
    api: 200,
    auth: 15,
    backup: 20,
    migration: 10,
    snipara: 100,
  },
};

/**
 * Free plan feature set (€0/mo)
 */
export const FREE_FEATURES: EnterprisePlanFeatures = {
  name: 'Free',
  tier: 'free',
  pricing: { monthly: 0, annual: 0 },

  // Infrastructure
  dedicated_vps: false,
  dedicated_container: false,

  // Core limits
  databases: 1,
  storage_gb: 0.5,
  bandwidth_gb: 2,

  snipara_requests: 100,
  snipara_memory_entries: 50,
  snipara_mcp: false,
  snipara_custom_embeddings: false,
  snipara_priority_processing: false,

  backup_retention_days: 1,
  max_backups: 1,
  continuous_backup: false,
  pitr_enabled: false,
  pitr_retention_hours: 0,
  pitr_granularity: 'day',
  cross_region_backup: false,

  max_branches: 1,
  branch_ttl_days: 1,
  branch_snapshots: false,

  sso_saml: false,
  sso_oidc: false,
  custom_domains: false,
  ip_allowlisting: false,
  audit_logging: false,
  audit_log_retention_days: 0,
  data_encryption_at_rest: true,
  byok_encryption: false,

  sla_uptime: 99.0,
  support_priority: 'community',
  support_response_hours: 72,
  dedicated_account_manager: false,

  connection_pooling: false,
  read_replicas: 0,
  dedicated_resources: false,
  priority_scheduling: false,

  webhooks: false,
  api_priority: false,
  custom_integrations: false,

  rate_limits: {
    api: 60,
    auth: 5,
    backup: 5,
    migration: 2,
    snipara: 10,
  },
};

/**
 * All plan features indexed by plan name
 */
export const PLAN_FEATURES: Record<PlanTier, EnterprisePlanFeatures> = {
  free: FREE_FEATURES,
  starter: STARTER_FEATURES,
  pro: PRO_FEATURES,
  business: BUSINESS_FEATURES,
  enterprise: ENTERPRISE_FEATURES,
  enterprise_plus: ENTERPRISE_PLUS_FEATURES,
};

/**
 * Plan hierarchy for upgrade/downgrade logic
 */
export const PLAN_HIERARCHY: PlanTier[] = [
  'free',
  'starter',
  'pro',
  'business',
  'enterprise',
  'enterprise_plus',
];

/**
 * Check if plan A is higher tier than plan B
 */
export function isHigherTier(planA: PlanTier, planB: PlanTier): boolean {
  return PLAN_HIERARCHY.indexOf(planA) > PLAN_HIERARCHY.indexOf(planB);
}

/**
 * Get pricing information for a plan
 */
export function getPlanPricing(plan: PlanTier): PlanPricing {
  return PLAN_FEATURES[plan].pricing;
}

/**
 * Check if plan has dedicated infrastructure
 */
export function hasDedicatedInfra(plan: PlanTier): boolean {
  const features = PLAN_FEATURES[plan];
  return features.dedicated_vps || features.dedicated_container;
}

/**
 * Get features for a specific plan
 */
export function getPlanFeatures(plan: string): EnterprisePlanFeatures {
  return PLAN_FEATURES[plan as PlanTier] || FREE_FEATURES;
}

/**
 * Check if a plan has a specific feature
 */
export function hasFeature(
  plan: string,
  feature: keyof EnterprisePlanFeatures
): boolean {
  const features = getPlanFeatures(plan);
  const value = features[feature];

  // For numeric values, -1 means unlimited (true)
  if (typeof value === 'number') {
    return value !== 0;
  }

  return !!value;
}

/**
 * Get the limit for a numeric feature
 * Returns -1 for unlimited
 */
export function getFeatureLimit(
  plan: string,
  feature: keyof EnterprisePlanFeatures
): number {
  const features = getPlanFeatures(plan);
  const value = features[feature];

  if (typeof value === 'number') {
    return value;
  }

  return value ? 1 : 0;
}

/**
 * Check if feature is unlimited for a plan
 */
export function isUnlimited(
  plan: string,
  feature: keyof EnterprisePlanFeatures
): boolean {
  return getFeatureLimit(plan, feature) === -1;
}

/**
 * Enterprise feature checks for common use cases
 */
export const enterpriseChecks = {
  // Infrastructure
  hasDedicatedVPS: (plan: string) => getPlanFeatures(plan).dedicated_vps,
  hasDedicatedContainer: (plan: string) => getPlanFeatures(plan).dedicated_container,
  hasDedicatedInfra: (plan: string) =>
    getPlanFeatures(plan).dedicated_vps || getPlanFeatures(plan).dedicated_container,

  // Security
  canUseSAML: (plan: string) => getPlanFeatures(plan).sso_saml,
  canUseOIDC: (plan: string) => getPlanFeatures(plan).sso_oidc,
  canUseCustomDomains: (plan: string) => getPlanFeatures(plan).custom_domains,
  canUseIPAllowlist: (plan: string) => getPlanFeatures(plan).ip_allowlisting,
  canUseAuditLogging: (plan: string) => getPlanFeatures(plan).audit_logging,
  canUseBYOK: (plan: string) => getPlanFeatures(plan).byok_encryption,

  // Backup & Recovery
  canUsePITR: (plan: string) => getPlanFeatures(plan).pitr_enabled,
  canUseReadReplicas: (plan: string) => getPlanFeatures(plan).read_replicas > 0 || getPlanFeatures(plan).read_replicas === -1,
  canUseCrossRegionBackup: (plan: string) => getPlanFeatures(plan).cross_region_backup,

  // AI/Snipara
  canUseMCP: (plan: string) => getPlanFeatures(plan).snipara_mcp,
  canUseCustomEmbeddings: (plan: string) => getPlanFeatures(plan).snipara_custom_embeddings,
  canUsePriorityProcessing: (plan: string) => getPlanFeatures(plan).snipara_priority_processing,

  // Support
  hasPrioritySupport: (plan: string) =>
    ['priority', 'dedicated'].includes(getPlanFeatures(plan).support_priority),
  hasDedicatedAccountManager: (plan: string) => getPlanFeatures(plan).dedicated_account_manager,

  // Custom pricing (Enterprise+)
  hasCustomPricing: (plan: string) => getPlanFeatures(plan).pricing.monthly === -1,
};

/**
 * SSO Configuration for Enterprise
 */
export interface SSOConfig {
  enabled: boolean;
  provider: 'saml' | 'oidc' | null;
  entityId?: string;
  ssoUrl?: string;
  certificate?: string;
  clientId?: string;
  clientSecret?: string;
  issuer?: string;
  allowedDomains?: string[];
}

/**
 * Audit Log Entry
 */
export interface AuditLogEntry {
  id: string;
  tenantId: string;
  userId: string;
  action: string;
  resource: string;
  resourceId?: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

/**
 * Audit log action types
 */
export const AUDIT_ACTIONS = {
  // Authentication
  LOGIN: 'auth.login',
  LOGOUT: 'auth.logout',
  LOGIN_FAILED: 'auth.login_failed',
  PASSWORD_CHANGED: 'auth.password_changed',
  MFA_ENABLED: 'auth.mfa_enabled',
  MFA_DISABLED: 'auth.mfa_disabled',

  // User management
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  USER_INVITED: 'user.invited',
  ROLE_CHANGED: 'user.role_changed',

  // Project management
  PROJECT_CREATED: 'project.created',
  PROJECT_UPDATED: 'project.updated',
  PROJECT_DELETED: 'project.deleted',
  PROJECT_PAUSED: 'project.paused',
  PROJECT_RESUMED: 'project.resumed',

  // Database operations
  BACKUP_CREATED: 'backup.created',
  BACKUP_RESTORED: 'backup.restored',
  BACKUP_DELETED: 'backup.deleted',
  BRANCH_CREATED: 'branch.created',
  BRANCH_MERGED: 'branch.merged',
  BRANCH_DELETED: 'branch.deleted',
  MIGRATION_STARTED: 'migration.started',
  MIGRATION_COMPLETED: 'migration.completed',

  // Billing
  PLAN_UPGRADED: 'billing.plan_upgraded',
  PLAN_DOWNGRADED: 'billing.plan_downgraded',
  PAYMENT_FAILED: 'billing.payment_failed',

  // Security
  API_KEY_CREATED: 'security.api_key_created',
  API_KEY_REVOKED: 'security.api_key_revoked',
  SSO_CONFIGURED: 'security.sso_configured',
  IP_ALLOWLIST_UPDATED: 'security.ip_allowlist_updated',
} as const;

export type AuditAction = typeof AUDIT_ACTIONS[keyof typeof AUDIT_ACTIONS];
