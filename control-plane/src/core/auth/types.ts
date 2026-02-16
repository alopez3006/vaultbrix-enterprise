/**
 * Authentication Types
 * ====================
 * Type definitions for JWT payloads and authentication context.
 */

/**
 * JWT Payload structure for Vaultbrix tokens
 */
export interface VaultbrixJWTPayload {
  /** Subject - user ID or email */
  sub: string;
  /** User email */
  email: string;
  /** User role */
  role: 'admin' | 'user' | 'service';
  /** Optional tenant context */
  tenant_id?: string;
  /** Platform super admin flag - grants cross-tenant access */
  is_super_admin?: boolean;
  /** Token issuer */
  iss?: string;
  /** Token audience */
  aud?: string;
  /** Issued at timestamp */
  iat?: number;
  /** Expiration timestamp */
  exp?: number;
}

/**
 * Role type for type-safe role checking
 */
export type UserRole = VaultbrixJWTPayload['role'];

/**
 * Allowed roles for role-based access control
 */
export const ALLOWED_ROLES = ['admin', 'user', 'service'] as const;
