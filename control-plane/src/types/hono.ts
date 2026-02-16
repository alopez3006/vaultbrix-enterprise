/**
 * Hono Type Declarations
 * =======================
 * Extends Hono's ContextVariableMap with Vaultbrix-specific context variables.
 */

import type { VaultbrixJWTPayload, TenantInfo } from '../middleware/auth';
import type { MCPAuthContext } from '../mcp/types';

declare module 'hono' {
  interface ContextVariableMap {
    // JWT payload from auth middleware
    jwtPayload: VaultbrixJWTPayload;

    // Request ID for tracing
    requestId: string;

    // Tenant ID (from JWT or header)
    tenantId: string;

    // Tenant slug (from URL or header)
    tenantSlug: string;

    // Full tenant info from tenantMiddleware
    tenant: TenantInfo;

    // MCP auth context from mcp-auth middleware
    mcpAuth: MCPAuthContext;

    // User's billing plan for rate limiting
    userPlan: string;

    // Security middleware context variables
    alertLevelAccess: 'critical_only' | 'all';
    auditLogRetentionDays: number;
  }
}
