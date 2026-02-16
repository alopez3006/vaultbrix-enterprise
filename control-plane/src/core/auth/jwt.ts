/**
 * JWT Utilities
 * =============
 * Token generation and verification using jose library.
 */

import * as jose from 'jose';
import { env } from '../../config/env';
import type { VaultbrixJWTPayload } from './types';

// Pre-encode the secret for jose
const jwtSecretEncoded = new TextEncoder().encode(env.JWT_SECRET);

/**
 * Generate a JWT token for a user
 * Used by auth endpoints (login, token refresh)
 *
 * @param payload - Token payload (sub, email, role, tenant_id, is_super_admin)
 * @returns Signed JWT token string
 */
export async function generateToken(
  payload: Omit<VaultbrixJWTPayload, 'iat' | 'exp' | 'iss' | 'aud'>
): Promise<string> {
  const token = await new jose.SignJWT(payload as jose.JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setExpirationTime(env.JWT_EXPIRY)
    .sign(jwtSecretEncoded);

  return token;
}

/**
 * Verify and decode a JWT token
 * Returns payload or throws on invalid token
 *
 * @param token - JWT token string
 * @returns Decoded payload
 * @throws JWTExpired, JWTClaimValidationFailed, or generic JWT error
 */
export async function verifyToken(token: string): Promise<VaultbrixJWTPayload> {
  const { payload } = await jose.jwtVerify(token, jwtSecretEncoded, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  return payload as unknown as VaultbrixJWTPayload;
}

/**
 * Decode a JWT token without verification
 * Useful for extracting claims from expired tokens
 *
 * @param token - JWT token string
 * @returns Decoded payload or null if invalid
 */
export function decodeToken(token: string): VaultbrixJWTPayload | null {
  try {
    const decoded = jose.decodeJwt(token);
    return decoded as unknown as VaultbrixJWTPayload;
  } catch {
    return null;
  }
}

// Re-export jose errors for error handling
export { JWTExpired, JWTClaimValidationFailed } from 'jose/errors';
