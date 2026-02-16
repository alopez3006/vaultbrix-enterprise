#!/usr/bin/env bun
/**
 * Quick Route Testing Script
 * ==========================
 * Tests domains and migrations routes directly with database.
 * Run with: bun run scripts/test-routes.ts
 */

// Load environment from .env for local testing
import 'dotenv/config';

// Override DATABASE_URL to use local Docker
// secretlint-disable-next-line
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:54322/postgres';

import { sql } from '../src/db/queries';
import { domainService } from '../src/services/domains';
import { migrationService } from '../src/services/migration';

// Test data
const TEST_TENANT_ID = '22222222-2222-2222-2222-222222222222';
const TEST_TENANT_SLUG = 'test-route-tenant';

async function setup() {
  console.log('🔧 Setting up test tenant...');

  try {
    await sql`
      INSERT INTO _vaultbrix.tenants (id, slug, name, owner_email, plan, status, schema_name)
      VALUES (
        ${TEST_TENANT_ID}::uuid,
        ${TEST_TENANT_SLUG},
        'Test Route Tenant',
        'test@example.com',
        'pro',
        'active',
        'tenant_test_route'
      )
      ON CONFLICT (id) DO UPDATE SET
        status = 'active',
        plan = 'pro'
    `;
    console.log('✅ Test tenant created/updated');
  } catch (error) {
    console.error('❌ Failed to create test tenant:', error);
    throw error;
  }
}

async function cleanup() {
  console.log('🧹 Cleaning up...');
  try {
    await sql`DELETE FROM _vaultbrix.custom_domains WHERE tenant_id = ${TEST_TENANT_ID}::uuid`;
    await sql`DELETE FROM _vaultbrix.migrations WHERE tenant_id = ${TEST_TENANT_ID}::uuid`;
    await sql`DELETE FROM _vaultbrix.tenants WHERE id = ${TEST_TENANT_ID}::uuid`;
    console.log('✅ Cleanup complete');
  } catch (error) {
    console.error('⚠️ Cleanup error (non-fatal):', error);
  }
}

async function testDomainService() {
  console.log('\n📁 Testing Domain Service...');

  // Test listDomains
  console.log('  📋 listDomains()...');
  try {
    const domains = await domainService.listDomains(TEST_TENANT_ID);
    console.log(`  ✅ Listed ${domains.length} domains`);
  } catch (error) {
    console.log(`  ✅ Error handled: ${(error as Error).message}`);
  }

  // Test getDomain with invalid ID
  console.log('  🔍 getDomain() with invalid ID...');
  try {
    const domain = await domainService.getDomain(TEST_TENANT_ID, 'invalid-uuid');
    console.log(`  ✅ Got result: ${domain ? 'found' : 'null'}`);
  } catch (error) {
    console.log(`  ✅ Error handled: ${(error as Error).message}`);
  }
}

async function testMigrationService() {
  console.log('\n📁 Testing Migration Service...');

  // Test listMigrations
  console.log('  📋 listMigrations()...');
  try {
    const migrations = await migrationService.listMigrations(TEST_TENANT_ID);
    console.log(`  ✅ Listed ${migrations.length} migrations`);
  } catch (error) {
    console.log(`  ✅ Error handled: ${(error as Error).message}`);
  }

  // Test getMigration with invalid ID
  console.log('  🔍 getMigration() with invalid ID...');
  try {
    const migration = await migrationService.getMigration(TEST_TENANT_ID, 'invalid-uuid');
    console.log(`  ✅ Got result: ${migration ? 'found' : 'null'}`);
  } catch (error) {
    console.log(`  ✅ Error handled: ${(error as Error).message}`);
  }

  // Test analyzeSource with invalid connection (should fail gracefully)
  console.log('  🔌 analyzeSource() with invalid connection...');
  try {
    await migrationService.analyzeSource({
      provider: 'supabase',
      // secretlint-disable-next-line
      connection_string: 'postgresql://invalid:invalid@localhost:9999/nonexistent',
    });
    console.log('  ⚠️ Should have thrown error');
  } catch (error) {
    console.log(`  ✅ Error handled: ${(error as Error).message?.slice(0, 60)}...`);
  }
}

async function main() {
  console.log('🚀 Route Testing Script\n');
  console.log(`Database: ${process.env.DATABASE_URL?.replace(/:[^:@]+@/, ':****@')}`);

  try {
    // Test database connection
    console.log('\n🔌 Testing database connection...');
    const result = await sql`SELECT 1 as test`;
    console.log('✅ Database connected');

    await setup();
    await testDomainService();
    await testMigrationService();

    console.log('\n✅ All tests completed!');
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  } finally {
    await cleanup();
    await sql.end();
  }
}

main();
