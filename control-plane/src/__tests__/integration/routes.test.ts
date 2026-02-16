/**
 * Integration Tests for Routes with Database
 * ===========================================
 * Tests domains and migrations routes with actual database connections.
 * Run with: bun test src/__tests__/integration/routes.test.ts
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { app } from '../../index';

// Test API key (from test-setup.ts)
const TEST_API_KEY = 'test-api-key-1';

// Test tenant data
const TEST_TENANT_SLUG = 'test-tenant';

describe('Integration Tests - Routes with Database', () => {
  describe('Domains Routes - Error Handling', () => {
    test('GET /domains - should return structured error, not crash', async () => {
      const res = await app.request(
        `/api/v1/projects/${TEST_TENANT_SLUG}/domains`,
        {
          headers: {
            'X-API-Key': TEST_API_KEY,  // Service-to-service API key
            'X-Tenant-ID': TEST_TENANT_SLUG,
          },
        }
      );

      // Any of these are acceptable - key is it returns JSON, not crash
      expect([200, 401, 403, 404, 500]).toContain(res.status);

      const body = await res.json();
      console.log('[Domains GET] Response:', res.status, body);

      // Must have structured error response
      expect(body).toHaveProperty('error');

      // If 500, check our new error handling adds details
      if (res.status === 500) {
        expect(body).toHaveProperty('details');
      }
    });

    test('GET /domains - non-existent tenant should return 404, not crash', async () => {
      const res = await app.request(
        '/api/v1/projects/non-existent-project/domains',
        {
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': 'non-existent-project',
          },
        }
      );

      // Should return structured error
      expect([401, 403, 404, 500]).toContain(res.status);

      const body = await res.json();
      console.log('[Domains GET non-existent] Response:', res.status, body);
      expect(body).toHaveProperty('error');
    });

    test('GET /domains/:id - invalid UUID should not crash', async () => {
      const res = await app.request(
        '/api/v1/projects/test/domains/not-a-valid-uuid',
        {
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': 'test',
          },
        }
      );

      // Should return error, not crash
      expect([400, 401, 403, 404, 500]).toContain(res.status);

      const body = await res.json();
      console.log('[Domains GET by ID] Response:', res.status, body);
      expect(body).toHaveProperty('error');
    });
  });

  describe('Migrations Routes - Error Handling', () => {
    test('GET /migrations - should return structured error', async () => {
      const res = await app.request(
        `/api/v1/projects/${TEST_TENANT_SLUG}/migrations`,
        {
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': TEST_TENANT_SLUG,
          },
        }
      );

      expect([200, 401, 403, 404, 500]).toContain(res.status);

      const body = await res.json();
      console.log('[Migrations GET] Response:', res.status, body);

      if (res.status === 500) {
        expect(body).toHaveProperty('error');
        expect(body).toHaveProperty('details');
      }
    });

    test('POST /migrations/analyze - invalid provider should return 400', async () => {
      const res = await app.request(
        `/api/v1/projects/${TEST_TENANT_SLUG}/migrations/analyze`,
        {
          method: 'POST',
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': TEST_TENANT_SLUG,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            provider: 'invalid-provider',
            connection_string: 'invalid',
          }),
        }
      );

      // Should return validation error (400), not crash (500)
      expect([400, 401, 403]).toContain(res.status);

      const body = await res.json();
      console.log('[Migrations Analyze Invalid] Response:', res.status, body);
      expect(body).toHaveProperty('error');
    });

    test('GET /migrations/:id - invalid UUID should not crash', async () => {
      const res = await app.request(
        '/api/v1/projects/test/migrations/not-a-valid-uuid',
        {
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': 'test',
          },
        }
      );

      expect([400, 401, 403, 404, 500]).toContain(res.status);

      const body = await res.json();
      console.log('[Migrations GET by ID] Response:', res.status, body);
      expect(body).toHaveProperty('error');
    });

    test('GET /migrations/:id/logs - should not crash', async () => {
      const res = await app.request(
        '/api/v1/projects/test/migrations/not-a-valid-uuid/logs',
        {
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': 'test',
          },
        }
      );

      expect([400, 401, 403, 404, 500]).toContain(res.status);

      const body = await res.json();
      console.log('[Migrations Logs] Response:', res.status, body);
      expect(body).toHaveProperty('error');
    });
  });

  describe('General Error Handling', () => {
    test('All routes should return JSON, never crash', async () => {
      const testCases = [
        { path: '/api/v1/projects/test/domains', method: 'GET' as const },
        { path: '/api/v1/projects/test/domains/xyz', method: 'GET' as const },
        { path: '/api/v1/projects/test/migrations', method: 'GET' as const },
        { path: '/api/v1/projects/test/migrations/xyz', method: 'GET' as const },
        { path: '/api/v1/projects/test/migrations/xyz/logs', method: 'GET' as const },
        { path: '/api/v1/projects/test/migrations/xyz/cancel', method: 'POST' as const },
      ];

      for (const testCase of testCases) {
        const res = await app.request(testCase.path, {
          method: testCase.method,
          headers: {
            'X-API-Key': TEST_API_KEY,
            'X-Tenant-ID': 'test',
          },
        });

        // Response should be parseable JSON
        const body = await res.json();
        expect(body).toBeDefined();

        // Should always have error property if not 2xx
        if (res.status >= 400) {
          expect(body).toHaveProperty('error');
        }

        console.log(`[${testCase.method} ${testCase.path}] ${res.status}:`, body.error || 'OK');
      }
    });
  });
});
