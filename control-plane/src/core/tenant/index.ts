/**
 * Tenant Module
 * =============
 * Re-exports all tenant-related functionality.
 */

// Types
export type { TenantInfo, TenantStatus, TenantPlan } from './types';

// Note: Tenant middleware is still in middleware/auth.ts for now
// to avoid breaking changes. Future migration will move it here.
