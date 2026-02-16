/**
 * Auth Integration Tests
 * ======================
 * Tests for authentication and authorization.
 */

import '../setup';
import { describe, test, expect } from 'bun:test';
import {
  generateUserToken,
  generateAdminToken,
  generateSuperAdminToken,
  generateExpiredToken,
  generateInvalidToken,
} from '../fixtures/tokens';

describe('Auth Token Generation', () => {
  describe('generateUserToken', () => {
    test('generates a valid JWT', async () => {
      const token = await generateUserToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // header.payload.signature
    });

    test('generates different tokens with different subs', async () => {
      const token1 = await generateUserToken({ sub: 'user-1' });
      const token2 = await generateUserToken({ sub: 'user-2' });

      // Tokens should differ due to different sub claims
      expect(token1).not.toBe(token2);
    });

    test('allows custom overrides', async () => {
      const token = await generateUserToken({
        email: 'custom@example.com',
        tenant_id: 'tenant-123',
      });

      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('generateAdminToken', () => {
    test('generates a valid admin JWT', async () => {
      const token = await generateAdminToken();

      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('generateSuperAdminToken', () => {
    test('generates a valid super admin JWT', async () => {
      const token = await generateSuperAdminToken();

      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('generateExpiredToken', () => {
    test('generates an expired JWT', async () => {
      const token = await generateExpiredToken();

      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('generateInvalidToken', () => {
    test('generates an invalid JWT', () => {
      const token = generateInvalidToken();

      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3);
      // The signature part should be invalid
      expect(token).toContain('invalid_signature');
    });
  });
});

describe('Auth Middleware Behavior', () => {
  // These tests would require the full app with middleware
  // For now, we test the token fixtures work correctly

  test('user token has correct structure', async () => {
    const token = await generateUserToken({
      email: 'test@example.com',
      tenant_id: 'test-tenant',
    });

    // Decode payload (base64)
    const parts = token.split('.');
    const payload = JSON.parse(atob(parts[1]));

    expect(payload.email).toBe('test@example.com');
    expect(payload.tenant_id).toBe('test-tenant');
    expect(payload.role).toBe('user');
  });

  test('admin token has admin role', async () => {
    const token = await generateAdminToken();

    const parts = token.split('.');
    const payload = JSON.parse(atob(parts[1]));

    expect(payload.role).toBe('admin');
  });

  test('super admin token has is_super_admin flag', async () => {
    const token = await generateSuperAdminToken();

    const parts = token.split('.');
    const payload = JSON.parse(atob(parts[1]));

    expect(payload.is_super_admin).toBe(true);
  });
});
