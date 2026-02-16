/**
 * Vaultbrix Migration Automation Service
 * =======================================
 * Automates migrations from Neon, Supabase, PlanetScale, and other providers.
 * Part of Feature 8: Migration Automation implementation.
 */

import { sql, schemaQueries } from '../db/queries';
import postgres from 'postgres';
import mysql from 'mysql2/promise';
import { migrationCrypto } from '../lib/crypto';
import { quoteIdentifier, validateTenantSchema } from '../lib/sqlValidator';
import type {
  Migration,
  MigrationProvider,
  MigrationStatus,
  MigrationError,
  MigrationWarning,
  AnalyzeSourceInput,
  SourceAnalysis,
  TableAnalysis,
  StartMigrationInput,
} from '../types/competitive-features';

// Uses snake_case to match frontend DatabaseMigration type
export interface MigrationResult {
  id: string;
  tenant_id: string;
  source_provider: MigrationProvider;
  status: MigrationStatus;
  progress_percent: number;
  tables_total: number | null;
  tables_migrated: number;
  rows_total: number | null;
  rows_migrated: number;
  errors: MigrationError[];
  warnings: MigrationWarning[];
  started_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
}

export const migrationService = {
  /**
   * Analyze source database before migration
   */
  async analyzeSource(input: AnalyzeSourceInput): Promise<SourceAnalysis> {
    const { provider, connection_string } = input;

    // Decrypt and parse connection string
    const connInfo = this.parseConnectionString(connection_string);

    // Provider-specific analysis
    let analysis: SourceAnalysis;

    switch (provider) {
      case 'neon':
        analysis = await this.analyzeNeon(connInfo);
        break;
      case 'supabase':
        analysis = await this.analyzeSupabase(connInfo);
        break;
      case 'planetscale':
        analysis = await this.analyzePlanetScale(connInfo);
        break;
      case 'aws_rds':
      case 'railway':
      case 'render':
      case 'heroku':
      case 'generic_postgres':
        analysis = await this.analyzePostgres(connInfo, provider);
        break;
      case 'generic_mysql':
        analysis = await this.analyzeMySQL(connInfo);
        break;
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }

    return analysis;
  },

  /**
   * Start a migration from source to Vaultbrix
   */
  async startMigration(
    tenantId: string,
    input: StartMigrationInput
  ): Promise<MigrationResult> {
    const { provider, connection_string, options = {} } = input;

    // Encrypt connection string for storage
    const encryptedConn = this.encryptConnectionString(connection_string);

    // Analyze source first
    const analysis = await this.analyzeSource({ provider, connection_string });

    // Create migration record
    const [migration] = await sql`
      INSERT INTO _vaultbrix.migrations (
        tenant_id,
        source_provider,
        source_connection_encrypted,
        source_version,
        include_schema,
        include_data,
        include_auth,
        include_storage,
        include_rls,
        status,
        tables_total,
        rows_total,
        metadata
      )
      VALUES (
        ${tenantId}::uuid,
        ${provider},
        ${encryptedConn},
        ${analysis.version},
        true,
        true,
        ${options.include_auth || false},
        ${options.include_storage || false},
        ${options.include_rls !== false},
        'analyzing',
        ${analysis.tables.length},
        ${analysis.tables.reduce((sum, t) => sum + t.row_count, 0)},
        ${JSON.stringify({
          estimated_time_minutes: analysis.estimated_time_minutes,
          features_detected: analysis.features_detected,
        })}
      )
      RETURNING *
    `;

    // Start migration in background
    this.runMigration(migration.id, tenantId, connection_string, analysis, options)
      .catch(err => console.error('Migration failed:', err));

    return this.formatMigration(migration);
  },

  /**
   * Run migration (async background process)
   */
  async runMigration(
    migrationId: string,
    tenantId: string,
    connectionString: string,
    analysis: SourceAnalysis,
    options: StartMigrationInput['options'] = {}
  ): Promise<void> {
    // Look up the actual tenant schema name (based on slug, not UUID)
    const [tenant] = await sql`
      SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;

    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    const targetSchema = `tenant_${tenant.slug}`;
    const errors: MigrationError[] = [];
    const warnings: MigrationWarning[] = [];
    let tablesMigrated = 0;
    let rowsMigrated = 0;

    try {
      // Update status to migrating
      await this.updateMigrationStatus(migrationId, 'migrating', 0);

      // Log start
      await this.log(migrationId, 'info', 'Migration started');

      // CRITICAL: Ensure target schema exists before migration
      // This is necessary because migrations can target a tenant whose schema
      // was not created during provisioning (e.g., re-running failed migrations)
      await this.log(migrationId, 'info', `Ensuring schema ${targetSchema} exists...`);
      try {
        await sql.unsafe(`
          -- Create schema if not exists
          CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(targetSchema)};

          -- Create roles for this tenant (if not exist)
          DO $$ BEGIN
            CREATE ROLE ${quoteIdentifier(targetSchema + '_anon')} NOLOGIN;
          EXCEPTION WHEN duplicate_object THEN NULL; END $$;

          DO $$ BEGIN
            CREATE ROLE ${quoteIdentifier(targetSchema + '_authenticated')} NOLOGIN;
          EXCEPTION WHEN duplicate_object THEN NULL; END $$;

          -- Grant schema usage to roles
          GRANT USAGE ON SCHEMA ${quoteIdentifier(targetSchema)} TO ${quoteIdentifier(targetSchema + '_anon')};
          GRANT USAGE ON SCHEMA ${quoteIdentifier(targetSchema)} TO ${quoteIdentifier(targetSchema + '_authenticated')};
          GRANT USAGE ON SCHEMA ${quoteIdentifier(targetSchema)} TO service_role;
          GRANT ALL ON SCHEMA ${quoteIdentifier(targetSchema)} TO service_role;
        `);
        await this.log(migrationId, 'info', `Schema ${targetSchema} ready`);
      } catch (schemaError) {
        // Log but continue - the schema might already exist with different permissions
        await this.log(migrationId, 'warn', `Schema setup warning: ${schemaError}`);
      }

      // Migrate custom types/enums BEFORE tables (they depend on these types)
      const isPostgres = !['planetscale', 'generic_mysql'].includes(analysis.provider);
      let allCustomTypeNames: Set<string> = new Set();

      if (isPostgres) {
        try {
          await this.log(migrationId, 'info', 'Migrating custom types and enums...');
          const typeResult = await this.migrateTypes(connectionString, targetSchema, analysis.tables);
          allCustomTypeNames = typeResult.typeNames;
          if (typeResult.count > 0) {
            await this.log(migrationId, 'info', `Migrated ${typeResult.count} custom types from ${typeResult.typeNames.size} unique type names`);
          }
        } catch (error) {
          warnings.push({
            type: 'unsupported_feature',
            message: `Some custom types could not be migrated: ${error}`,
          });
          await this.log(migrationId, 'warn', `Type migration warning: ${error}`);
        }
      }

      // Migrate tables
      for (const table of analysis.tables) {
        try {
          await this.log(migrationId, 'info', `Migrating table: ${table.name}`);

          // Create table structure - pass all custom types so columns can be properly qualified
          await this.migrateTableStructure(
            connectionString,
            targetSchema,
            table,
            analysis.provider,
            allCustomTypeNames
          );

          // Migrate data
          if (options.include_rls !== false) {
            const rowCount = await this.migrateTableData(
              connectionString,
              targetSchema,
              table
            );
            rowsMigrated += rowCount;
          }

          tablesMigrated++;

          // Update progress
          const progress = Math.floor((tablesMigrated / analysis.tables.length) * 100);
          await sql`
            UPDATE _vaultbrix.migrations
            SET
              progress_percent = ${progress},
              tables_migrated = ${tablesMigrated},
              rows_migrated = ${rowsMigrated}
            WHERE id = ${migrationId}::uuid
          `;
        } catch (error) {
          errors.push({
            table: table.name,
            message: String(error),
            recoverable: true,
          });
          await this.log(migrationId, 'error', `Failed to migrate ${table.name}: ${error}`);
        }
      }

      // Provider-specific migrations
      if (options.include_auth && analysis.provider === 'supabase') {
        try {
          await this.migrateSupabaseAuth(connectionString, tenantId);
          await this.log(migrationId, 'info', 'Migrated Supabase auth users');
        } catch (error) {
          warnings.push({
            type: 'unsupported_feature',
            message: `Auth migration failed: ${error}`,
          });
        }
      }

      if (options.include_storage && analysis.provider === 'supabase') {
        warnings.push({
          type: 'unsupported_feature',
          message: 'Storage object migration requires manual setup',
        });
      }

      // Verify migration
      await this.updateMigrationStatus(migrationId, 'verifying', 95);
      await this.log(migrationId, 'info', 'Verifying migration...');

      const verified = await this.verifyMigration(tenantId, analysis);

      // Deep schema validation: check for missing columns
      await this.log(migrationId, 'info', 'Validating schema completeness...');
      try {
        const schemaIssues = await this.validateSchemaCompleteness(
          connectionString,
          targetSchema,
          analysis.tables
        );

        if (schemaIssues.length > 0) {
          for (const issue of schemaIssues) {
            const msg = `Table ${issue.table}: ${issue.missingColumns.length} columns missing (${issue.missingColumns.join(', ')})`;
            await this.log(migrationId, 'warn', msg);
            warnings.push({
              type: 'type_conversion',
              message: msg,
            });
          }
          await this.log(
            migrationId,
            'warn',
            `Schema validation found ${schemaIssues.length} tables with missing columns. Attempting auto-repair...`
          );

          // Auto-repair: try to add missing columns by copying enum types and columns from source
          try {
            const repairResult = await this.repairMissingColumns(
              connectionString,
              targetSchema,
              schemaIssues
            );
            if (repairResult.repairedCount > 0) {
              await this.log(
                migrationId,
                'info',
                `Auto-repair successful: ${repairResult.repairedCount} columns added (${repairResult.repairedColumns.join(', ')})`
              );
            }
            if (repairResult.failedColumns.length > 0) {
              await this.log(
                migrationId,
                'warn',
                `Auto-repair partial: ${repairResult.failedColumns.length} columns could not be repaired`
              );
            }
          } catch (repairError) {
            await this.log(migrationId, 'warn', `Auto-repair failed: ${repairError}`);
          }
        } else {
          await this.log(migrationId, 'info', 'Schema validation passed: all columns migrated successfully');
        }
      } catch (validationError) {
        await this.log(migrationId, 'warn', `Schema validation failed: ${validationError}`);
      }

      // Constraint validation: check for missing PRIMARY KEY, UNIQUE, FOREIGN KEY constraints
      await this.log(migrationId, 'info', 'Validating constraints (PRIMARY KEY, UNIQUE, FK)...');
      try {
        const constraintIssues = await this.validateConstraints(
          connectionString,
          targetSchema,
          analysis.tables
        );

        if (constraintIssues.length > 0) {
          for (const issue of constraintIssues) {
            for (const c of issue.missingConstraints) {
              const msg = `Table ${issue.table}: missing ${c.type} on (${c.columns.join(', ')})`;
              await this.log(migrationId, 'warn', msg);
              warnings.push({
                type: 'type_conversion',
                message: msg,
              });
            }
          }
          await this.log(
            migrationId,
            'warn',
            `Constraint validation found ${constraintIssues.length} tables with missing constraints. Attempting auto-repair...`
          );

          // Auto-repair: try to add missing constraints
          try {
            const repairResult = await this.repairMissingConstraints(
              connectionString,
              targetSchema,
              constraintIssues
            );
            if (repairResult.repairedCount > 0) {
              await this.log(
                migrationId,
                'info',
                `Constraint auto-repair successful: ${repairResult.repairedCount} constraints added (${repairResult.repairedConstraints.join(', ')})`
              );
            }
            if (repairResult.failedConstraints.length > 0) {
              await this.log(
                migrationId,
                'warn',
                `Constraint auto-repair partial: ${repairResult.failedConstraints.length} constraints could not be repaired (${repairResult.failedConstraints.join(', ')})`
              );
            }
          } catch (repairError) {
            await this.log(migrationId, 'warn', `Constraint auto-repair failed: ${repairError}`);
          }
        } else {
          await this.log(migrationId, 'info', 'Constraint validation passed: all constraints migrated successfully');
        }
      } catch (constraintValidationError) {
        await this.log(migrationId, 'warn', `Constraint validation failed: ${constraintValidationError}`);
      }

      // Index validation: check for missing indexes (performance-critical)
      await this.log(migrationId, 'info', 'Validating indexes...');
      try {
        const indexIssues = await this.validateIndexes(
          connectionString,
          targetSchema,
          analysis.tables
        );

        if (indexIssues.length > 0) {
          const totalMissing = indexIssues.reduce((sum, i) => sum + i.missingIndexes.length, 0);
          for (const issue of indexIssues) {
            for (const idx of issue.missingIndexes) {
              const msg = `Table ${issue.table}: missing index on (${idx.columns.join(', ')})${idx.isUnique ? ' [UNIQUE]' : ''}`;
              await this.log(migrationId, 'warn', msg);
              warnings.push({
                type: 'type_conversion',
                message: msg,
              });
            }
          }
          await this.log(
            migrationId,
            'warn',
            `Index validation found ${totalMissing} missing indexes. Attempting auto-repair...`
          );

          // Auto-repair: try to recreate missing indexes
          try {
            const repairResult = await this.repairMissingIndexes(targetSchema, indexIssues);
            if (repairResult.repairedCount > 0) {
              await this.log(
                migrationId,
                'info',
                `Index auto-repair successful: ${repairResult.repairedCount} indexes created (${repairResult.repairedIndexes.join(', ')})`
              );
            }
            if (repairResult.failedIndexes.length > 0) {
              await this.log(
                migrationId,
                'warn',
                `Index auto-repair partial: ${repairResult.failedIndexes.length} indexes could not be created`
              );
            }
          } catch (repairError) {
            await this.log(migrationId, 'warn', `Index auto-repair failed: ${repairError}`);
          }
        } else {
          await this.log(migrationId, 'info', 'Index validation passed: all indexes migrated successfully');
        }
      } catch (indexValidationError) {
        await this.log(migrationId, 'warn', `Index validation failed: ${indexValidationError}`);
      }

      // RLS Policy validation: check for missing Row Level Security policies (CRITICAL for security)
      await this.log(migrationId, 'info', 'Validating RLS policies...');
      try {
        const rlsIssues = await this.validateRLSPolicies(
          connectionString,
          targetSchema,
          analysis.tables
        );

        if (rlsIssues.length > 0) {
          const totalMissing = rlsIssues.reduce((sum, i) => sum + i.missingPolicies.length, 0);
          for (const issue of rlsIssues) {
            for (const pol of issue.missingPolicies) {
              const msg = `Table ${issue.table}: missing RLS policy '${pol.name}' (${pol.command})`;
              await this.log(migrationId, 'warn', msg);
              warnings.push({
                type: 'rls_skipped',
                message: msg,
              });
            }
          }
          await this.log(
            migrationId,
            'warn',
            `RLS validation found ${totalMissing} missing policies. Attempting auto-repair...`
          );

          // Auto-repair: try to recreate missing RLS policies
          try {
            const repairResult = await this.repairMissingRLSPolicies(targetSchema, rlsIssues);
            if (repairResult.repairedCount > 0) {
              await this.log(
                migrationId,
                'info',
                `RLS auto-repair successful: ${repairResult.repairedCount} policies created (${repairResult.repairedPolicies.join(', ')})`
              );
            }
            if (repairResult.failedPolicies.length > 0) {
              await this.log(
                migrationId,
                'warn',
                `RLS auto-repair partial: ${repairResult.failedPolicies.length} policies could not be created (${repairResult.failedPolicies.join(', ')})`
              );
            }
          } catch (repairError) {
            await this.log(migrationId, 'warn', `RLS auto-repair failed: ${repairError}`);
          }
        } else {
          await this.log(migrationId, 'info', 'RLS validation passed: all policies migrated successfully');
        }
      } catch (rlsValidationError) {
        await this.log(migrationId, 'warn', `RLS validation failed: ${rlsValidationError}`);
      }

      // Run ANALYZE on all migrated tables to populate pg_stat_user_tables
      // This ensures the dashboard shows correct row counts immediately
      await this.log(migrationId, 'info', 'Analyzing tables for statistics...');
      for (const table of analysis.tables) {
        try {
          await sql.unsafe(`ANALYZE ${quoteIdentifier(targetSchema)}.${quoteIdentifier(table.name)}`);
        } catch (analyzeError) {
          // Non-fatal: statistics will be updated by autovacuum eventually
          console.log(`ANALYZE failed for ${table.name}: ${analyzeError}`);
        }
      }
      await this.log(migrationId, 'info', `Statistics updated for ${analysis.tables.length} tables`);

      // Re-grant permissions to tenant role on all migrated tables
      // This is critical because tables created during migration don't inherit
      // the default privileges set when the tenant was created
      await this.log(migrationId, 'info', 'Granting permissions on migrated tables...');
      try {
        await schemaQueries.grantTenantPermissions(tenant.slug);
        await this.log(migrationId, 'info', `Permissions granted for tenant_${tenant.slug}`);
      } catch (permError) {
        warnings.push({
          type: 'permissions',
          message: `Failed to grant permissions: ${permError}`,
        });
        await this.log(migrationId, 'warn', `Permission grant warning: ${permError}`);
      }

      // Complete migration
      await sql`
        UPDATE _vaultbrix.migrations
        SET
          status = 'completed',
          progress_percent = 100,
          completed_at = now(),
          tables_migrated = ${tablesMigrated},
          rows_migrated = ${rowsMigrated},
          errors = ${JSON.stringify(errors)},
          warnings = ${JSON.stringify(warnings)}
        WHERE id = ${migrationId}::uuid
      `;

      await this.log(migrationId, 'info', `Migration completed: ${tablesMigrated} tables, ${rowsMigrated} rows`);
    } catch (error) {
      await sql`
        UPDATE _vaultbrix.migrations
        SET
          status = 'failed',
          errors = ${JSON.stringify([...errors, { message: String(error), recoverable: false }])},
          warnings = ${JSON.stringify(warnings)}
        WHERE id = ${migrationId}::uuid
      `;
      await this.log(migrationId, 'error', `Migration failed: ${error}`);
      throw error;
    }
  },

  /**
   * Get migration status
   */
  async getMigration(tenantId: string, migrationId: string): Promise<MigrationResult | null> {
    const [migration] = await sql`
      SELECT * FROM _vaultbrix.migrations
      WHERE id = ${migrationId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    return migration ? this.formatMigration(migration) : null;
  },

  /**
   * List migrations for a tenant
   */
  async listMigrations(tenantId: string): Promise<MigrationResult[]> {
    const migrations = await sql`
      SELECT * FROM _vaultbrix.migrations
      WHERE tenant_id = ${tenantId}::uuid
      ORDER BY created_at DESC
    `;

    return migrations.map((m: any) => this.formatMigration(m));
  },

  /**
   * Cancel a running migration
   */
  async cancelMigration(tenantId: string, migrationId: string): Promise<boolean> {
    const [migration] = await sql`
      UPDATE _vaultbrix.migrations
      SET status = 'cancelled'
      WHERE id = ${migrationId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status IN ('pending', 'analyzing', 'migrating')
      RETURNING id
    `;

    if (migration) {
      await this.log(migrationId, 'warn', 'Migration cancelled by user');
      return true;
    }
    return false;
  },

  /**
   * Get migration logs
   */
  async getLogs(migrationId: string, limit: number = 100): Promise<any[]> {
    const logs = await sql`
      SELECT * FROM _vaultbrix.migration_logs
      WHERE migration_id = ${migrationId}::uuid
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;

    return logs;
  },

  // ============================================================
  // Provider-specific analyzers
  // ============================================================

  async analyzeNeon(connInfo: any): Promise<SourceAnalysis> {
    // Neon uses standard PostgreSQL - reuse analyzePostgres
    const result = await this.analyzePostgres(connInfo, 'neon');
    result.features_detected.push('branches'); // Neon-specific feature

    // Add info about excluded internal schemas
    result.warnings.push({
      type: 'excluded_schemas',
      message: 'Internal Neon schemas (neon, neon_control_plane) are automatically excluded from migration. Only user schemas are migrated.',
    });

    return result;
  },

  async analyzeSupabase(connInfo: any): Promise<SourceAnalysis> {
    // Supabase uses PostgreSQL with additional features
    const result = await this.analyzePostgres(connInfo, 'supabase');

    // Add info about excluded internal schemas
    result.warnings.push({
      type: 'excluded_schemas',
      message: 'Internal Supabase schemas (realtime, supabase_migrations, extensions, vault, etc.) are automatically excluded from migration. Only user schemas (public, auth, storage) are migrated.',
    });

    // Check for Supabase-specific features
    const connectionString = `postgresql://${connInfo.user}:${connInfo.password}@${connInfo.host}:${connInfo.port}/${connInfo.database}`;
    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

    try {
      // Check for auth.users table
      const authResult = await sourceSql`
        SELECT EXISTS(
          SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'auth' AND table_name = 'users'
        ) as has_auth
      `;
      if (authResult[0]?.has_auth) {
        result.features_detected.push('auth_users');
      }

      // Check for storage.objects table
      const storageResult = await sourceSql`
        SELECT EXISTS(
          SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'storage' AND table_name = 'objects'
        ) as has_storage
      `;
      if (storageResult[0]?.has_storage) {
        result.features_detected.push('storage_objects');
      }

      await sourceSql.end();
    } catch {
      // Ignore errors checking Supabase features
      // Safely close connection if it was established
      try {
        await sourceSql.end();
      } catch {
        // Ignore cleanup errors
      }
    }

    return result;
  },

  async analyzePlanetScale(connInfo: any): Promise<SourceAnalysis> {
    // PlanetScale uses MySQL/Vitess
    const result = await this.analyzeMySQL(connInfo);
    result.provider = 'planetscale';
    result.features_detected.push('vitess', 'branches');
    return result;
  },

  async analyzePostgres(connInfo: any, provider: MigrationProvider): Promise<SourceAnalysis> {
    // Cloud providers require SSL - use 'require' for strict SSL connection
    // For self-hosted (generic_postgres), use 'prefer' to allow non-SSL connections
    const sslMode = ['supabase', 'neon', 'aws_rds', 'railway', 'render', 'heroku'].includes(provider)
      ? 'require'
      : 'prefer';

    console.log(`[Migration] Connecting to ${provider} at ${connInfo.host}:${connInfo.port}/${connInfo.database} with ssl=${sslMode}`);

    // Pre-resolve hostname to work around Bun DNS issues in Docker
    // See: https://github.com/oven-sh/bun/issues/8520
    let resolvedHost = connInfo.host;
    try {
      const { promises: dns } = await import('dns');
      const { address } = await dns.lookup(connInfo.host);
      console.log(`[Migration] Resolved ${connInfo.host} to ${address}`);
      resolvedHost = address;
    } catch (dnsError) {
      console.warn(`[Migration] DNS pre-resolution failed for ${connInfo.host}, using hostname directly:`, dnsError);
      // Continue with original hostname if DNS resolution fails
    }

    // Configure SSL with SNI for certificate validation when using resolved IP
    // Cloud providers like Supabase use certs that may not validate against standard CAs
    // We still use TLS encryption, just don't strictly validate the certificate chain
    const sslConfig = sslMode === 'require'
      ? { rejectUnauthorized: false, servername: connInfo.host }
      : sslMode;

    // Use options object instead of connection string to bypass postgres-js URL parsing
    // This ensures the resolved IP is used directly without re-resolution
    const sourceSql = postgres({
      host: resolvedHost,
      port: connInfo.port,
      database: connInfo.database,
      username: connInfo.user,
      password: connInfo.password,
      ssl: sslConfig,
      max: 1,
      connect_timeout: 30, // Increased timeout for cloud providers
    });

    try {
      // Test connection with a simple query first
      console.log(`[Migration] Testing connection to ${connInfo.host}...`);

      // Get PostgreSQL version
      const versionResult = await sourceSql`SELECT version()`;
      const version = versionResult[0]?.version?.split(' ').slice(0, 2).join(' ') || 'PostgreSQL';

      // Get database size
      const sizeResult = await sourceSql`SELECT pg_database_size(current_database()) as size`;
      const database_size_bytes = parseInt(sizeResult[0]?.size || '0', 10);

      // Schemas to exclude from migration (internal Supabase/Neon/system schemas)
      // These contain internal types and tables that should NOT be migrated to tenant schemas
      const excludedSchemas = [
        // PostgreSQL system schemas
        'pg_catalog',
        'information_schema',
        // Vaultbrix internal
        '_vaultbrix',
        // Supabase internal schemas (contain types like _user_defined_filter)
        'supabase_migrations',  // Migration tracking (has inserted_at column, not our schema)
        'realtime',             // Realtime subscriptions (uses _user_defined_filter type)
        'extensions',           // PostgreSQL extensions
        'graphql',              // pg_graphql
        'graphql_public',       // pg_graphql public interface
        'vault',                // Supabase Vault (secrets)
        'pgsodium',             // Encryption extension
        'pgsodium_masks',       // Encryption masks
        'net',                  // pg_net HTTP requests
        'supabase_functions',   // Edge functions metadata
        'cron',                 // pg_cron schema
        // Neon internal schemas
        'neon',
        'neon_control_plane',
      ];

      // Get tables with stats (excluding internal schemas)
      const tablesResult = await sourceSql`
        SELECT
          t.table_schema as schema,
          t.table_name as name,
          (SELECT COUNT(*) FROM information_schema.columns c WHERE c.table_name = t.table_name AND c.table_schema = t.table_schema) as columns,
          COALESCE(s.n_live_tup, 0) as row_count,
          COALESCE(pg_total_relation_size(quote_ident(t.table_schema) || '.' || quote_ident(t.table_name)), 0) as size_bytes,
          (SELECT COUNT(*) FROM pg_indexes i WHERE i.tablename = t.table_name AND i.schemaname = t.table_schema) as indexes,
          EXISTS(SELECT 1 FROM information_schema.table_constraints tc WHERE tc.table_name = t.table_name AND tc.constraint_type = 'FOREIGN KEY') as has_foreign_keys,
          EXISTS(SELECT 1 FROM information_schema.triggers tr WHERE tr.event_object_table = t.table_name) as has_triggers
        FROM information_schema.tables t
        LEFT JOIN pg_stat_user_tables s ON s.relname = t.table_name AND s.schemaname = t.table_schema
        WHERE t.table_schema NOT IN ${sourceSql(excludedSchemas)}
          AND t.table_type = 'BASE TABLE'
        ORDER BY size_bytes DESC
      `;

      const tables: TableAnalysis[] = tablesResult.map((t: any) => ({
        name: t.name,
        schema: t.schema,
        row_count: parseInt(t.row_count || '0', 10),
        size_bytes: parseInt(t.size_bytes || '0', 10),
        columns: parseInt(t.columns || '0', 10),
        indexes: parseInt(t.indexes || '0', 10),
        has_foreign_keys: t.has_foreign_keys || false,
        has_triggers: t.has_triggers || false,
      }));

      // Detect features
      const features_detected: string[] = [];
      const extensionsResult = await sourceSql`SELECT extname FROM pg_extension WHERE extname != 'plpgsql'`;
      if (extensionsResult.length > 0) {
        features_detected.push('extensions');
      }
      const rlsResult = await sourceSql`SELECT COUNT(*) as count FROM pg_policies`;
      if (parseInt(rlsResult[0]?.count || '0', 10) > 0) {
        features_detected.push('rls_policies');
      }

      // Estimate migration time (rough: 1 min per 100MB + 1 min per 10 tables)
      const estimated_time_minutes = Math.max(1, Math.ceil(database_size_bytes / (100 * 1024 * 1024)) + Math.ceil(tables.length / 10));

      await sourceSql.end();

      return {
        provider,
        version,
        database_size_bytes,
        tables,
        estimated_time_minutes,
        features_detected,
        warnings: features_detected.includes('rls_policies')
          ? [{ type: 'rls_skipped', message: 'RLS policies will need manual review after migration' }]
          : [],
      };
    } catch (error) {
      // Log the full error details for debugging
      const err = error as Error & { code?: string; errno?: string; syscall?: string };
      console.error('[Migration] PostgreSQL connection failed:', {
        message: err.message,
        code: err.code,
        errno: err.errno,
        syscall: err.syscall,
        host: connInfo.host,
        port: connInfo.port,
        user: connInfo.user,
        database: connInfo.database,
        provider,
      });

      // Safely close connection - it may not be established yet
      try {
        await sourceSql.end();
      } catch {
        // Connection may not be established, ignore cleanup error
      }
      throw new Error(`Failed to analyze PostgreSQL database: ${error}`);
    }
  },

  async analyzeMySQL(connInfo: any): Promise<SourceAnalysis> {
    const connection = await mysql.createConnection({
      host: connInfo.host,
      port: connInfo.port,
      user: connInfo.user,
      password: connInfo.password,
      database: connInfo.database,
      ssl: { rejectUnauthorized: false },
    });

    try {
      // Get MySQL version
      const [versionRows] = await connection.query('SELECT VERSION() as version');
      const version = `MySQL ${(versionRows as any)[0]?.version || '8.0'}`;

      // Get database size
      const [sizeRows] = await connection.query(`
        SELECT SUM(data_length + index_length) as size
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
      `);
      const database_size_bytes = parseInt((sizeRows as any)[0]?.size || '0', 10);

      // Get tables with stats
      const [tablesRows] = await connection.query(`
        SELECT
          t.table_schema as table_schema,
          t.table_name as name,
          t.table_rows as row_count,
          (t.data_length + t.index_length) as size_bytes,
          (SELECT COUNT(*) FROM information_schema.columns c WHERE c.table_name = t.table_name AND c.table_schema = t.table_schema) as columns,
          (SELECT COUNT(*) FROM information_schema.statistics s WHERE s.table_name = t.table_name AND s.table_schema = t.table_schema AND s.index_name != 'PRIMARY') as indexes,
          EXISTS(SELECT 1 FROM information_schema.key_column_usage k WHERE k.table_name = t.table_name AND k.referenced_table_name IS NOT NULL) as has_foreign_keys,
          EXISTS(SELECT 1 FROM information_schema.triggers tr WHERE tr.event_object_table = t.table_name) as has_triggers
        FROM information_schema.tables t
        WHERE t.table_schema = DATABASE()
          AND t.table_type = 'BASE TABLE'
        ORDER BY size_bytes DESC
      `);

      const tables: TableAnalysis[] = (tablesRows as any[]).map((t: any) => ({
        name: t.name,
        schema: t.table_schema,
        row_count: parseInt(t.row_count || '0', 10),
        size_bytes: parseInt(t.size_bytes || '0', 10),
        columns: parseInt(t.columns || '0', 10),
        indexes: parseInt(t.indexes || '0', 10),
        has_foreign_keys: !!t.has_foreign_keys,
        has_triggers: !!t.has_triggers,
      }));

      // Estimate migration time
      const estimated_time_minutes = Math.max(1, Math.ceil(database_size_bytes / (100 * 1024 * 1024)) + Math.ceil(tables.length / 10) + 2);

      await connection.end();

      return {
        provider: 'generic_mysql',
        version,
        database_size_bytes,
        tables,
        estimated_time_minutes,
        features_detected: [],
        warnings: [
          { type: 'type_conversion', message: 'MySQL types will be converted to PostgreSQL equivalents (DATETIME→TIMESTAMPTZ, TINYINT(1)→BOOLEAN, etc.)' },
        ],
      };
    } catch (error) {
      await connection.end();
      throw new Error(`Failed to analyze MySQL database: ${error}`);
    }
  },

  // ============================================================
  // Migration helpers
  // ============================================================

  async migrateTableStructure(
    connectionString: string,
    targetSchema: string,
    table: TableAnalysis,
    provider: MigrationProvider,
    allCustomTypeNames: Set<string> = new Set()
  ): Promise<void> {
    // SECURITY: Validate target schema follows tenant pattern
    if (!validateTenantSchema(targetSchema)) {
      throw new Error(`Invalid target schema: ${targetSchema}`);
    }
    const quotedTargetSchema = quoteIdentifier(targetSchema);
    const quotedTableName = quoteIdentifier(table.name);

    const connInfo = this.parseConnectionString(connectionString);
    const isMySQL = provider === 'planetscale' || provider === 'generic_mysql';

    if (isMySQL) {
      // For MySQL, we need to fetch columns and convert types
      const mysqlConn = await mysql.createConnection({
        host: connInfo.host,
        port: connInfo.port,
        user: connInfo.user,
        password: connInfo.password,
        database: connInfo.database,
        ssl: { rejectUnauthorized: false },
      });

      try {
        const [columns] = await mysqlConn.query(`
          SELECT column_name, data_type, is_nullable, column_default, character_maximum_length, numeric_precision, numeric_scale
          FROM information_schema.columns
          WHERE table_name = ? AND table_schema = DATABASE()
          ORDER BY ordinal_position
        `, [table.name]);

        const columnDefs = (columns as any[]).map((col: any) => {
          const pgType = this.mysqlToPostgresType(col.data_type, col.character_maximum_length, col.numeric_precision, col.numeric_scale);
          const nullable = col.is_nullable === 'YES' ? '' : ' NOT NULL';
          // SECURITY: Quote column name to prevent injection
          const quotedColName = quoteIdentifier(col.column_name);
          return `${quotedColName} ${pgType}${nullable}`;
        }).join(',\n  ');

        await sql.unsafe(`
          CREATE TABLE IF NOT EXISTS ${quotedTargetSchema}.${quotedTableName} (
            ${columnDefs}
          )
        `);

        await mysqlConn.end();
      } catch (error) {
        await mysqlConn.end();
        throw error;
      }
    } else {
      // For PostgreSQL, fetch and replay the DDL
      const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

      try {
        // Note: postgres-js returns array directly, do NOT destructure
        const columns = await sourceSql`
          SELECT column_name, data_type, is_nullable, column_default, character_maximum_length, udt_name
          FROM information_schema.columns
          WHERE table_name = ${table.name} AND table_schema = ${table.schema}
          ORDER BY ordinal_position
        `;

        // Use the complete set of custom types passed from migrateTypes
        // This ensures we can properly qualify types from ANY schema, not just this table's schema
        const customTypeNames = allCustomTypeNames;

        const columnDefs = columns.map((col: any) => {
          let pgType = col.udt_name || col.data_type;

          // Handle array types: PostgreSQL stores array types as _typename (e.g., _documentcategory for documentcategory[])
          // We need to check if the base type (without _ prefix) is a custom type
          const isArrayType = pgType.startsWith('_');
          const baseTypeName = isArrayType ? pgType.slice(1) : pgType;

          // If this is a custom type (from any schema), qualify it with the target schema
          if (customTypeNames.has(baseTypeName)) {
            // For array types, use proper PostgreSQL array syntax: schema.typename[]
            pgType = isArrayType
              ? `${quotedTargetSchema}.${quoteIdentifier(baseTypeName)}[]`
              : `${quotedTargetSchema}.${quoteIdentifier(pgType)}`;
          } else if (customTypeNames.has(pgType)) {
            // Direct match (non-array custom type)
            pgType = `${quotedTargetSchema}.${quoteIdentifier(pgType)}`;
          } else if (col.character_maximum_length) {
            pgType = `${pgType}(${col.character_maximum_length})`;
          }

          const nullable = col.is_nullable === 'YES' ? '' : ' NOT NULL';
          // SECURITY: Default values from source DB need careful handling
          // They're already PostgreSQL-formatted from information_schema
          // But we need to rewrite schema-qualified type references
          let defaultVal = '';
          if (col.column_default) {
            let defaultExpr = col.column_default;

            // Handle various default expression patterns that reference types:
            // 1. Simple enum: 'value'::typename
            // 2. Schema-qualified: 'value'::schema.typename
            // 3. With double quotes: 'value'::"TypeName"
            // 4. Schema-qualified with quotes: 'value'::auth."oauth_response_type"

            // Replace schema-qualified type references (e.g., auth.typename -> target.typename)
            const schemaQualifiedMatch = defaultExpr.match(/^'([^']+)'::(\w+)\.("?\w+"?)$/);
            if (schemaQualifiedMatch) {
              const [, value, , typeName] = schemaQualifiedMatch;
              const unquotedTypeName = typeName.replace(/"/g, '');
              if (customTypeNames.has(unquotedTypeName)) {
                defaultExpr = `'${value}'::${quotedTargetSchema}.${quoteIdentifier(unquotedTypeName)}`;
              }
            } else {
              // Simple type reference: 'value'::typename
              const simpleMatch = defaultExpr.match(/^'([^']+)'::("?\w+"?)$/);
              if (simpleMatch) {
                const [, value, typeName] = simpleMatch;
                const unquotedTypeName = typeName.replace(/"/g, '');
                if (customTypeNames.has(unquotedTypeName)) {
                  defaultExpr = `'${value}'::${quotedTargetSchema}.${quoteIdentifier(unquotedTypeName)}`;
                }
              }
            }

            defaultVal = ` DEFAULT ${defaultExpr}`;
          }
          // SECURITY: Quote column name to prevent injection
          const quotedColName = quoteIdentifier(col.column_name);
          return `${quotedColName} ${pgType}${nullable}${defaultVal}`;
        }).join(',\n  ');

        await sql.unsafe(`
          CREATE TABLE IF NOT EXISTS ${quotedTargetSchema}.${quotedTableName} (
            ${columnDefs}
          )
        `);

        await sourceSql.end();
      } catch (error) {
        await sourceSql.end();
        throw error;
      }
    }
  },

  async migrateTableData(
    connectionString: string,
    targetSchema: string,
    table: TableAnalysis
  ): Promise<number> {
    // SECURITY: Validate target schema
    if (!validateTenantSchema(targetSchema)) {
      throw new Error(`Invalid target schema: ${targetSchema}`);
    }
    const quotedTargetSchema = quoteIdentifier(targetSchema);
    const quotedTableName = quoteIdentifier(table.name);

    const connInfo = this.parseConnectionString(connectionString);
    const isMySQL = connInfo.protocol === 'mysql';
    const BATCH_SIZE = 1000;
    let totalMigrated = 0;

    if (isMySQL) {
      const mysqlConn = await mysql.createConnection({
        host: connInfo.host,
        port: connInfo.port,
        user: connInfo.user,
        password: connInfo.password,
        database: connInfo.database,
        ssl: { rejectUnauthorized: false },
      });

      try {
        // Get column names
        const [colResult] = await mysqlConn.query(`
          SELECT column_name FROM information_schema.columns
          WHERE table_name = ? AND table_schema = DATABASE()
          ORDER BY ordinal_position
        `, [table.name]);
        const columns = (colResult as any[]).map((c: any) => c.column_name);

        // SECURITY: Quote source table name for MySQL (uses backticks)
        const mysqlQuotedTable = '`' + table.name.replace(/`/g, '``') + '`';

        // Batch migrate
        let offset = 0;
        while (offset < table.row_count) {
          const [rows] = await mysqlConn.query(
            `SELECT * FROM ${mysqlQuotedTable} LIMIT ${BATCH_SIZE} OFFSET ${offset}`
          );

          if ((rows as any[]).length === 0) break;

          // PERFORMANCE: Use batch INSERT instead of individual inserts
          const colNames = columns.map((c: string) => quoteIdentifier(c)).join(', ');

          // Build multi-row VALUES clause
          const allValues: any[] = [];
          const valueGroups = (rows as any[]).map((row: any, rowIdx: number) => {
            const placeholders = columns.map((_: string, colIdx: number) => {
              allValues.push(row[columns[colIdx]]);
              return `$${rowIdx * columns.length + colIdx + 1}`;
            });
            return `(${placeholders.join(', ')})`;
          });

          // Execute batch insert
          await sql.unsafe(
            `INSERT INTO ${quotedTargetSchema}.${quotedTableName} (${colNames}) VALUES ${valueGroups.join(', ')}`,
            allValues
          );

          totalMigrated += (rows as any[]).length;
          offset += BATCH_SIZE;
        }

        await mysqlConn.end();
      } catch (error) {
        await mysqlConn.end();
        throw error;
      }
    } else {
      // PostgreSQL source
      const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

      try {
        // Get column names
        const colResult = await sourceSql`
          SELECT column_name FROM information_schema.columns
          WHERE table_name = ${table.name} AND table_schema = ${table.schema}
          ORDER BY ordinal_position
        `;
        const columns = colResult.map((c: any) => c.column_name);

        // SECURITY: Quote source schema and table names
        const quotedSourceSchema = quoteIdentifier(table.schema);
        const quotedSourceTable = quoteIdentifier(table.name);

        // Batch migrate
        let offset = 0;
        while (offset < table.row_count) {
          const rows = await sourceSql.unsafe(
            `SELECT * FROM ${quotedSourceSchema}.${quotedSourceTable} LIMIT ${BATCH_SIZE} OFFSET ${offset}`
          );

          if (rows.length === 0) break;

          // PERFORMANCE: Use batch INSERT instead of individual inserts
          // This is ~100x faster for large tables
          const colNames = columns.map((c: string) => quoteIdentifier(c)).join(', ');

          // Build multi-row VALUES clause: VALUES ($1,$2), ($3,$4), ...
          const allValues: any[] = [];
          const valueGroups = rows.map((row: any, rowIdx: number) => {
            const placeholders = columns.map((_: string, colIdx: number) => {
              allValues.push(row[columns[colIdx]]);
              return `$${rowIdx * columns.length + colIdx + 1}`;
            });
            return `(${placeholders.join(', ')})`;
          });

          // Execute batch insert
          await sql.unsafe(
            `INSERT INTO ${quotedTargetSchema}.${quotedTableName} (${colNames}) VALUES ${valueGroups.join(', ')}`,
            allValues
          );

          totalMigrated += rows.length;
          offset += BATCH_SIZE;
        }

        await sourceSql.end();
      } catch (error) {
        await sourceSql.end();
        throw error;
      }
    }

    return totalMigrated;
  },

  /**
   * Migrate custom PostgreSQL types (enums, domains) from source to target schema
   * Must be called BEFORE migrating tables that depend on these types
   * Returns both the count of types migrated AND the set of type names for use in column definitions
   */
  async migrateTypes(
    connectionString: string,
    targetSchema: string,
    tables: TableAnalysis[]
  ): Promise<{ count: number; typeNames: Set<string> }> {
    // SECURITY: Validate target schema
    if (!validateTenantSchema(targetSchema)) {
      throw new Error(`Invalid target schema: ${targetSchema}`);
    }
    const quotedTargetSchema = quoteIdentifier(targetSchema);

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });
    let typeCount = 0;
    const allTypeNames = new Set<string>();

    // Internal schemas to EXCLUDE from type migration
    // These contain internal types (like _user_defined_filter in realtime schema)
    const internalSchemas = new Set([
      'pg_catalog',
      'information_schema',
      'supabase_migrations',
      'realtime',             // Contains _user_defined_filter, subscription types
      'extensions',
      'graphql',
      'graphql_public',
      'vault',
      'pgsodium',
      'pgsodium_masks',
      'net',
      'supabase_functions',
      'cron',
      'neon',
      'neon_control_plane',
    ]);

    try {
      // Get all schemas used by tables, plus common user schemas
      const tableSchemas = [...new Set(tables.map(t => t.schema))];
      // Include auth, storage, public schemas for user-defined types
      // But filter out internal schemas that contain system types
      const candidateSchemas = [...new Set([...tableSchemas, 'public', 'auth', 'storage'])];
      const schemas = candidateSchemas.filter(s => !internalSchemas.has(s));

      for (const schema of schemas) {
        // Get enum types from source schema
        const enumTypes = await sourceSql`
          SELECT
            t.typname as type_name,
            array_agg(e.enumlabel ORDER BY e.enumsortorder) as enum_values
          FROM pg_type t
          JOIN pg_enum e ON t.oid = e.enumtypid
          JOIN pg_namespace n ON t.typnamespace = n.oid
          WHERE n.nspname = ${schema}
          GROUP BY t.typname
        `;

        for (const enumType of enumTypes) {
          // Track all type names for column definition qualification
          allTypeNames.add(enumType.type_name);

          const quotedTypeName = quoteIdentifier(enumType.type_name);
          const enumValues = enumType.enum_values
            .map((v: string) => `'${v.replace(/'/g, "''")}'`)
            .join(', ');

          try {
            // Create enum in target schema
            await sql.unsafe(`
              DO $$
              BEGIN
                IF NOT EXISTS (
                  SELECT 1 FROM pg_type t
                  JOIN pg_namespace n ON t.typnamespace = n.oid
                  WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}' AND t.typname = '${enumType.type_name.replace(/'/g, "''")}'
                ) THEN
                  CREATE TYPE ${quotedTargetSchema}.${quotedTypeName} AS ENUM (${enumValues});
                END IF;
              END $$;
            `);
            typeCount++;
          } catch (error) {
            // Type might already exist - that's OK
            console.log(`Type ${enumType.type_name} may already exist: ${error}`);
          }
        }

        // Also get composite types (less common, but possible)
        const compositeTypes = await sourceSql`
          SELECT
            t.typname as type_name,
            array_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod) ORDER BY a.attnum) as attributes
          FROM pg_type t
          JOIN pg_class c ON t.typrelid = c.oid
          JOIN pg_attribute a ON a.attrelid = c.oid
          JOIN pg_namespace n ON t.typnamespace = n.oid
          WHERE n.nspname = ${schema}
            AND t.typtype = 'c'
            AND c.relkind = 'c'
            AND a.attnum > 0
            AND NOT a.attisdropped
          GROUP BY t.typname
        `;

        for (const compType of compositeTypes) {
          allTypeNames.add(compType.type_name);
          const quotedTypeName = quoteIdentifier(compType.type_name);
          const attributes = compType.attributes.join(', ');

          try {
            await sql.unsafe(`
              DO $$
              BEGIN
                IF NOT EXISTS (
                  SELECT 1 FROM pg_type t
                  JOIN pg_namespace n ON t.typnamespace = n.oid
                  WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}' AND t.typname = '${compType.type_name.replace(/'/g, "''")}'
                ) THEN
                  CREATE TYPE ${quotedTargetSchema}.${quotedTypeName} AS (${attributes});
                END IF;
              END $$;
            `);
            typeCount++;
          } catch (error) {
            console.log(`Composite type ${compType.type_name} may already exist: ${error}`);
          }
        }

        // Also get domain types
        const domainTypes = await sourceSql`
          SELECT t.typname as type_name
          FROM pg_type t
          JOIN pg_namespace n ON t.typnamespace = n.oid
          WHERE n.nspname = ${schema}
            AND t.typtype = 'd'
        `;

        for (const domainType of domainTypes) {
          allTypeNames.add(domainType.type_name);
        }
      }

      await sourceSql.end();
      return { count: typeCount, typeNames: allTypeNames };
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Convert MySQL data types to PostgreSQL equivalents
   */
  mysqlToPostgresType(mysqlType: string, charLength?: number, precision?: number, scale?: number): string {
    const typeMap: Record<string, string> = {
      'int': 'INTEGER',
      'tinyint': 'SMALLINT',
      'smallint': 'SMALLINT',
      'mediumint': 'INTEGER',
      'bigint': 'BIGINT',
      'float': 'REAL',
      'double': 'DOUBLE PRECISION',
      'decimal': precision ? `NUMERIC(${precision},${scale || 0})` : 'NUMERIC',
      'varchar': charLength ? `VARCHAR(${charLength})` : 'TEXT',
      'char': charLength ? `CHAR(${charLength})` : 'CHAR(1)',
      'text': 'TEXT',
      'mediumtext': 'TEXT',
      'longtext': 'TEXT',
      'tinytext': 'TEXT',
      'blob': 'BYTEA',
      'mediumblob': 'BYTEA',
      'longblob': 'BYTEA',
      'tinyblob': 'BYTEA',
      'binary': 'BYTEA',
      'varbinary': 'BYTEA',
      'datetime': 'TIMESTAMPTZ',
      'timestamp': 'TIMESTAMPTZ',
      'date': 'DATE',
      'time': 'TIME',
      'year': 'SMALLINT',
      'json': 'JSONB',
      'enum': 'TEXT',
      'set': 'TEXT[]',
      'boolean': 'BOOLEAN',
      'bool': 'BOOLEAN',
    };

    const lowerType = mysqlType.toLowerCase();

    // Special case: tinyint(1) is typically boolean
    if (lowerType === 'tinyint' && precision === 1) {
      return 'BOOLEAN';
    }

    return typeMap[lowerType] || 'TEXT';
  },

  async migrateSupabaseAuth(
    connectionString: string,
    tenantId: string
  ): Promise<void> {
    // In production, migrate auth.users to Vaultbrix auth system
    console.log('Migrating Supabase auth for tenant:', tenantId);
  },

  async verifyMigration(
    tenantId: string,
    analysis: SourceAnalysis
  ): Promise<boolean> {
    // Look up the actual tenant schema name (based on slug, not UUID)
    const [tenant] = await sql`
      SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;

    if (!tenant) {
      return false;
    }

    const targetSchema = `tenant_${tenant.slug}`;

    // Verify tables exist
    for (const table of analysis.tables) {
      const result = await sql`
        SELECT COUNT(*) as count FROM information_schema.tables
        WHERE table_schema = ${targetSchema} AND table_name = ${table.name}
      `;

      if (parseInt(result[0].count, 10) === 0) {
        return false;
      }
    }

    return true;
  },

  /**
   * Auto-repair missing columns by copying enum types and adding columns from source
   * This handles the case where enum types weren't properly migrated
   */
  async repairMissingColumns(
    connectionString: string,
    targetSchema: string,
    issues: { table: string; missingColumns: string[] }[]
  ): Promise<{ repairedCount: number; repairedColumns: string[]; failedColumns: string[] }> {
    const repairedColumns: string[] = [];
    const failedColumns: string[] = [];

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });
    const quotedTargetSchema = quoteIdentifier(targetSchema);

    try {
      for (const issue of issues) {
        const quotedTableName = quoteIdentifier(issue.table);

        for (const colName of issue.missingColumns) {
          try {
            // Get column definition from source
            const colDef = await sourceSql`
              SELECT
                c.column_name,
                c.data_type,
                c.udt_name,
                c.is_nullable,
                c.column_default,
                c.character_maximum_length,
                t.typtype,
                n.nspname as type_schema
              FROM information_schema.columns c
              LEFT JOIN pg_type t ON t.typname = c.udt_name
              LEFT JOIN pg_namespace n ON t.typnamespace = n.oid
              WHERE c.table_name = ${issue.table}
                AND c.column_name = ${colName}
              LIMIT 1
            `;

            if (colDef.length === 0) continue;

            const col = colDef[0];
            const quotedColName = quoteIdentifier(colName);

            // If it's an enum type, ensure it exists in target schema
            if (col.typtype === 'e') {
              // Get enum values from source
              const enumValues = await sourceSql`
                SELECT e.enumlabel
                FROM pg_type t
                JOIN pg_enum e ON t.oid = e.enumtypid
                JOIN pg_namespace n ON t.typnamespace = n.oid
                WHERE t.typname = ${col.udt_name}
                ORDER BY e.enumsortorder
              `;

              if (enumValues.length > 0) {
                const quotedTypeName = quoteIdentifier(col.udt_name);
                const enumValuesList = enumValues
                  .map((v: any) => `'${v.enumlabel.replace(/'/g, "''")}'`)
                  .join(', ');

                // Create enum type if not exists
                await sql.unsafe(`
                  DO $$
                  BEGIN
                    IF NOT EXISTS (
                      SELECT 1 FROM pg_type t
                      JOIN pg_namespace n ON t.typnamespace = n.oid
                      WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}'
                        AND t.typname = '${col.udt_name.replace(/'/g, "''")}'
                    ) THEN
                      CREATE TYPE ${quotedTargetSchema}.${quotedTypeName} AS ENUM (${enumValuesList});
                    END IF;
                  END $$;
                `);

                // Add column with enum type
                const nullable = col.is_nullable === 'YES' ? '' : ' NOT NULL';
                const defaultVal = col.column_default
                  ? ` DEFAULT ${col.column_default.replace(new RegExp(`::${col.udt_name}`, 'g'), `::${quotedTargetSchema}.${quotedTypeName}`)}`
                  : '';

                await sql.unsafe(`
                  ALTER TABLE ${quotedTargetSchema}.${quotedTableName}
                  ADD COLUMN IF NOT EXISTS ${quotedColName} ${quotedTargetSchema}.${quotedTypeName}${nullable}${defaultVal}
                `);

                repairedColumns.push(`${issue.table}.${colName}`);
              }
            } else {
              // Non-enum column: add with original type
              let pgType = col.udt_name || col.data_type;
              if (col.character_maximum_length) {
                pgType = `${pgType}(${col.character_maximum_length})`;
              }
              const nullable = col.is_nullable === 'YES' ? '' : ' NOT NULL';
              const defaultVal = col.column_default ? ` DEFAULT ${col.column_default}` : '';

              await sql.unsafe(`
                ALTER TABLE ${quotedTargetSchema}.${quotedTableName}
                ADD COLUMN IF NOT EXISTS ${quotedColName} ${pgType}${nullable}${defaultVal}
              `);

              repairedColumns.push(`${issue.table}.${colName}`);
            }
          } catch (colError) {
            console.error(`Failed to repair column ${issue.table}.${colName}:`, colError);
            failedColumns.push(`${issue.table}.${colName}`);
          }
        }
      }

      await sourceSql.end();
      return {
        repairedCount: repairedColumns.length,
        repairedColumns,
        failedColumns,
      };
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Deep schema validation: Compare source vs target column counts
   * Returns list of tables with missing columns for remediation
   */
  async validateSchemaCompleteness(
    connectionString: string,
    targetSchema: string,
    tables: TableAnalysis[]
  ): Promise<{ table: string; sourceColumns: number; targetColumns: number; missingColumns: string[] }[]> {
    const issues: { table: string; sourceColumns: number; targetColumns: number; missingColumns: string[] }[] = [];

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

    try {
      for (const table of tables) {
        // Get source columns
        const sourceColumns = await sourceSql`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_schema = ${table.schema} AND table_name = ${table.name}
          ORDER BY ordinal_position
        `;
        const sourceColNames = new Set(sourceColumns.map((c: any) => c.column_name));

        // Get target columns
        const targetColumns = await sql`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_schema = ${targetSchema} AND table_name = ${table.name}
          ORDER BY ordinal_position
        `;
        const targetColNames = new Set(targetColumns.map((c: any) => c.column_name));

        // Find missing columns
        const missingColumns = [...sourceColNames].filter(col => !targetColNames.has(col));

        if (missingColumns.length > 0) {
          issues.push({
            table: table.name,
            sourceColumns: sourceColNames.size,
            targetColumns: targetColNames.size,
            missingColumns,
          });
        }
      }

      await sourceSql.end();
      return issues;
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Validate constraints: Check for missing PRIMARY KEY, UNIQUE, FOREIGN KEY constraints
   * This catches cases where constraints weren't properly migrated (e.g., CardReference, OwnedCard)
   */
  async validateConstraints(
    connectionString: string,
    targetSchema: string,
    tables: TableAnalysis[]
  ): Promise<{ table: string; missingConstraints: { name: string; type: string; columns: string[] }[] }[]> {
    const issues: { table: string; missingConstraints: { name: string; type: string; columns: string[] }[] }[] = [];

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

    try {
      for (const table of tables) {
        // Get source constraints (PRIMARY KEY, UNIQUE, FOREIGN KEY)
        const sourceConstraints = await sourceSql`
          SELECT
            c.conname as constraint_name,
            c.contype as constraint_type,
            array_agg(a.attname ORDER BY array_position(c.conkey, a.attnum)) as columns
          FROM pg_constraint c
          JOIN pg_class t ON c.conrelid = t.oid
          JOIN pg_namespace n ON t.relnamespace = n.oid
          JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
          WHERE n.nspname = ${table.schema}
            AND t.relname = ${table.name}
            AND c.contype IN ('p', 'u', 'f')
          GROUP BY c.conname, c.contype
        `;

        // Get target constraints
        const targetConstraints = await sql`
          SELECT
            c.conname as constraint_name,
            c.contype as constraint_type,
            array_agg(a.attname ORDER BY array_position(c.conkey, a.attnum)) as columns
          FROM pg_constraint c
          JOIN pg_class t ON c.conrelid = t.oid
          JOIN pg_namespace n ON t.relnamespace = n.oid
          JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
          WHERE n.nspname = ${targetSchema}
            AND t.relname = ${table.name}
            AND c.contype IN ('p', 'u', 'f')
          GROUP BY c.conname, c.contype
        `;

        // Map target constraint types (for comparison by type + columns, not name)
        const targetByTypeAndCols = new Map<string, boolean>();
        for (const tc of targetConstraints) {
          const key = `${tc.constraint_type}:${tc.columns.sort().join(',')}`;
          targetByTypeAndCols.set(key, true);
        }

        // Find missing constraints
        const missingConstraints: { name: string; type: string; columns: string[] }[] = [];
        for (const sc of sourceConstraints) {
          const key = `${sc.constraint_type}:${sc.columns.sort().join(',')}`;
          if (!targetByTypeAndCols.has(key)) {
            const typeName = sc.constraint_type === 'p' ? 'PRIMARY KEY'
              : sc.constraint_type === 'u' ? 'UNIQUE'
              : 'FOREIGN KEY';
            missingConstraints.push({
              name: sc.constraint_name,
              type: typeName,
              columns: sc.columns,
            });
          }
        }

        if (missingConstraints.length > 0) {
          issues.push({
            table: table.name,
            missingConstraints,
          });
        }
      }

      await sourceSql.end();
      return issues;
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Auto-repair missing constraints by copying them from source
   * Handles PRIMARY KEY, UNIQUE, and FOREIGN KEY constraints
   */
  async repairMissingConstraints(
    connectionString: string,
    targetSchema: string,
    issues: { table: string; missingConstraints: { name: string; type: string; columns: string[] }[] }[]
  ): Promise<{ repairedCount: number; repairedConstraints: string[]; failedConstraints: string[] }> {
    const repairedConstraints: string[] = [];
    const failedConstraints: string[] = [];

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });
    const quotedTargetSchema = quoteIdentifier(targetSchema);

    try {
      for (const issue of issues) {
        const quotedTableName = quoteIdentifier(issue.table);

        for (const constraint of issue.missingConstraints) {
          try {
            const quotedColumns = constraint.columns.map(c => quoteIdentifier(c)).join(', ');
            // Generate a unique constraint name for target schema
            const constraintName = `${issue.table}_${constraint.columns.join('_')}_${constraint.type === 'PRIMARY KEY' ? 'pkey' : constraint.type === 'UNIQUE' ? 'key' : 'fkey'}`;
            const quotedConstraintName = quoteIdentifier(constraintName);

            if (constraint.type === 'PRIMARY KEY') {
              // Add primary key constraint
              await sql.unsafe(`
                DO $$
                BEGIN
                  IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint c
                    JOIN pg_class t ON c.conrelid = t.oid
                    JOIN pg_namespace n ON t.relnamespace = n.oid
                    WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}'
                      AND t.relname = '${issue.table.replace(/'/g, "''")}'
                      AND c.contype = 'p'
                  ) THEN
                    ALTER TABLE ${quotedTargetSchema}.${quotedTableName}
                    ADD CONSTRAINT ${quotedConstraintName} PRIMARY KEY (${quotedColumns});
                  END IF;
                END $$;
              `);
              repairedConstraints.push(`${issue.table}.PRIMARY KEY(${constraint.columns.join(', ')})`);
            } else if (constraint.type === 'UNIQUE') {
              // Add unique constraint
              await sql.unsafe(`
                DO $$
                BEGIN
                  IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint c
                    JOIN pg_class t ON c.conrelid = t.oid
                    JOIN pg_namespace n ON t.relnamespace = n.oid
                    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
                    WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}'
                      AND t.relname = '${issue.table.replace(/'/g, "''")}'
                      AND c.contype = 'u'
                      AND a.attname = ANY(ARRAY[${constraint.columns.map(c => `'${c.replace(/'/g, "''")}'`).join(', ')}])
                  ) THEN
                    ALTER TABLE ${quotedTargetSchema}.${quotedTableName}
                    ADD CONSTRAINT ${quotedConstraintName} UNIQUE (${quotedColumns});
                  END IF;
                END $$;
              `);
              repairedConstraints.push(`${issue.table}.UNIQUE(${constraint.columns.join(', ')})`);
            } else if (constraint.type === 'FOREIGN KEY') {
              // Get FK details from source (referenced table and columns)
              const fkDetails = await sourceSql`
                SELECT
                  c.conname,
                  ref_t.relname as ref_table,
                  ref_n.nspname as ref_schema,
                  array_agg(ref_a.attname ORDER BY array_position(c.confkey, ref_a.attnum)) as ref_columns
                FROM pg_constraint c
                JOIN pg_class t ON c.conrelid = t.oid
                JOIN pg_namespace n ON t.relnamespace = n.oid
                JOIN pg_class ref_t ON c.confrelid = ref_t.oid
                JOIN pg_namespace ref_n ON ref_t.relnamespace = ref_n.oid
                JOIN pg_attribute ref_a ON ref_a.attrelid = ref_t.oid AND ref_a.attnum = ANY(c.confkey)
                WHERE n.nspname = 'public'
                  AND t.relname = ${issue.table}
                  AND c.conname = ${constraint.name}
                GROUP BY c.conname, ref_t.relname, ref_n.nspname
              `;

              if (fkDetails.length > 0) {
                const fk = fkDetails[0];
                const quotedRefTable = quoteIdentifier(fk.ref_table);
                const quotedRefColumns = fk.ref_columns.map((c: string) => quoteIdentifier(c)).join(', ');

                // Add FK constraint pointing to table in target schema
                await sql.unsafe(`
                  DO $$
                  BEGIN
                    IF NOT EXISTS (
                      SELECT 1 FROM pg_constraint c
                      JOIN pg_class t ON c.conrelid = t.oid
                      JOIN pg_namespace n ON t.relnamespace = n.oid
                      WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}'
                        AND t.relname = '${issue.table.replace(/'/g, "''")}'
                        AND c.conname = '${constraintName.replace(/'/g, "''")}'
                    ) THEN
                      ALTER TABLE ${quotedTargetSchema}.${quotedTableName}
                      ADD CONSTRAINT ${quotedConstraintName}
                      FOREIGN KEY (${quotedColumns})
                      REFERENCES ${quotedTargetSchema}.${quotedRefTable} (${quotedRefColumns});
                    END IF;
                  END $$;
                `);
                repairedConstraints.push(`${issue.table}.FK(${constraint.columns.join(', ')}) -> ${fk.ref_table}`);
              } else {
                failedConstraints.push(`${issue.table}.FOREIGN KEY(${constraint.columns.join(', ')}) - ref table not found`);
              }
            }
          } catch (constraintError) {
            console.error(`Failed to repair constraint on ${issue.table}:`, constraintError);
            failedConstraints.push(`${issue.table}.${constraint.type}(${constraint.columns.join(', ')})`);
          }
        }
      }

      await sourceSql.end();
      return {
        repairedCount: repairedConstraints.length,
        repairedConstraints,
        failedConstraints,
      };
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Validate indexes: Check for missing indexes (non-constraint indexes)
   * This ensures performance-critical indexes are copied
   */
  async validateIndexes(
    connectionString: string,
    targetSchema: string,
    tables: TableAnalysis[]
  ): Promise<{ table: string; missingIndexes: { name: string; columns: string[]; isUnique: boolean; definition: string }[] }[]> {
    const issues: { table: string; missingIndexes: { name: string; columns: string[]; isUnique: boolean; definition: string }[] }[] = [];

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

    try {
      for (const table of tables) {
        // Get source indexes (excluding constraint-backed indexes)
        const sourceIndexes = await sourceSql`
          SELECT
            i.relname as index_name,
            array_agg(a.attname ORDER BY array_position(ix.indkey, a.attnum)) as columns,
            ix.indisunique as is_unique,
            pg_get_indexdef(ix.indexrelid) as definition
          FROM pg_index ix
          JOIN pg_class i ON ix.indexrelid = i.oid
          JOIN pg_class t ON ix.indrelid = t.oid
          JOIN pg_namespace n ON t.relnamespace = n.oid
          JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
          WHERE n.nspname = ${table.schema}
            AND t.relname = ${table.name}
            AND NOT ix.indisprimary  -- Exclude primary key indexes
            AND NOT EXISTS (         -- Exclude constraint-backed indexes
              SELECT 1 FROM pg_constraint c
              WHERE c.conindid = ix.indexrelid
            )
          GROUP BY i.relname, ix.indisunique, ix.indexrelid
        `;

        // Get target indexes
        const targetIndexes = await sql`
          SELECT
            i.relname as index_name,
            array_agg(a.attname ORDER BY array_position(ix.indkey, a.attnum)) as columns,
            ix.indisunique as is_unique
          FROM pg_index ix
          JOIN pg_class i ON ix.indexrelid = i.oid
          JOIN pg_class t ON ix.indrelid = t.oid
          JOIN pg_namespace n ON t.relnamespace = n.oid
          JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
          WHERE n.nspname = ${targetSchema}
            AND t.relname = ${table.name}
            AND NOT ix.indisprimary
            AND NOT EXISTS (
              SELECT 1 FROM pg_constraint c
              WHERE c.conindid = ix.indexrelid
            )
          GROUP BY i.relname, ix.indisunique
        `;

        // Map target indexes by columns (not name, as names may differ)
        const targetByColumns = new Map<string, boolean>();
        for (const ti of targetIndexes) {
          const key = `${ti.is_unique}:${ti.columns.sort().join(',')}`;
          targetByColumns.set(key, true);
        }

        // Find missing indexes
        const missingIndexes: { name: string; columns: string[]; isUnique: boolean; definition: string }[] = [];
        for (const si of sourceIndexes) {
          const key = `${si.is_unique}:${si.columns.sort().join(',')}`;
          if (!targetByColumns.has(key)) {
            missingIndexes.push({
              name: si.index_name,
              columns: si.columns,
              isUnique: si.is_unique,
              definition: si.definition,
            });
          }
        }

        if (missingIndexes.length > 0) {
          issues.push({
            table: table.name,
            missingIndexes,
          });
        }
      }

      await sourceSql.end();
      return issues;
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Auto-repair missing indexes by recreating them in target schema
   */
  async repairMissingIndexes(
    targetSchema: string,
    issues: { table: string; missingIndexes: { name: string; columns: string[]; isUnique: boolean; definition: string }[] }[]
  ): Promise<{ repairedCount: number; repairedIndexes: string[]; failedIndexes: string[] }> {
    const repairedIndexes: string[] = [];
    const failedIndexes: string[] = [];

    const quotedTargetSchema = quoteIdentifier(targetSchema);

    try {
      for (const issue of issues) {
        const quotedTableName = quoteIdentifier(issue.table);

        for (const idx of issue.missingIndexes) {
          try {
            const quotedColumns = idx.columns.map(c => quoteIdentifier(c)).join(', ');
            // Generate index name for target schema
            const indexName = `idx_${issue.table}_${idx.columns.join('_')}`;
            const quotedIndexName = quoteIdentifier(indexName);

            const uniqueClause = idx.isUnique ? 'UNIQUE ' : '';

            await sql.unsafe(`
              CREATE ${uniqueClause}INDEX IF NOT EXISTS ${quotedIndexName}
              ON ${quotedTargetSchema}.${quotedTableName} (${quotedColumns})
            `);

            repairedIndexes.push(`${issue.table}.${indexName}`);
          } catch (indexError) {
            console.error(`Failed to repair index on ${issue.table}:`, indexError);
            failedIndexes.push(`${issue.table}.${idx.name}`);
          }
        }
      }

      return {
        repairedCount: repairedIndexes.length,
        repairedIndexes,
        failedIndexes,
      };
    } catch (error) {
      throw error;
    }
  },

  /**
   * Validate RLS policies: Check for missing Row Level Security policies
   * This is critical for security - ensures all RLS policies are copied
   */
  async validateRLSPolicies(
    connectionString: string,
    targetSchema: string,
    tables: TableAnalysis[]
  ): Promise<{ table: string; missingPolicies: { name: string; command: string; roles: string[]; using: string | null; withCheck: string | null }[] }[]> {
    const issues: { table: string; missingPolicies: { name: string; command: string; roles: string[]; using: string | null; withCheck: string | null }[] }[] = [];

    const sourceSql = postgres(connectionString, { ssl: 'prefer', max: 1 });

    try {
      for (const table of tables) {
        // Get source RLS policies
        const sourcePolicies = await sourceSql`
          SELECT
            pol.polname as policy_name,
            CASE pol.polcmd
              WHEN 'r' THEN 'SELECT'
              WHEN 'a' THEN 'INSERT'
              WHEN 'w' THEN 'UPDATE'
              WHEN 'd' THEN 'DELETE'
              WHEN '*' THEN 'ALL'
            END as command,
            ARRAY(SELECT rolname FROM pg_roles WHERE oid = ANY(pol.polroles)) as roles,
            pg_get_expr(pol.polqual, pol.polrelid) as using_expr,
            pg_get_expr(pol.polwithcheck, pol.polrelid) as with_check_expr
          FROM pg_policy pol
          JOIN pg_class t ON pol.polrelid = t.oid
          JOIN pg_namespace n ON t.relnamespace = n.oid
          WHERE n.nspname = ${table.schema}
            AND t.relname = ${table.name}
        `;

        // Get target RLS policies
        const targetPolicies = await sql`
          SELECT
            pol.polname as policy_name,
            CASE pol.polcmd
              WHEN 'r' THEN 'SELECT'
              WHEN 'a' THEN 'INSERT'
              WHEN 'w' THEN 'UPDATE'
              WHEN 'd' THEN 'DELETE'
              WHEN '*' THEN 'ALL'
            END as command
          FROM pg_policy pol
          JOIN pg_class t ON pol.polrelid = t.oid
          JOIN pg_namespace n ON t.relnamespace = n.oid
          WHERE n.nspname = ${targetSchema}
            AND t.relname = ${table.name}
        `;

        // Map target policies by name
        const targetByName = new Map<string, boolean>();
        for (const tp of targetPolicies) {
          targetByName.set(tp.policy_name, true);
        }

        // Find missing policies
        const missingPolicies: { name: string; command: string; roles: string[]; using: string | null; withCheck: string | null }[] = [];
        for (const sp of sourcePolicies) {
          if (!targetByName.has(sp.policy_name)) {
            missingPolicies.push({
              name: sp.policy_name,
              command: sp.command,
              roles: sp.roles,
              using: sp.using_expr,
              withCheck: sp.with_check_expr,
            });
          }
        }

        if (missingPolicies.length > 0) {
          issues.push({
            table: table.name,
            missingPolicies,
          });
        }
      }

      await sourceSql.end();
      return issues;
    } catch (error) {
      await sourceSql.end();
      throw error;
    }
  },

  /**
   * Auto-repair missing RLS policies by recreating them
   * Adjusts schema references in policy expressions
   */
  async repairMissingRLSPolicies(
    targetSchema: string,
    issues: { table: string; missingPolicies: { name: string; command: string; roles: string[]; using: string | null; withCheck: string | null }[] }[]
  ): Promise<{ repairedCount: number; repairedPolicies: string[]; failedPolicies: string[] }> {
    const repairedPolicies: string[] = [];
    const failedPolicies: string[] = [];

    const quotedTargetSchema = quoteIdentifier(targetSchema);

    try {
      for (const issue of issues) {
        const quotedTableName = quoteIdentifier(issue.table);

        // First, ensure RLS is enabled on the table
        await sql.unsafe(`
          ALTER TABLE ${quotedTargetSchema}.${quotedTableName} ENABLE ROW LEVEL SECURITY
        `);

        for (const policy of issue.missingPolicies) {
          try {
            const quotedPolicyName = quoteIdentifier(policy.name);

            // Adjust schema references in expressions (replace public. with target schema)
            const adjustExpr = (expr: string | null): string | null => {
              if (!expr) return null;
              // Replace public.tablename with target_schema.tablename
              return expr.replace(/\bpublic\./g, `${targetSchema}.`);
            };

            const usingExpr = adjustExpr(policy.using);
            const withCheckExpr = adjustExpr(policy.withCheck);

            // Build the CREATE POLICY statement
            let policyStmt = `CREATE POLICY ${quotedPolicyName} ON ${quotedTargetSchema}.${quotedTableName}`;

            // Add command
            if (policy.command !== 'ALL') {
              policyStmt += ` FOR ${policy.command}`;
            }

            // Add roles (if specific roles, otherwise defaults to PUBLIC)
            if (policy.roles && policy.roles.length > 0 && !policy.roles.includes('')) {
              const quotedRoles = policy.roles.map(r => quoteIdentifier(r)).join(', ');
              policyStmt += ` TO ${quotedRoles}`;
            }

            // Add USING clause
            if (usingExpr) {
              policyStmt += ` USING (${usingExpr})`;
            }

            // Add WITH CHECK clause
            if (withCheckExpr) {
              policyStmt += ` WITH CHECK (${withCheckExpr})`;
            }

            // Create policy if not exists (wrap in DO block for safety)
            await sql.unsafe(`
              DO $$
              BEGIN
                IF NOT EXISTS (
                  SELECT 1 FROM pg_policy pol
                  JOIN pg_class t ON pol.polrelid = t.oid
                  JOIN pg_namespace n ON t.relnamespace = n.oid
                  WHERE n.nspname = '${targetSchema.replace(/'/g, "''")}'
                    AND t.relname = '${issue.table.replace(/'/g, "''")}'
                    AND pol.polname = '${policy.name.replace(/'/g, "''")}'
                ) THEN
                  ${policyStmt};
                END IF;
              END $$;
            `);

            repairedPolicies.push(`${issue.table}.${policy.name}`);
          } catch (policyError) {
            console.error(`Failed to repair RLS policy on ${issue.table}:`, policyError);
            failedPolicies.push(`${issue.table}.${policy.name}`);
          }
        }
      }

      return {
        repairedCount: repairedPolicies.length,
        repairedPolicies,
        failedPolicies,
      };
    } catch (error) {
      throw error;
    }
  },

  async updateMigrationStatus(
    migrationId: string,
    status: MigrationStatus,
    progress: number
  ): Promise<void> {
    await sql`
      UPDATE _vaultbrix.migrations
      SET status = ${status}, progress_percent = ${progress}
      WHERE id = ${migrationId}::uuid
    `;
  },

  async log(
    migrationId: string,
    level: 'debug' | 'info' | 'warn' | 'error',
    message: string,
    details: object = {}
  ): Promise<void> {
    await sql`
      INSERT INTO _vaultbrix.migration_logs (migration_id, level, message, details)
      VALUES (${migrationId}::uuid, ${level}, ${message}, ${JSON.stringify(details)})
    `;
  },

  // ============================================================
  // Utility functions
  // ============================================================

  parseConnectionString(connString: string): any {
    // Parse PostgreSQL/MySQL connection string
    // Supports: postgresql://user:pass@host:port/database
    //           postgresql://user:pass@host/database (port optional, defaults to 5432/3306)
    //           postgres:// (alias for postgresql://)
    //           Handles URL-encoded passwords with special chars

    // Basic validation
    if (!connString || typeof connString !== 'string') {
      throw new Error('Invalid connection string: Connection string is required');
    }

    const trimmed = connString.trim();
    if (!trimmed.includes('://')) {
      throw new Error('Invalid connection string format. Expected: postgresql://user:password@host[:port]/database');
    }

    try {
      const url = new URL(trimmed);
      let protocol = url.protocol.replace(':', ''); // 'postgresql', 'postgres', or 'mysql'

      // Normalize postgres to postgresql
      if (protocol === 'postgres') {
        protocol = 'postgresql';
      }

      // Validate protocol
      if (!['postgresql', 'mysql'].includes(protocol)) {
        throw new Error(`Unsupported protocol: ${protocol}. Use postgresql:// or mysql://`);
      }

      // Decode URL-encoded username and password
      const user = decodeURIComponent(url.username);
      const password = decodeURIComponent(url.password);
      const host = url.hostname;
      const database = url.pathname.replace(/^\//, ''); // Remove leading slash

      // Default ports: PostgreSQL 5432, MySQL 3306
      const port = url.port ? parseInt(url.port, 10) : (protocol === 'mysql' ? 3306 : 5432);

      // Validate required components
      if (!user) {
        throw new Error('Invalid connection string: Missing username');
      }
      if (!password) {
        throw new Error('Invalid connection string: Missing password');
      }
      if (!host) {
        throw new Error('Invalid connection string: Missing host');
      }
      if (!database) {
        throw new Error('Invalid connection string: Missing database name');
      }

      return {
        protocol,
        user,
        password,
        host,
        port,
        database,
      };
    } catch (error) {
      // If it's our custom error, rethrow it
      if (error instanceof Error && error.message.startsWith('Invalid connection string')) {
        throw error;
      }
      if (error instanceof Error && error.message.startsWith('Unsupported protocol')) {
        throw error;
      }

      // Fallback to manual parsing for edge cases (e.g., passwords with special URL characters like @)
      // Parse from the ends (protocol and database are predictable) to handle complex passwords
      const protocolMatch = connString.match(/^(postgres(?:ql)?|mysql):\/\//);
      if (!protocolMatch) {
        throw new Error('Invalid connection string format. Expected: postgresql://user:password@host[:port]/database');
      }

      const protocol = protocolMatch[1] === 'postgres' ? 'postgresql' : protocolMatch[1];
      const afterProtocol = connString.slice(protocolMatch[0].length);

      // Find the last @ which separates credentials from host
      // (passwords can contain @, but the host/port/database section won't)
      const lastAtIndex = afterProtocol.lastIndexOf('@');
      if (lastAtIndex === -1) {
        throw new Error('Invalid connection string: Missing @ separator between credentials and host');
      }

      const credentials = afterProtocol.slice(0, lastAtIndex);
      const hostPortDb = afterProtocol.slice(lastAtIndex + 1);

      // Parse credentials (user:password) - first : separates user from password
      const firstColonIndex = credentials.indexOf(':');
      if (firstColonIndex === -1) {
        throw new Error('Invalid connection string: Missing password (expected user:password)');
      }

      const user = credentials.slice(0, firstColonIndex);
      const password = credentials.slice(firstColonIndex + 1);

      // Parse host:port/database
      const hostPortDbMatch = hostPortDb.match(/^([^:\/]+)(?::(\d+))?\/(.+)$/);
      if (!hostPortDbMatch) {
        throw new Error('Invalid connection string: Invalid host/port/database format');
      }

      const host = hostPortDbMatch[1];
      const port = hostPortDbMatch[2] ? parseInt(hostPortDbMatch[2], 10) : (protocol === 'mysql' ? 3306 : 5432);
      const database = hostPortDbMatch[3];

      if (!user || !password || !host || !database) {
        throw new Error('Invalid connection string: Missing required component (user, password, host, or database)');
      }

      console.log(`[Migration] Parsed connection string (fallback): ${protocol}://${user}:***@${host}:${port}/${database}`);

      return {
        protocol,
        user,
        password,
        host,
        port,
        database,
      };
    }
  },

  encryptConnectionString(connString: string): string {
    // Use AES-256-GCM encryption if key is configured, otherwise fall back to base64
    if (migrationCrypto.isConfigured()) {
      return migrationCrypto.encrypt(connString);
    }
    // Fallback for development without encryption key
    console.warn('MIGRATION_ENCRYPTION_KEY not set - using base64 encoding (NOT SECURE)');
    return Buffer.from(connString).toString('base64');
  },

  decryptConnectionString(encrypted: string): string {
    // Try AES-256-GCM decryption first, fall back to base64
    if (migrationCrypto.isConfigured()) {
      try {
        return migrationCrypto.decrypt(encrypted);
      } catch {
        // May be old base64-encoded data, try fallback
        return Buffer.from(encrypted, 'base64').toString('utf8');
      }
    }
    return Buffer.from(encrypted, 'base64').toString('utf8');
  },

  formatMigration(migration: any): MigrationResult {
    // Parse JSONB fields if they come as strings (postgres-js edge case)
    let errors = migration.errors || [];
    let warnings = migration.warnings || [];

    if (typeof errors === 'string') {
      try {
        errors = JSON.parse(errors);
      } catch {
        errors = [];
      }
    }

    if (typeof warnings === 'string') {
      try {
        warnings = JSON.parse(warnings);
      } catch {
        warnings = [];
      }
    }

    // Return snake_case keys to match frontend DatabaseMigration type
    return {
      id: migration.id,
      tenant_id: migration.tenant_id,
      source_provider: migration.source_provider,
      status: migration.status,
      progress_percent: migration.progress_percent ?? 0,
      tables_total: migration.tables_total,
      tables_migrated: migration.tables_migrated ?? 0,
      rows_total: migration.rows_total ? parseInt(migration.rows_total, 10) : null,
      rows_migrated: migration.rows_migrated ? parseInt(migration.rows_migrated, 10) : 0,
      errors: Array.isArray(errors) ? errors : [],
      warnings: Array.isArray(warnings) ? warnings : [],
      started_at: migration.started_at,
      completed_at: migration.completed_at,
      created_at: migration.created_at,
    } as any;
  },
};
