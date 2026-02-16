/**
 * Tenant Types
 * ============
 * Type definitions for tenant/project context.
 */

/**
 * Tenant information stored in context
 */
export interface TenantInfo {
  id: string;
  slug: string;
  status: string;
  schemaName: string;
  plan: string;
}

/**
 * Tenant status values
 */
export type TenantStatus = 'provisioning' | 'active' | 'paused' | 'deleted';

/**
 * Tenant plan values
 */
export type TenantPlan = 'free' | 'starter' | 'pro' | 'business' | 'enterprise';
