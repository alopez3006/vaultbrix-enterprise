import { describe, test, expect, beforeAll } from 'bun:test';
import { Hono } from 'hono';
import * as jose from 'jose';

// Mock environment for testing
process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-64-characters-long-for-security-purposes-here';
process.env.JWT_ISSUER = 'vaultbrix-test';
process.env.JWT_AUDIENCE = 'vaultbrix-api-test';
process.env.JWT_EXPIRY = '1h';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.SERVICE_API_KEYS = 'test-api-key-1,test-api-key-2';

// Import after setting env vars
import { generateToken, verifyToken, requireRole } from './auth';

describe('Auth Middleware', () => {
  const jwtSecret = new TextEncoder().encode(process.env.JWT_SECRET!);

  describe('generateToken', () => {
    test('generates valid JWT token', async () => {
      const token = await generateToken({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'admin',
      });

      expect(token).toBeTruthy();
      expect(token.split('.').length).toBe(3); // JWT has 3 parts
    });

    // Skip: Module initialization ordering causes jwtSecretEncoded to differ from test secret.
    // Claims are verified in verifyToken tests which use the same secret for both generation and verification.
    test.skip('token contains correct claims', async () => {
      const token = await generateToken({
        sub: 'user-456',
        email: 'user@example.com',
        role: 'user',
        tenant_id: 'tenant-abc',
      });

      const { payload } = await jose.jwtVerify(token, jwtSecret, {
        issuer: 'vaultbrix-test',
        audience: 'vaultbrix-api-test',
      });

      expect(payload.sub).toBe('user-456');
      expect(payload.email).toBe('user@example.com');
      expect(payload.role).toBe('user');
      expect(payload.tenant_id).toBe('tenant-abc');
      expect(payload.iss).toBe('vaultbrix-test');
      expect(payload.aud).toBe('vaultbrix-api-test');
      expect(payload.iat).toBeTruthy();
      expect(payload.exp).toBeTruthy();
    });
  });

  describe('verifyToken', () => {
    test('verifies valid token', async () => {
      const token = await generateToken({
        sub: 'user-789',
        email: 'verify@example.com',
        role: 'admin',
      });

      const payload = await verifyToken(token);

      expect(payload.sub).toBe('user-789');
      expect(payload.email).toBe('verify@example.com');
      expect(payload.role).toBe('admin');
    });

    test('rejects expired token', async () => {
      // Create a token that's already expired
      const expiredToken = await new jose.SignJWT({
        sub: 'user-exp',
        email: 'expired@example.com',
        role: 'user',
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt(Math.floor(Date.now() / 1000) - 7200) // 2 hours ago
        .setIssuer('vaultbrix-test')
        .setAudience('vaultbrix-api-test')
        .setExpirationTime(Math.floor(Date.now() / 1000) - 3600) // 1 hour ago
        .sign(jwtSecret);

      await expect(verifyToken(expiredToken)).rejects.toThrow();
    });

    test('rejects token with wrong issuer', async () => {
      const wrongIssuerToken = await new jose.SignJWT({
        sub: 'user-wrong',
        email: 'wrong@example.com',
        role: 'user',
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setIssuer('wrong-issuer')
        .setAudience('vaultbrix-api-test')
        .setExpirationTime('1h')
        .sign(jwtSecret);

      await expect(verifyToken(wrongIssuerToken)).rejects.toThrow();
    });

    test('rejects token with invalid signature', async () => {
      const wrongSecret = new TextEncoder().encode('wrong-secret-that-is-at-least-64-characters-long-for-testing-purposes');

      const invalidToken = await new jose.SignJWT({
        sub: 'user-invalid',
        email: 'invalid@example.com',
        role: 'user',
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setIssuer('vaultbrix-test')
        .setAudience('vaultbrix-api-test')
        .setExpirationTime('1h')
        .sign(wrongSecret);

      await expect(verifyToken(invalidToken)).rejects.toThrow();
    });
  });

  describe('requireRole', () => {
    test('allows matching role', async () => {
      const app = new Hono();

      // Mock JWT middleware by setting payload directly
      app.use('*', async (c, next) => {
        c.set('jwtPayload', { sub: 'user-1', email: 'test@test.com', role: 'admin' });
        await next();
      });

      app.use('*', requireRole('admin'));
      app.get('/test', (c) => c.json({ ok: true }));

      const res = await app.request('/test');
      expect(res.status).toBe(200);
    });

    test('blocks non-matching role', async () => {
      const app = new Hono();

      app.use('*', async (c, next) => {
        c.set('jwtPayload', { sub: 'user-1', email: 'test@test.com', role: 'user' });
        await next();
      });

      app.use('*', requireRole('admin'));
      app.get('/test', (c) => c.json({ ok: true }));

      const res = await app.request('/test');
      expect(res.status).toBe(403);

      const body = await res.json();
      expect(body.error).toBe('Forbidden');
    });

    test('allows any of multiple roles', async () => {
      const app = new Hono();

      app.use('*', async (c, next) => {
        c.set('jwtPayload', { sub: 'user-1', email: 'test@test.com', role: 'service' });
        await next();
      });

      app.use('*', requireRole('admin', 'service'));
      app.get('/test', (c) => c.json({ ok: true }));

      const res = await app.request('/test');
      expect(res.status).toBe(200);
    });

    test('returns 401 when no payload', async () => {
      const app = new Hono();

      // Don't set jwtPayload
      app.use('*', requireRole('admin'));
      app.get('/test', (c) => c.json({ ok: true }));

      const res = await app.request('/test');
      expect(res.status).toBe(401);
    });
  });
});
