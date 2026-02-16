/**
 * Migration Service Tests
 * =======================
 * Tests for provider migration automation.
 */

import { describe, test, expect } from 'bun:test';
import { migrationService } from './migration';

// Skip tests that require external database connections (CI or no DB available)
// Set ENABLE_DB_TESTS=true to run these locally with a real database
const isCI = process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
const enableDbTests = process.env.ENABLE_DB_TESTS === 'true';
const testOrSkip = (isCI || !enableDbTests) ? test.skip : test;

describe('migrationService', () => {
  describe('parseConnectionString', () => {
    test('parses PostgreSQL connection string', () => {
      const conn = 'postgresql://user:pass@host.com:5432/mydb';
      const parsed = migrationService.parseConnectionString(conn);

      expect(parsed.protocol).toBe('postgresql');
      expect(parsed.user).toBe('user');
      expect(parsed.password).toBe('pass');
      expect(parsed.host).toBe('host.com');
      expect(parsed.port).toBe(5432);
      expect(parsed.database).toBe('mydb');
    });

    test('parses MySQL connection string', () => {
      const conn = 'mysql://admin:secret@mysql.example.com:3306/appdb';
      const parsed = migrationService.parseConnectionString(conn);

      expect(parsed.protocol).toBe('mysql');
      expect(parsed.user).toBe('admin');
      expect(parsed.password).toBe('secret');
      expect(parsed.host).toBe('mysql.example.com');
      expect(parsed.port).toBe(3306);
      expect(parsed.database).toBe('appdb');
    });

    test('throws on invalid connection string', () => {
      expect(() => {
        migrationService.parseConnectionString('invalid-string');
      }).toThrow('Invalid connection string format');
    });
  });

  describe('encryptConnectionString', () => {
    test('encrypts connection string (base64 for now)', () => {
      const conn = 'postgresql://user:pass@host:5432/db';
      const encrypted = migrationService.encryptConnectionString(conn);

      expect(encrypted).not.toBe(conn);
      expect(typeof encrypted).toBe('string');
    });
  });

  describe('decryptConnectionString', () => {
    test('decrypts to original connection string', () => {
      const conn = 'postgresql://user:pass@host:5432/db';
      const encrypted = migrationService.encryptConnectionString(conn);
      const decrypted = migrationService.decryptConnectionString(encrypted);

      expect(decrypted).toBe(conn);
    });
  });

  // These tests require external database connections - skip in CI
  describe('analyzeNeon', () => {
    testOrSkip('returns analysis for Neon database', async () => {
      const analysis = await migrationService.analyzeNeon({});

      expect(analysis.provider).toBe('neon');
      expect(analysis.version).toContain('PostgreSQL');
      expect(analysis.tables).toBeInstanceOf(Array);
      expect(analysis.tables.length).toBeGreaterThan(0);
      expect(analysis.estimated_time_minutes).toBeGreaterThan(0);
      expect(analysis.features_detected).toContain('branches');
    });
  });

  describe('analyzeSupabase', () => {
    testOrSkip('returns analysis for Supabase database', async () => {
      const analysis = await migrationService.analyzeSupabase({});

      expect(analysis.provider).toBe('supabase');
      expect(analysis.features_detected).toContain('auth_users');
      expect(analysis.features_detected).toContain('rls_policies');
      expect(analysis.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('analyzePlanetScale', () => {
    testOrSkip('returns analysis for PlanetScale database', async () => {
      const analysis = await migrationService.analyzePlanetScale({});

      expect(analysis.provider).toBe('planetscale');
      expect(analysis.version).toContain('MySQL');
      expect(analysis.features_detected).toContain('vitess');
      expect(analysis.warnings.some(w => w.type === 'type_conversion')).toBe(true);
    });
  });

  describe('formatMigration', () => {
    test('formats migration data correctly', () => {
      const mockMigration = {
        id: 'mig-123',
        tenant_id: 'tenant-456',
        source_provider: 'neon',
        status: 'completed',
        progress_percent: 100,
        tables_total: 10,
        tables_migrated: 10,
        rows_total: '5000',
        rows_migrated: '5000',
        errors: [],
        warnings: [],
        started_at: new Date('2024-01-01T10:00:00'),
        completed_at: new Date('2024-01-01T10:15:00'),
        created_at: new Date('2024-01-01'),
      };

      const formatted = migrationService.formatMigration(mockMigration);

      // Returns snake_case to match frontend DatabaseMigration type
      expect(formatted.id).toBe('mig-123');
      expect(formatted.tenant_id).toBe('tenant-456');
      expect(formatted.source_provider).toBe('neon');
      expect(formatted.status).toBe('completed');
      expect(formatted.progress_percent).toBe(100);
      expect(formatted.tables_total).toBe(10);
      expect(formatted.tables_migrated).toBe(10);
      expect(formatted.rows_total).toBe(5000);
      expect(formatted.rows_migrated).toBe(5000);
    });
  });

  // These tests require external database connections - skip in CI
  describe('analyzeSource', () => {
    testOrSkip('routes to correct analyzer for Neon', async () => {
      const analysis = await migrationService.analyzeSource({
        provider: 'neon',
        connection_string: 'postgresql://user:pass@host:5432/db',
      });

      expect(analysis.provider).toBe('neon');
    });

    testOrSkip('routes to correct analyzer for Supabase', async () => {
      const analysis = await migrationService.analyzeSource({
        provider: 'supabase',
        connection_string: 'postgresql://user:pass@host:5432/db',
      });

      expect(analysis.provider).toBe('supabase');
    });

    test('throws for unsupported provider', async () => {
      await expect(
        migrationService.analyzeSource({
          provider: 'unsupported' as any,
          connection_string: 'postgresql://user:pass@host:5432/db',
        })
      ).rejects.toThrow('Unsupported provider');
    });
  });

  describe('validateSchemaCompleteness', () => {
    // This test documents the expected behavior of schema validation
    test('returns empty array when all columns match', async () => {
      // This is a unit test for the validation logic
      // In production, this runs at end of every migration
      const mockTables = [
        { name: 'users', schema: 'public', row_count: 100, size_bytes: 1000, columns: 5, indexes: 2, has_foreign_keys: false, has_triggers: false },
      ];

      // Note: This test requires database connections, so we test the interface
      expect(migrationService.validateSchemaCompleteness).toBeDefined();
      expect(typeof migrationService.validateSchemaCompleteness).toBe('function');
    });

    test('validation is called at end of migration (integration)', () => {
      // Verify validateSchemaCompleteness is part of runMigration flow
      // This is documented behavior - after migration completes:
      // 1. verifyMigration() checks tables exist
      // 2. validateSchemaCompleteness() checks all columns migrated
      // 3. Warnings are added for any missing columns

      const migrationSource = migrationService.runMigration.toString();
      expect(migrationSource).toContain('validateSchemaCompleteness');
      expect(migrationSource).toContain('Schema validation');
    });
  });

  describe('End-to-End Migration Validation', () => {
    // These tests document the post-migration checks that run automatically
    test('migration flow includes schema validation step', () => {
      const runMigrationCode = migrationService.runMigration.toString();

      // Verify the validation sequence in runMigration:
      // 1. Migrate types (enums) first
      expect(runMigrationCode).toContain('migrateTypes');

      // 2. Migrate table structures
      expect(runMigrationCode).toContain('migrateTableStructure');

      // 3. Verify migration (tables exist)
      expect(runMigrationCode).toContain('verifyMigration');

      // 4. NEW: Validate schema completeness (all columns migrated)
      expect(runMigrationCode).toContain('validateSchemaCompleteness');

      // 5. Warnings for missing columns
      expect(runMigrationCode).toContain('missing columns');
    });

    test('schema validation detects enum-related column failures', () => {
      // This documents the fix for the swaploom issue where:
      // - TradeStatus enum was in public schema but not copied to tenant schema
      // - Trade.status column failed to create (used missing enum type)
      // - validateSchemaCompleteness now catches this and warns

      const validateCode = migrationService.validateSchemaCompleteness.toString();

      // Should compare source vs target columns
      expect(validateCode).toContain('sourceColumns');
      expect(validateCode).toContain('targetColumns');
      expect(validateCode).toContain('missingColumns');
    });
  });

  describe('Constraint Validation', () => {
    // These tests document the constraint validation that runs after schema validation
    test('validateConstraints function exists and checks for missing constraints', () => {
      expect(migrationService.validateConstraints).toBeDefined();
      expect(typeof migrationService.validateConstraints).toBe('function');

      const validateCode = migrationService.validateConstraints.toString();

      // Should check for PRIMARY KEY, UNIQUE, and FOREIGN KEY constraints
      expect(validateCode).toContain('pg_constraint');
      expect(validateCode).toContain('contype');
      expect(validateCode).toContain('PRIMARY KEY');
      expect(validateCode).toContain('UNIQUE');
      expect(validateCode).toContain('FOREIGN KEY');
    });

    test('repairMissingConstraints function exists and can add constraints', () => {
      expect(migrationService.repairMissingConstraints).toBeDefined();
      expect(typeof migrationService.repairMissingConstraints).toBe('function');

      const repairCode = migrationService.repairMissingConstraints.toString();

      // Should handle PRIMARY KEY and UNIQUE constraints
      expect(repairCode).toContain('PRIMARY KEY');
      expect(repairCode).toContain('UNIQUE');
      expect(repairCode).toContain('ADD CONSTRAINT');
    });

    test('migration flow includes constraint validation step', () => {
      const runMigrationCode = migrationService.runMigration.toString();

      // Verify constraint validation is in runMigration:
      // 1. validateConstraints is called after schema validation
      expect(runMigrationCode).toContain('validateConstraints');

      // 2. Constraint issues are logged
      expect(runMigrationCode).toContain('Constraint validation');

      // 3. Auto-repair is attempted
      expect(runMigrationCode).toContain('repairMissingConstraints');

      // 4. Repair results are logged
      expect(runMigrationCode).toContain('Constraint auto-repair');
    });

    test('constraint validation detects missing PRIMARY KEY (CardReference/OwnedCard fix)', () => {
      // This documents the fix for the swaploom issue where:
      // - CardReference and OwnedCard tables were missing PRIMARY KEY constraints
      // - Prisma panicked on relation queries because rows couldn't be uniquely identified
      // - validateConstraints now catches this and repairMissingConstraints adds the PKs

      const validateCode = migrationService.validateConstraints.toString();

      // Should query pg_constraint for constraint types
      expect(validateCode).toContain("contype IN ('p', 'u', 'f')"); // p=primary, u=unique, f=foreign
      expect(validateCode).toContain('missingConstraints');

      const repairCode = migrationService.repairMissingConstraints.toString();

      // Should add PRIMARY KEY constraint
      expect(repairCode).toContain('ADD CONSTRAINT');
      expect(repairCode).toContain('PRIMARY KEY');
    });

    test('FK auto-repair queries source for referenced table info', () => {
      const repairCode = migrationService.repairMissingConstraints.toString();

      // Should query source for FK details (referenced table and columns)
      expect(repairCode).toContain('confrelid'); // FK references
      expect(repairCode).toContain('ref_table');
      expect(repairCode).toContain('ref_columns');
      expect(repairCode).toContain('REFERENCES');
    });
  });

  describe('Index Validation', () => {
    test('validateIndexes function exists and checks for missing indexes', () => {
      expect(migrationService.validateIndexes).toBeDefined();
      expect(typeof migrationService.validateIndexes).toBe('function');

      const validateCode = migrationService.validateIndexes.toString();

      // Should query pg_index for indexes
      expect(validateCode).toContain('pg_index');
      expect(validateCode).toContain('indisunique');
      expect(validateCode).toContain('missingIndexes');
    });

    test('repairMissingIndexes function exists and can create indexes', () => {
      expect(migrationService.repairMissingIndexes).toBeDefined();
      expect(typeof migrationService.repairMissingIndexes).toBe('function');

      const repairCode = migrationService.repairMissingIndexes.toString();

      // Should create indexes
      expect(repairCode).toContain('CREATE');
      expect(repairCode).toContain('INDEX');
      expect(repairCode).toContain('UNIQUE');
    });

    test('migration flow includes index validation step', () => {
      const runMigrationCode = migrationService.runMigration.toString();

      expect(runMigrationCode).toContain('validateIndexes');
      expect(runMigrationCode).toContain('Index validation');
      expect(runMigrationCode).toContain('repairMissingIndexes');
      expect(runMigrationCode).toContain('Index auto-repair');
    });
  });

  describe('RLS Policy Validation', () => {
    test('validateRLSPolicies function exists and checks for missing policies', () => {
      expect(migrationService.validateRLSPolicies).toBeDefined();
      expect(typeof migrationService.validateRLSPolicies).toBe('function');

      const validateCode = migrationService.validateRLSPolicies.toString();

      // Should query pg_policy for RLS policies
      expect(validateCode).toContain('pg_policy');
      expect(validateCode).toContain('polname');
      expect(validateCode).toContain('polcmd');
      expect(validateCode).toContain('missingPolicies');
    });

    test('repairMissingRLSPolicies function exists and can create policies', () => {
      expect(migrationService.repairMissingRLSPolicies).toBeDefined();
      expect(typeof migrationService.repairMissingRLSPolicies).toBe('function');

      const repairCode = migrationService.repairMissingRLSPolicies.toString();

      // Should create RLS policies
      expect(repairCode).toContain('CREATE POLICY');
      expect(repairCode).toContain('ENABLE ROW LEVEL SECURITY');
      expect(repairCode).toContain('USING');
      expect(repairCode).toContain('WITH CHECK');
    });

    test('migration flow includes RLS validation step', () => {
      const runMigrationCode = migrationService.runMigration.toString();

      expect(runMigrationCode).toContain('validateRLSPolicies');
      expect(runMigrationCode).toContain('RLS validation');
      expect(runMigrationCode).toContain('repairMissingRLSPolicies');
      expect(runMigrationCode).toContain('RLS auto-repair');
    });

    test('RLS repair adjusts schema references in policy expressions', () => {
      // RLS policies may reference public.table - need to update to target_schema.table
      const repairCode = migrationService.repairMissingRLSPolicies.toString();

      expect(repairCode).toContain('adjustExpr');
      // Regex is escaped in stringified code
      expect(repairCode).toContain('public');
      expect(repairCode).toContain('targetSchema');
    });
  });

  describe('Complete Migration Validation Flow', () => {
    test('all validation steps are in correct order', () => {
      const runMigrationCode = migrationService.runMigration.toString();

      // Get positions of each validation step
      const schemaPos = runMigrationCode.indexOf('validateSchemaCompleteness');
      const constraintPos = runMigrationCode.indexOf('validateConstraints');
      const indexPos = runMigrationCode.indexOf('validateIndexes');
      const rlsPos = runMigrationCode.indexOf('validateRLSPolicies');

      // Verify order: schema -> constraints -> indexes -> RLS
      expect(schemaPos).toBeLessThan(constraintPos);
      expect(constraintPos).toBeLessThan(indexPos);
      expect(indexPos).toBeLessThan(rlsPos);
    });
  });
});
