/**
 * Auth Module
 * ===========
 * Re-exports all authentication-related functionality.
 */

// Types
export type { VaultbrixJWTPayload, UserRole } from './types';
export { ALLOWED_ROLES } from './types';

// JWT utilities
export { generateToken, verifyToken, decodeToken } from './jwt';
export { JWTExpired, JWTClaimValidationFailed } from './jwt';

// Middleware
export {
  jwtMiddleware,
  requireRole,
  requireSuperAdmin,
  serviceKeyMiddleware,
  flexibleAuthMiddleware,
  authMiddleware,
} from './middleware';
