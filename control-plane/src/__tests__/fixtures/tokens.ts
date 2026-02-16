/**
 * Token Fixtures
 * ==============
 * JWT token generation utilities for testing.
 */

import * as jose from 'jose';

// Test secret (matches setup.ts)
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ||
    'test-jwt-secret-that-is-at-least-64-characters-long-for-security-testing-purposes'
);

/**
 * JWT payload structure
 */
export interface TestJWTPayload {
  sub: string;
  email: string;
  name?: string;
  role?: 'user' | 'admin';
  tenant_id?: string;
  is_super_admin?: boolean;
  iat?: number;
  exp?: number;
}

/**
 * Generate a test JWT token
 */
export async function generateTestToken(
  payload: Partial<TestJWTPayload> = {}
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  const fullPayload: TestJWTPayload = {
    sub: payload.sub || 'test-user-123',
    email: payload.email || 'test@example.com',
    name: payload.name || 'Test User',
    role: payload.role || 'user',
    tenant_id: payload.tenant_id,
    is_super_admin: payload.is_super_admin || false,
    iat: now,
    exp: now + 3600, // 1 hour
    ...payload,
  };

  const jwt = await new jose.SignJWT(fullPayload as unknown as jose.JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(JWT_SECRET);

  return jwt;
}

/**
 * Generate a user token
 */
export async function generateUserToken(
  overrides: Partial<TestJWTPayload> = {}
): Promise<string> {
  return generateTestToken({
    sub: 'user-123',
    email: 'user@example.com',
    name: 'Regular User',
    role: 'user',
    ...overrides,
  });
}

/**
 * Generate an admin token
 */
export async function generateAdminToken(
  overrides: Partial<TestJWTPayload> = {}
): Promise<string> {
  return generateTestToken({
    sub: 'admin-123',
    email: 'admin@example.com',
    name: 'Admin User',
    role: 'admin',
    ...overrides,
  });
}

/**
 * Generate a super admin token
 */
export async function generateSuperAdminToken(
  overrides: Partial<TestJWTPayload> = {}
): Promise<string> {
  return generateTestToken({
    sub: 'superadmin-123',
    email: 'superadmin@example.com',
    name: 'Super Admin',
    role: 'admin',
    is_super_admin: true,
    ...overrides,
  });
}

/**
 * Generate an expired token (for testing expiry handling)
 */
export async function generateExpiredToken(
  overrides: Partial<TestJWTPayload> = {}
): Promise<string> {
  const past = Math.floor(Date.now() / 1000) - 7200; // 2 hours ago

  const payload: TestJWTPayload = {
    sub: 'expired-user',
    email: 'expired@example.com',
    role: 'user',
    iat: past - 3600,
    exp: past, // Already expired
    ...overrides,
  };

  const jwt = await new jose.SignJWT(payload as unknown as jose.JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .sign(JWT_SECRET);

  return jwt;
}

/**
 * Generate a token with invalid signature
 */
export function generateInvalidToken(): string {
  // This is a properly formatted JWT but with an invalid signature
  return 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0IiwiZW1haWwiOiJ0ZXN0QGV4YW1wbGUuY29tIn0.invalid_signature_here';
}
