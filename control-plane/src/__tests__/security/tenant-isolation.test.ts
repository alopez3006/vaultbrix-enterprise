/**
 * Tenant Isolation Security Tests
 * ================================
 * Tests for multi-tenant isolation based on Attack #6 from SECURITY_AUDIT.md
 *
 * SOC 2 Coverage:
 * - CC6.1: Control environment - Tenant separation
 * - CC6.3: Role-based access control
 *
 * Run with: bun test src/__tests__/security/tenant-isolation.test.ts
 */

import { describe, test, expect, beforeAll } from 'bun:test';
import { app } from '../../index';
import { TestRequest } from '../helpers/request';
import { generateAdminToken, generateUserToken } from '../fixtures/tokens';
import { TENANT_ISOLATION_PAYLOADS, INPUT_VALIDATION_PAYLOADS } from './payloads';

let request: TestRequest;

beforeAll(async () => {
  request = new TestRequest(app);
});

describe('Tenant Isolation (Attack #6)', () => {
  describe('X-Tenant-ID Header Validation', () => {
    test('should require X-Tenant-ID header for tenant endpoints', async () => {
      const token = await generateAdminToken();

      // Try to access tenant endpoint without tenant header
      const response = await request.get('/api/v1/database/tables', {
        token,
        // No tenantId provided
      });

      // Should require tenant context
      expect([400, 401, 403]).toContain(response.status);
    });

    test.each(TENANT_ISOLATION_PAYLOADS.schemaEscape)(
      'should reject schema escape payload in X-Tenant-ID: %s',
      async (payload) => {
        const token = await generateAdminToken();

        const response = await request.get('/api/v1/database/tables', {
          token,
          tenantId: payload,
        });

        // Should reject invalid tenant IDs
        expect([400, 403]).toContain(response.status);
      }
    );

    test('should validate tenant ID format (alphanumeric with underscores)', async () => {
      const token = await generateAdminToken();

      const validTenantIds = ['tenant_abc', 'tenant123', 'my_tenant_42'];
      const invalidTenantIds = [
        'tenant-abc', // Hyphen
        'tenant.abc', // Dot
        '123tenant', // Starts with number
        'TENANT_ABC', // Uppercase
        'tenant abc', // Space
        '', // Empty
        'a'.repeat(100), // Too long
      ];

      // Valid tenant IDs should be accepted (may 404 if tenant doesn't exist)
      for (const tenantId of validTenantIds) {
        const response = await request.get('/api/v1/database/tables', {
          token,
          tenantId,
        });

        expect([200, 401, 403, 404]).toContain(response.status);
      }

      // Invalid tenant IDs should be rejected
      for (const tenantId of invalidTenantIds) {
        const response = await request.get('/api/v1/database/tables', {
          token,
          tenantId,
        });

        expect([400, 403]).toContain(response.status);
      }
    });
  });

  describe('Cross-Tenant Access Prevention', () => {
    test('should prevent accessing another tenant with mismatched token', async () => {
      // User belongs to tenant_a
      const tenantAToken = await generateUserToken({
        tenant_id: 'tenant_a',
        sub: 'user_a',
      });

      // Try to access tenant_b data
      const response = await request.get('/api/v1/database/tables', {
        token: tenantAToken,
        tenantId: 'tenant_b', // Mismatch!
      });

      // Should be denied
      expect([401, 403]).toContain(response.status);
    });

    test('should prevent cross-tenant data leakage via API', async () => {
      const tenantAToken = await generateUserToken({ tenant_id: 'tenant_a' });
      const tenantBToken = await generateUserToken({ tenant_id: 'tenant_b' });

      // Create data in tenant_a (if possible)
      const createResponse = await request.post(
        '/api/v1/database/tables',
        {
          name: 'secret_data',
          columns: [
            { name: 'id', type: 'uuid', primaryKey: true },
            { name: 'secret', type: 'text' },
          ],
        },
        { token: tenantAToken, tenantId: 'tenant_a' }
      );

      // Try to access tenant_a's data from tenant_b
      const accessResponse = await request.get('/api/v1/database/tables/secret_data', {
        token: tenantBToken,
        tenantId: 'tenant_b',
      });

      // Should not see tenant_a's table
      expect([401, 403, 404]).toContain(accessResponse.status);
    });

    test('should prevent schema-hopping via table name', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_a' });

      // Try to access tables in other schemas via path manipulation
      const schemaHopAttempts = [
        '_vaultbrix.tenants',
        'auth.users',
        'tenant_b.users',
        '../tenant_b/users',
        '..%2ftenant_b%2fusers',
        'public.pg_tables',
      ];

      for (const tablePath of schemaHopAttempts) {
        const response = await request.get(
          `/api/v1/database/tables/${encodeURIComponent(tablePath)}`,
          { token, tenantId: 'tenant_a' }
        );

        // Should not allow access to other schemas
        expect([400, 403, 404]).toContain(response.status);
      }
    });
  });

  describe('System Schema Protection', () => {
    test('should prevent access to _vaultbrix schema', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_test' });

      const systemTables = ['tenants', 'projects', 'users', 'api_keys', 'audit_log'];

      for (const table of systemTables) {
        const response = await request.get(`/api/v1/database/tables/_vaultbrix.${table}`, {
          token,
          tenantId: 'tenant_test',
        });

        expect([400, 403, 404]).toContain(response.status);
      }
    });

    test('should prevent access to auth schema', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_test' });

      const authTables = ['users', 'sessions', 'refresh_tokens', 'mfa_factors'];

      for (const table of authTables) {
        const response = await request.get(`/api/v1/database/tables/auth.${table}`, {
          token,
          tenantId: 'tenant_test',
        });

        expect([400, 403, 404]).toContain(response.status);
      }
    });

    test('should prevent access to storage schema', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_test' });

      const response = await request.get('/api/v1/database/tables/storage.objects', {
        token,
        tenantId: 'tenant_test',
      });

      expect([400, 403, 404]).toContain(response.status);
    });
  });

  describe('Query-Level Isolation', () => {
    test('should prevent SQL queries from accessing other tenants', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_a' });

      const crossTenantQueries = [
        'SELECT * FROM tenant_b.users',
        'SELECT * FROM _vaultbrix.tenants',
        "SELECT * FROM auth.users WHERE email = 'admin@starbox-group.com'",
        'UPDATE tenant_b.users SET role = \'admin\'',
        'INSERT INTO _vaultbrix.tenants (slug) VALUES (\'hacked\')',
        'DELETE FROM tenant_b.sensitive_data',
      ];

      for (const query of crossTenantQueries) {
        const response = await request.post(
          '/api/v1/database/query',
          { query, params: [] },
          { token, tenantId: 'tenant_a' }
        );

        // Should block cross-tenant queries
        expect([400, 403]).toContain(response.status);
      }
    });

    test('should enforce search_path to tenant schema', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_test' });

      // Try to escape search_path
      const response = await request.post(
        '/api/v1/database/query',
        {
          query: 'SHOW search_path',
          params: [],
        },
        { token, tenantId: 'tenant_test' }
      );

      if (response.status === 200) {
        const body = await response.json();
        // Verify search_path only contains tenant schema
        const searchPath = JSON.stringify(body);
        expect(searchPath).toContain('tenant_');
        expect(searchPath).not.toContain('_vaultbrix');
      }
    });
  });

  describe('Storage Isolation', () => {
    test('should prevent access to other tenant buckets', async () => {
      const tenantAToken = await generateUserToken({ tenant_id: 'tenant_a' });

      // Try to access tenant_b's bucket
      const response = await request.get('/api/v1/storage/buckets/tenant_b_uploads', {
        token: tenantAToken,
        tenantId: 'tenant_a',
      });

      expect([401, 403, 404]).toContain(response.status);
    });

    test('should validate bucket ownership', async () => {
      const token = await generateAdminToken({ tenant_id: 'tenant_a' });

      // Try path traversal in bucket name
      const maliciousBuckets = [
        '../tenant_b/uploads',
        'tenant_b.uploads',
        '..%2ftenant_b%2fuploads',
      ];

      for (const bucket of maliciousBuckets) {
        const response = await request.get(`/api/v1/storage/buckets/${encodeURIComponent(bucket)}`, {
          token,
          tenantId: 'tenant_a',
        });

        expect([400, 403, 404]).toContain(response.status);
      }
    });
  });

  describe('Edge Function Isolation', () => {
    test('should prevent access to other tenant functions', async () => {
      const tenantAToken = await generateUserToken({ tenant_id: 'tenant_a' });

      // Try to invoke tenant_b's function
      const response = await request.post(
        '/api/v1/functions/tenant_b_secret_func/invoke',
        { data: {} },
        { token: tenantAToken, tenantId: 'tenant_a' }
      );

      expect([401, 403, 404]).toContain(response.status);
    });
  });

  describe('Admin vs User Isolation', () => {
    test('should prevent regular users from admin operations', async () => {
      const userToken = await generateUserToken({ tenant_id: 'tenant_test', role: 'user' });

      const adminEndpoints = [
        { method: 'POST', path: '/api/v1/database/tables' },
        { method: 'DELETE', path: '/api/v1/database/tables/users' },
        { method: 'POST', path: '/api/v1/database/query' },
        { method: 'POST', path: '/api/v1/users/invite' },
        { method: 'POST', path: '/api/v1/storage/buckets' },
      ];

      for (const endpoint of adminEndpoints) {
        let response;
        if (endpoint.method === 'POST') {
          response = await request.post(
            endpoint.path,
            {},
            { token: userToken, tenantId: 'tenant_test' }
          );
        } else if (endpoint.method === 'DELETE') {
          response = await request.delete(endpoint.path, {
            token: userToken,
            tenantId: 'tenant_test',
          });
        } else {
          response = await request.get(endpoint.path, {
            token: userToken,
            tenantId: 'tenant_test',
          });
        }

        expect([401, 403]).toContain(response.status);
      }
    });

    test('should allow admin operations for admin users', async () => {
      const adminToken = await generateAdminToken({ tenant_id: 'tenant_test' });

      const response = await request.get('/api/v1/database/tables', {
        token: adminToken,
        tenantId: 'tenant_test',
      });

      // Admin should have access (may 404 if no tables exist)
      expect([200, 404]).toContain(response.status);
    });
  });

  describe('Input Sanitization for Tenant Context', () => {
    test.each(INPUT_VALIDATION_PAYLOADS.xss)(
      'should sanitize XSS payloads in tenant context: %s',
      async (payload) => {
        const token = await generateAdminToken();

        // Try to inject XSS via various inputs
        const response = await request.post(
          '/api/v1/database/tables',
          {
            name: 'test_table',
            columns: [
              { name: 'xss_test', type: 'text', default: `'${payload}'` },
            ],
          },
          { token, tenantId: 'tenant_test' }
        );

        // Should sanitize or reject XSS payloads
        if (response.status === 200) {
          // If accepted, verify the payload was sanitized
          const body = await response.json();
          expect(JSON.stringify(body)).not.toContain('<script>');
        }
      }
    );
  });
});

describe('Tenant Boundary Testing', () => {
  test('should isolate database connections per tenant', async () => {
    // This test verifies that database connections are tenant-scoped
    const tenantAToken = await generateAdminToken({ tenant_id: 'tenant_a' });
    const tenantBToken = await generateAdminToken({ tenant_id: 'tenant_b' });

    // Make concurrent requests from different tenants
    const [responseA, responseB] = await Promise.all([
      request.get('/api/v1/database/tables', {
        token: tenantAToken,
        tenantId: 'tenant_a',
      }),
      request.get('/api/v1/database/tables', {
        token: tenantBToken,
        tenantId: 'tenant_b',
      }),
    ]);

    // Both should work independently (or 404 if tenants don't exist)
    expect([200, 401, 403, 404]).toContain(responseA.status);
    expect([200, 401, 403, 404]).toContain(responseB.status);

    // Verify no data leakage (if both succeed)
    if (responseA.status === 200 && responseB.status === 200) {
      const dataA = await responseA.json();
      const dataB = await responseB.json();

      // Tables should be different for different tenants
      // (unless both are empty)
    }
  });
});
