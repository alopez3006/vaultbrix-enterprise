/**
 * Vaultbrix Management MCP - Database Tools
 * ==========================================
 * Tools for database operations: SQL queries, tables, migrations.
 */

import { registerTool } from '../index';
import { provisioner } from '../../services/provisioner';
import { sql } from '../../db/queries';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  executeSqlSchema,
  executeSqlWriteSchema,
  listTablesSchema,
  getTableSchemaSchema,
  listMigrationsSchema,
  createMigrationSchema,
  rollbackMigrationSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';
import { validateQueryStrict, detectsSystemSchemaAccess } from '../../lib/sqlValidator';

/**
 * Register all database tools
 */
export function registerDatabaseTools(): void {
  // =========================================================================
  // execute_sql - Execute read-only SQL query
  // =========================================================================
  registerTool(
    'execute_sql',
    'Execute a read-only SQL query against a project database. For SELECT, EXPLAIN, and other read operations. Use execute_sql_write for INSERT, UPDATE, DELETE.',
    'read',
    executeSqlSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, query, params } = args as {
        project_id: string;
        query: string;
        params?: unknown[];
      };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      // Get project to find schema
      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      // Validate it's a read query (basic check)
      const upperQuery = query.trim().toUpperCase();
      const writeKeywords = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE', 'GRANT', 'REVOKE'];
      if (writeKeywords.some(kw => upperQuery.startsWith(kw))) {
        return {
          success: false,
          error: 'This appears to be a write query. Use execute_sql_write instead.',
          errorCode: 'INVALID_OPERATION',
        };
      }

      // SECURITY FIX: Validate query against blocked patterns
      const validation = validateQueryStrict(query, ['SELECT', 'EXPLAIN', 'SHOW', 'WITH']);
      if (!validation.valid) {
        logger.warn({ userId: ctx.userId, project_id, error: validation.error }, 'MCP SQL query blocked');
        return {
          success: false,
          error: `Query rejected: ${validation.error}`,
          errorCode: 'QUERY_BLOCKED',
        };
      }

      // SECURITY FIX: Block access to system schemas
      if (detectsSystemSchemaAccess(query)) {
        logger.warn({ userId: ctx.userId, project_id }, 'MCP system schema access blocked');
        return {
          success: false,
          error: 'Access to system schemas is not permitted',
          errorCode: 'FORBIDDEN',
        };
      }

      logger.debug({ userId: ctx.userId, project_id, queryLength: query.length }, 'MCP: execute_sql');

      try {
        const schemaName = project.schemaName;
        const sanitizedQuery = `SET search_path TO "${schemaName}"; ${query}`;

        const startTime = Date.now();
        const result = params && params.length > 0
          ? await sql.unsafe(sanitizedQuery, params as (string | number | boolean | null)[])
          : await sql.unsafe(sanitizedQuery);
        const duration = Date.now() - startTime;

        return {
          success: true,
          result: {
            rows: result,
            rowCount: result.length,
            durationMs: duration,
          },
        };
      } catch (error: any) {
        logger.warn({ userId: ctx.userId, project_id, error: error.message }, 'SQL query failed');
        return {
          success: false,
          error: error.message,
          errorCode: 'SQL_ERROR',
        };
      }
    }
  );

  // =========================================================================
  // execute_sql_write - Execute write SQL query
  // =========================================================================
  registerTool(
    'execute_sql_write',
    'Execute a write SQL query (INSERT, UPDATE, DELETE) against a project database. For DDL operations, prefer create_migration for version control.',
    'write',
    executeSqlWriteSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, query, params, confirm } = args as {
        project_id: string;
        query: string;
        params?: unknown[];
        confirm?: boolean;
      };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      // Get project to find schema
      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      // Warn about DDL operations
      const upperQuery = query.trim().toUpperCase();
      const ddlKeywords = ['DROP', 'CREATE', 'ALTER', 'TRUNCATE'];
      if (ddlKeywords.some(kw => upperQuery.startsWith(kw)) && !confirm) {
        return {
          success: false,
          error: 'DDL operations require confirm: true. Consider using create_migration for version-controlled schema changes.',
          errorCode: 'CONFIRMATION_REQUIRED',
        };
      }

      // SECURITY FIX: Validate query against blocked patterns (allow write operations)
      const validation = validateQueryStrict(query, ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE']);
      if (!validation.valid) {
        logger.warn({ userId: ctx.userId, project_id, error: validation.error }, 'MCP write SQL query blocked');
        return {
          success: false,
          error: `Query rejected: ${validation.error}`,
          errorCode: 'QUERY_BLOCKED',
        };
      }

      // SECURITY FIX: Block access to system schemas
      if (detectsSystemSchemaAccess(query)) {
        logger.warn({ userId: ctx.userId, project_id }, 'MCP system schema access blocked');
        return {
          success: false,
          error: 'Access to system schemas is not permitted',
          errorCode: 'FORBIDDEN',
        };
      }

      logger.info({ userId: ctx.userId, project_id, queryType: upperQuery.split(' ')[0] }, 'MCP: execute_sql_write');

      try {
        const schemaName = project.schemaName;
        const sanitizedQuery = `SET search_path TO "${schemaName}"; ${query}`;

        const startTime = Date.now();
        const result = params && params.length > 0
          ? await sql.unsafe(sanitizedQuery, params as (string | number | boolean | null)[])
          : await sql.unsafe(sanitizedQuery);
        const duration = Date.now() - startTime;

        return {
          success: true,
          result: {
            rows: result,
            rowCount: result.length,
            durationMs: duration,
            message: `Query executed successfully`,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        logger.warn({ userId: ctx.userId, project_id, error: error.message }, 'SQL write query failed');
        return {
          success: false,
          error: error.message,
          errorCode: 'SQL_ERROR',
        };
      }
    }
  );

  // =========================================================================
  // list_tables - List all tables in project schema
  // =========================================================================
  registerTool(
    'list_tables',
    'List all tables in a project database with row counts, sizes, and RLS status.',
    'read',
    listTablesSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id } = args as { project_id: string };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_tables');

      const schemaName = project.schemaName;
      const tables = await sql`
        SELECT
          t.table_name as name,
          COALESCE(s.n_live_tup, 0)::int as row_count,
          pg_total_relation_size(t.table_schema || '.' || t.table_name)::bigint as size_bytes,
          CASE WHEN c.relrowsecurity THEN true ELSE false END as rls_enabled
        FROM information_schema.tables t
        LEFT JOIN pg_stat_user_tables s ON s.schemaname = t.table_schema AND s.relname = t.table_name
        LEFT JOIN pg_class c ON c.relname = t.table_name AND c.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = t.table_schema)
        WHERE t.table_schema = ${schemaName} AND t.table_type = 'BASE TABLE'
        ORDER BY t.table_name
      `;

      return {
        success: true,
        result: {
          tables: tables.map((t: any) => ({
            name: t.name,
            rowCount: t.row_count,
            sizeBytes: Number(t.size_bytes),
            sizeFormatted: formatBytes(Number(t.size_bytes)),
            rlsEnabled: t.rls_enabled,
          })),
          count: tables.length,
        },
      };
    }
  );

  // =========================================================================
  // get_table_schema - Get detailed table schema
  // =========================================================================
  registerTool(
    'get_table_schema',
    'Get detailed schema information for a specific table including columns, types, constraints, and RLS policies.',
    'read',
    getTableSchemaSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, table_name } = args as { project_id: string; table_name: string };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.debug({ userId: ctx.userId, project_id, table_name }, 'MCP: get_table_schema');

      const schemaName = project.schemaName;

      // Get columns
      const columns = await sql`
        SELECT
          c.column_name as name,
          c.data_type as type,
          c.is_nullable = 'YES' as nullable,
          c.column_default as default_value,
          CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key,
          CASE WHEN u.column_name IS NOT NULL THEN true ELSE false END as is_unique
        FROM information_schema.columns c
        LEFT JOIN (
          SELECT kcu.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
          WHERE tc.table_schema = ${schemaName}
            AND tc.table_name = ${table_name}
            AND tc.constraint_type = 'PRIMARY KEY'
        ) pk ON pk.column_name = c.column_name
        LEFT JOIN (
          SELECT kcu.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
          WHERE tc.table_schema = ${schemaName}
            AND tc.table_name = ${table_name}
            AND tc.constraint_type = 'UNIQUE'
        ) u ON u.column_name = c.column_name
        WHERE c.table_schema = ${schemaName} AND c.table_name = ${table_name}
        ORDER BY c.ordinal_position
      `;

      if (columns.length === 0) {
        return {
          success: false,
          error: 'Table not found',
          errorCode: 'NOT_FOUND',
        };
      }

      // Get row count
      const [stats] = await sql`
        SELECT n_live_tup::int as row_count
        FROM pg_stat_user_tables
        WHERE schemaname = ${schemaName} AND relname = ${table_name}
      `;

      // Get RLS policies
      const policies = await sql`
        SELECT polname as name, polcmd as operation
        FROM pg_policies
        WHERE schemaname = ${schemaName} AND tablename = ${table_name}
      `;

      // Get foreign keys
      const foreignKeys = await sql`
        SELECT
          kcu.column_name as column_name,
          ccu.table_name as referenced_table,
          ccu.column_name as referenced_column
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu
          ON tc.constraint_name = ccu.constraint_name
        WHERE tc.table_schema = ${schemaName}
          AND tc.table_name = ${table_name}
          AND tc.constraint_type = 'FOREIGN KEY'
      `;

      // Get indexes
      const indexes = await sql`
        SELECT
          i.relname as name,
          am.amname as type,
          ARRAY_AGG(a.attname ORDER BY array_position(ix.indkey, a.attnum)) as columns
        FROM pg_index ix
        JOIN pg_class t ON t.oid = ix.indrelid
        JOIN pg_class i ON i.oid = ix.indexrelid
        JOIN pg_am am ON am.oid = i.relam
        JOIN pg_namespace n ON n.oid = t.relnamespace
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
        WHERE n.nspname = ${schemaName} AND t.relname = ${table_name}
        GROUP BY i.relname, am.amname
      `;

      return {
        success: true,
        result: {
          name: table_name,
          schema: schemaName,
          rowCount: stats?.row_count || 0,
          columns: columns.map((col: any) => ({
            name: col.name,
            type: col.type,
            nullable: col.nullable,
            default: col.default_value,
            isPrimaryKey: col.is_primary_key,
            isUnique: col.is_unique,
          })),
          foreignKeys: foreignKeys.map((fk: any) => ({
            column: fk.column_name,
            referencedTable: fk.referenced_table,
            referencedColumn: fk.referenced_column,
          })),
          indexes: indexes.map((idx: any) => ({
            name: idx.name,
            type: idx.type,
            columns: idx.columns,
          })),
          policies: policies.map((p: any) => ({
            name: p.name,
            operation: p.operation,
          })),
        },
      };
    }
  );

  // =========================================================================
  // list_migrations - List all migrations
  // =========================================================================
  registerTool(
    'list_migrations',
    'List all database migrations for a project with their status and timestamps.',
    'read',
    listMigrationsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id } = args as { project_id: string };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_migrations');

      // Query migrations from the _vaultbrix schema
      const migrations = await sql`
        SELECT
          id,
          name,
          status,
          applied_at,
          rolled_back_at,
          created_at
        FROM _vaultbrix.migrations
        WHERE tenant_id = ${project_id}
        ORDER BY created_at DESC
      `.catch(() => []);

      return {
        success: true,
        result: {
          migrations: migrations.map((m: any) => ({
            id: m.id,
            name: m.name,
            status: m.status,
            appliedAt: m.applied_at,
            rolledBackAt: m.rolled_back_at,
            createdAt: m.created_at,
          })),
          count: migrations.length,
        },
      };
    }
  );

  // =========================================================================
  // create_migration - Create and apply a new migration
  // =========================================================================
  registerTool(
    'create_migration',
    'Create a new database migration with SQL up and optional down statements. The migration is applied immediately and tracked for rollback.',
    'write',
    createMigrationSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, name, sql_up, sql_down, description } = args as {
        project_id: string;
        name: string;
        sql_up: string;
        sql_down?: string;
        description?: string;
      };

      // Check access
      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.info({ userId: ctx.userId, project_id, migrationName: name }, 'MCP: create_migration');

      const schemaName = project.schemaName;

      try {
        // Begin transaction
        const migrationId = crypto.randomUUID();

        // Record the migration
        await sql`
          INSERT INTO _vaultbrix.migrations (id, tenant_id, name, sql_up, sql_down, description, status)
          VALUES (${migrationId}, ${project_id}, ${name}, ${sql_up}, ${sql_down || null}, ${description || null}, 'pending')
        `;

        // Apply the migration
        const sanitizedSql = `SET search_path TO "${schemaName}"; ${sql_up}`;
        await sql.unsafe(sanitizedSql);

        // Update status to applied
        await sql`
          UPDATE _vaultbrix.migrations
          SET status = 'applied', applied_at = NOW()
          WHERE id = ${migrationId}
        `;

        return {
          success: true,
          result: {
            id: migrationId,
            name,
            status: 'applied',
            message: `Migration "${name}" created and applied successfully.`,
          },
          affectedResources: [`project:${project_id}`, `migration:${migrationId}`],
        };
      } catch (error: any) {
        logger.error({ userId: ctx.userId, project_id, name, error: error.message }, 'Migration failed');

        return {
          success: false,
          error: `Migration failed: ${error.message}`,
          errorCode: 'MIGRATION_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // rollback_migration - Rollback a migration (dangerous)
  // =========================================================================
  registerTool(
    'rollback_migration',
    'Rollback a previously applied migration. Requires the migration to have a sql_down statement. This is a DANGEROUS operation that requires confirm: true.',
    'dangerous',
    rollbackMigrationSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, migration_id } = args as {
        project_id: string;
        migration_id: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can rollback migrations',
          errorCode: 'FORBIDDEN',
        };
      }

      if (ctx.role !== 'service' && !ctx.tenantAccess.includes(project_id)) {
        return {
          success: false,
          error: 'Access denied to this project',
          errorCode: 'FORBIDDEN',
        };
      }

      const project = await provisioner.getTenant(project_id);
      if (!project) {
        return {
          success: false,
          error: 'Project not found',
          errorCode: 'NOT_FOUND',
        };
      }

      logger.warn({ userId: ctx.userId, project_id, migration_id }, 'MCP: rollback_migration');

      // Get the migration
      const [migration] = await sql`
        SELECT id, name, sql_down, status
        FROM _vaultbrix.migrations
        WHERE id = ${migration_id} AND tenant_id = ${project_id}
      `;

      if (!migration) {
        return {
          success: false,
          error: 'Migration not found',
          errorCode: 'NOT_FOUND',
        };
      }

      if (migration.status !== 'applied') {
        return {
          success: false,
          error: `Cannot rollback migration with status: ${migration.status}`,
          errorCode: 'INVALID_OPERATION',
        };
      }

      if (!migration.sql_down) {
        return {
          success: false,
          error: 'This migration does not have a rollback script (sql_down)',
          errorCode: 'NO_ROLLBACK_SCRIPT',
        };
      }

      const schemaName = project.schemaName;

      try {
        // Apply the rollback
        const sanitizedSql = `SET search_path TO "${schemaName}"; ${migration.sql_down}`;
        await sql.unsafe(sanitizedSql);

        // Update status
        await sql`
          UPDATE _vaultbrix.migrations
          SET status = 'rolled_back', rolled_back_at = NOW()
          WHERE id = ${migration_id}
        `;

        return {
          success: true,
          result: {
            id: migration_id,
            name: migration.name,
            status: 'rolled_back',
            message: `Migration "${migration.name}" has been rolled back.`,
          },
          affectedResources: [`project:${project_id}`, `migration:${migration_id}`],
        };
      } catch (error: any) {
        logger.error({ userId: ctx.userId, project_id, migration_id, error: error.message }, 'Rollback failed');

        return {
          success: false,
          error: `Rollback failed: ${error.message}`,
          errorCode: 'ROLLBACK_FAILED',
        };
      }
    }
  );

  logger.debug('Database tools registered (7 tools)');
}

// Helper function
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
