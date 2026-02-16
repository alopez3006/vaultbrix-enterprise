/**
 * Database Routes
 * ===============
 * Database operations: tables, columns, data, SQL queries, schema management.
 */

import { Hono } from 'hono';
import '../types/hono';
import { z } from 'zod';
import { sql } from '../db/queries';
import { jwtMiddleware, tenantMiddleware, requireRole, VaultbrixJWTPayload } from '../middleware/auth';
import { logger } from '../lib/logger';
import {
  validateQueryStrict,
  validateIdentifier,
  detectsSystemSchemaAccess,
} from '../lib/sqlValidator';
import { logSecurityEvent } from '../services/audit';

export const databaseRouter = new Hono();

// All routes require JWT authentication
databaseRouter.use('*', jwtMiddleware);
databaseRouter.use('*', tenantMiddleware);

// =============================================================================
// SECURITY: Allowed PostgreSQL Types (whitelist to prevent SQL injection)
// =============================================================================
const ALLOWED_POSTGRES_TYPES = new Set([
  // Numeric types
  'smallint', 'integer', 'bigint', 'decimal', 'numeric', 'real', 'double precision',
  'smallserial', 'serial', 'bigserial', 'int2', 'int4', 'int8', 'float4', 'float8',
  // Character types
  'character varying', 'varchar', 'character', 'char', 'text', 'citext',
  // Binary
  'bytea',
  // Date/time
  'timestamp', 'timestamp without time zone', 'timestamp with time zone', 'timestamptz',
  'date', 'time', 'time without time zone', 'time with time zone', 'timetz', 'interval',
  // Boolean
  'boolean', 'bool',
  // UUID
  'uuid',
  // JSON
  'json', 'jsonb',
  // Network
  'inet', 'cidr', 'macaddr', 'macaddr8',
  // Geometric
  'point', 'line', 'lseg', 'box', 'path', 'polygon', 'circle',
  // Full text search
  'tsvector', 'tsquery',
  // Vector (pgvector)
  'vector',
  // Arrays (we'll validate the base type)
  // Money
  'money',
  // XML
  'xml',
]);

/**
 * Validate PostgreSQL column type
 * Handles base types, array types, and types with precision/scale
 */
function validateColumnType(type: string): boolean {
  if (!type || typeof type !== 'string') return false;

  const normalizedType = type.toLowerCase().trim();

  // Check for array type (e.g., "integer[]", "text[]")
  const arrayMatch = normalizedType.match(/^(.+)\[\]$/);
  if (arrayMatch) {
    return validateColumnType(arrayMatch[1]); // Validate base type
  }

  // Check for type with precision/scale (e.g., "numeric(10,2)", "varchar(255)", "vector(1536)")
  const precisionMatch = normalizedType.match(/^([a-z ]+)\(\d+(?:,\s*\d+)?\)$/);
  if (precisionMatch) {
    return ALLOWED_POSTGRES_TYPES.has(precisionMatch[1].trim());
  }

  // Direct type check
  return ALLOWED_POSTGRES_TYPES.has(normalizedType);
}

/**
 * Validate a SQL default value - must be safe literal or expression
 * SECURITY: Prevents SQL injection via default values
 */
function validateDefaultValue(defaultValue: string): boolean {
  if (!defaultValue || typeof defaultValue !== 'string') return false;

  const normalized = defaultValue.trim();

  // Allow NULL
  if (normalized.toUpperCase() === 'NULL') return true;

  // Allow boolean literals
  if (/^(true|false)$/i.test(normalized)) return true;

  // Allow numeric literals (integers, decimals, scientific notation)
  if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(normalized)) return true;

  // Allow single-quoted strings (PostgreSQL string literals)
  // Must be properly quoted and not contain SQL injection patterns
  if (/^'[^']*'$/.test(normalized)) {
    // Check for dangerous patterns inside the string
    const innerValue = normalized.slice(1, -1);
    if (/[;'"]/.test(innerValue)) return false;
    return true;
  }

  // Allow common PostgreSQL functions
  const safeFunctions = [
    'now()', 'current_timestamp', 'current_date', 'current_time',
    'gen_random_uuid()', 'uuid_generate_v4()',
    "'{}'::jsonb", "'{}'::json", "'[]'::jsonb", "'[]'::json",
  ];
  if (safeFunctions.some(fn => normalized.toLowerCase() === fn.toLowerCase())) return true;

  // Allow array/JSON empty literals
  if (/^'\{\}'::jsonb?$/i.test(normalized) || /^'\[\]'::jsonb?$/i.test(normalized)) return true;

  // Reject everything else (no arbitrary expressions)
  return false;
}

// Safe identifier pattern - matches validateIdentifier in sqlValidator.ts
const safeIdentifierPattern = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

// Validation schemas
const querySchema = z.object({
  query: z.string().min(1).max(10000),
  params: z.array(z.unknown()).optional(),
});

const createTableSchema = z.object({
  name: z.string().min(1).max(63).regex(/^[a-z_][a-z0-9_]*$/, 'Table name must be lowercase alphanumeric with underscores'),
  columns: z.array(z.object({
    name: z.string().min(1).max(63).regex(safeIdentifierPattern, 'Column name must be alphanumeric with underscores'),
    type: z.string().refine(validateColumnType, { message: 'Invalid or unsupported PostgreSQL type' }),
    nullable: z.boolean().optional().default(true),
    default: z.string().optional().refine(
      (val) => val === undefined || validateDefaultValue(val),
      { message: 'Invalid default value - must be a safe literal or function' }
    ),
    primaryKey: z.boolean().optional(),
    unique: z.boolean().optional(),
    references: z.object({
      table: z.string().min(1).max(63).regex(safeIdentifierPattern, 'Referenced table name must be alphanumeric'),
      column: z.string().min(1).max(63).regex(safeIdentifierPattern, 'Referenced column name must be alphanumeric'),
    }).optional(),
  })).min(1),
  enableRls: z.boolean().optional().default(true),
});

const addColumnSchema = z.object({
  name: z.string().min(1).max(63).regex(safeIdentifierPattern, 'Column name must be alphanumeric with underscores'),
  type: z.string().refine(validateColumnType, { message: 'Invalid or unsupported PostgreSQL type' }),
  nullable: z.boolean().optional().default(true),
  default: z.string().optional().refine(
    (val) => val === undefined || validateDefaultValue(val),
    { message: 'Invalid default value - must be a safe literal or function' }
  ),
});

// GET /database/stats - Get database statistics
databaseRouter.get('/stats', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const schemaName = `tenant_${tenantSlug}`;

  const [tableCount] = await sql`
    SELECT COUNT(*)::int as count FROM information_schema.tables
    WHERE table_schema = ${schemaName} AND table_type = 'BASE TABLE'
  `;

  const [columnCount] = await sql`
    SELECT COUNT(*)::int as count FROM information_schema.columns
    WHERE table_schema = ${schemaName}
  `;

  const [rowCount] = await sql`
    SELECT COALESCE(SUM(n_live_tup), 0)::bigint as count
    FROM pg_stat_user_tables
    WHERE schemaname = ${schemaName}
  `;

  const [sizeResult] = await sql`
    SELECT COALESCE(SUM(pg_total_relation_size(quote_ident(schemaname) || '.' || quote_ident(tablename))), 0)::bigint as bytes
    FROM pg_tables WHERE schemaname = ${schemaName}
  `;

  const [connectionCount] = await sql`
    SELECT COUNT(*)::int as count FROM pg_stat_activity
    WHERE datname = current_database() AND state = 'active'
  `;

  return c.json({
    success: true,
    stats: {
      tables: tableCount.count,
      columns: columnCount.count,
      totalRows: Number(rowCount.count),
      sizeBytes: Number(sizeResult.bytes),
      sizeFormatted: formatBytes(Number(sizeResult.bytes)),
      activeConnections: connectionCount.count,
    },
  });
});

// GET /database/tables - List all tables
databaseRouter.get('/tables', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const schemaName = `tenant_${tenantSlug}`;

  const tables = await sql`
    SELECT
      t.table_name as name,
      COALESCE(s.n_live_tup, 0)::int as row_count,
      pg_total_relation_size(quote_ident(t.table_schema) || '.' || quote_ident(t.table_name))::bigint as size_bytes,
      CASE WHEN c.relrowsecurity THEN true ELSE false END as rls_enabled,
      (SELECT COUNT(*)::int FROM information_schema.columns col
       WHERE col.table_schema = t.table_schema AND col.table_name = t.table_name) as column_count
    FROM information_schema.tables t
    LEFT JOIN pg_stat_user_tables s ON s.schemaname = t.table_schema AND s.relname = t.table_name
    LEFT JOIN pg_class c ON c.relname = t.table_name AND c.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = t.table_schema)
    WHERE t.table_schema = ${schemaName} AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_name
  `;

  // Calculate total columns across all tables
  const totalColumns = tables.reduce((sum: number, t: any) => sum + (t.column_count || 0), 0);

  return c.json({
    success: true,
    totalColumns,
    tables: tables.map((t: any) => ({
      name: t.name,
      rowCount: t.row_count,
      columnCount: t.column_count,
      sizeBytes: Number(t.size_bytes),
      sizeFormatted: formatBytes(Number(t.size_bytes)),
      rlsEnabled: t.rls_enabled,
    })),
  });
});

// GET /database/tables/:tableName - Get table details with columns
databaseRouter.get('/tables/:tableName', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const schemaName = `tenant_${tenantSlug}`;

  // SECURITY: Validate table name (defense in depth)
  if (!validateIdentifier(tableName)) {
    return c.json({ error: 'Invalid table name' }, 400);
  }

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
        AND tc.table_name = ${tableName}
        AND tc.constraint_type = 'PRIMARY KEY'
    ) pk ON pk.column_name = c.column_name
    LEFT JOIN (
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = ${schemaName}
        AND tc.table_name = ${tableName}
        AND tc.constraint_type = 'UNIQUE'
    ) u ON u.column_name = c.column_name
    WHERE c.table_schema = ${schemaName} AND c.table_name = ${tableName}
    ORDER BY c.ordinal_position
  `;

  if (columns.length === 0) {
    return c.json({ error: 'Table not found' }, 404);
  }

  // Get row count
  const [stats] = await sql`
    SELECT n_live_tup::int as row_count
    FROM pg_stat_user_tables
    WHERE schemaname = ${schemaName} AND relname = ${tableName}
  `;

  // Get RLS policies
  const policies = await sql`
    SELECT polname as name, polcmd as operation
    FROM pg_policies
    WHERE schemaname = ${schemaName} AND tablename = ${tableName}
  `;

  return c.json({
    success: true,
    table: {
      name: tableName,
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
      policies: policies.map((p: any) => ({
        name: p.name,
        operation: p.operation,
      })),
    },
  });
});

// GET /database/tables/:tableName/data - Get table data
databaseRouter.get('/tables/:tableName/data', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const schemaName = `tenant_${tenantSlug}`;
  const limit = Math.min(parseInt(c.req.query('limit') || '100', 10), 1000);
  const offset = parseInt(c.req.query('offset') || '0', 10);
  const orderBy = c.req.query('orderBy') || 'id';
  const order = c.req.query('order') === 'asc' ? 'ASC' : 'DESC';

  // SECURITY FIX: Validate orderBy is a safe identifier pattern
  if (!validateIdentifier(orderBy)) {
    logger.warn({ tenantSlug, orderBy }, 'Invalid orderBy parameter rejected');
    return c.json({ error: 'Invalid orderBy parameter' }, 400);
  }

  // Validate table exists
  const [tableExists] = await sql`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = ${schemaName} AND table_name = ${tableName}
  `;

  if (!tableExists) {
    return c.json({ error: 'Table not found' }, 404);
  }

  // SECURITY FIX: Validate orderBy column exists in the table
  const [columnExists] = await sql`
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = ${schemaName}
      AND table_name = ${tableName}
      AND column_name = ${orderBy}
  `;

  if (!columnExists) {
    return c.json({ error: 'Invalid orderBy column - column does not exist' }, 400);
  }

  // Get data - now safe as orderBy is validated against actual schema
  const data = await sql`
    SELECT * FROM ${sql(schemaName)}.${sql(tableName)}
    ORDER BY ${sql(orderBy)} ${order === 'ASC' ? sql`ASC` : sql`DESC`}
    LIMIT ${limit} OFFSET ${offset}
  `;

  // Get total count
  const [countResult] = await sql`
    SELECT COUNT(*)::int as total FROM ${sql(schemaName)}.${sql(tableName)}
  `;

  return c.json({
    success: true,
    data: {
      rows: data,
      total: countResult.total,
      limit,
      offset,
    },
  });
});

// POST /database/query - Execute SQL query
databaseRouter.post('/query', requireRole('admin', 'service'), async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tenantId = c.get('tenantId');
  const schemaName = `tenant_${tenantSlug}`;

  try {
    const body = await c.req.json();
    const { query, params } = querySchema.parse(body);

    // SECURITY FIX: Validate query against blocked patterns
    const validation = validateQueryStrict(query);
    if (!validation.valid) {
      const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;
      logger.warn(
        { tenantSlug, error: validation.error, pattern: validation.blockedPattern },
        'SQL query blocked by security validator'
      );

      // Log security event for monitoring
      logSecurityEvent('security.sql_injection_blocked', {
        tenantId,
        userId: jwtPayload?.sub,
        ip: c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown',
        path: c.req.path,
        method: c.req.method,
        details: { pattern: validation.blockedPattern, error: validation.error },
      });

      return c.json({
        success: false,
        error: `Query rejected: ${validation.error}`,
      }, 400);
    }

    // SECURITY FIX: Block access to system schemas
    if (detectsSystemSchemaAccess(query)) {
      const jwtPayload = c.get('jwtPayload') as VaultbrixJWTPayload;
      logger.warn({ tenantSlug, query: query.slice(0, 200) }, 'System schema access attempt blocked');

      // Log security event for monitoring
      logSecurityEvent('security.system_schema_blocked', {
        tenantId,
        userId: jwtPayload?.sub,
        ip: c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown',
        path: c.req.path,
        method: c.req.method,
        details: { queryPreview: query.slice(0, 100) },
      });

      return c.json({
        success: false,
        error: 'Access to system schemas is not permitted',
      }, 403);
    }

    // Execute within tenant schema context using transaction
    const startTime = Date.now();
    const result = await sql.begin(async (tx) => {
      // Set schema search path within transaction
      await tx.unsafe(`SELECT set_config('search_path', $1, true)`, [schemaName + ', public']);

      // Execute the validated query
      if (params && params.length > 0) {
        return tx.unsafe(query, params as (string | number | boolean | null)[]);
      }
      return tx.unsafe(query);
    });
    const duration = Date.now() - startTime;

    logger.info(
      { tenantSlug, query: query.slice(0, 100), duration },
      'SQL query executed'
    );

    return c.json({
      success: true,
      result: {
        rows: result,
        rowCount: result.length,
        duration,
      },
    });
  } catch (error: any) {
    logger.error({ tenantSlug, error: error.message }, 'SQL query failed');

    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

// POST /database/tables - Create a new table
databaseRouter.post('/tables', requireRole('admin'), async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const schemaName = `tenant_${tenantSlug}`;

  try {
    const body = await c.req.json();
    const { name, columns, enableRls } = createTableSchema.parse(body);

    // Build column definitions
    const columnDefs = columns.map((col) => {
      let def = `"${col.name}" ${col.type}`;
      if (col.primaryKey) def += ' PRIMARY KEY';
      if (!col.nullable) def += ' NOT NULL';
      if (col.unique) def += ' UNIQUE';
      if (col.default) def += ` DEFAULT ${col.default}`;
      if (col.references) {
        def += ` REFERENCES "${schemaName}"."${col.references.table}"("${col.references.column}")`;
      }
      return def;
    }).join(', ');

    // Create table
    await sql.unsafe(`
      CREATE TABLE "${schemaName}"."${name}" (
        ${columnDefs}
      )
    `);

    // Enable RLS if requested
    if (enableRls) {
      await sql.unsafe(`ALTER TABLE "${schemaName}"."${name}" ENABLE ROW LEVEL SECURITY`);
    }

    logger.info({ tenantSlug, tableName: name }, 'Table created');

    // Return the created table object (frontend expects this)
    const table = {
      name,
      rowCount: 0,
      columnCount: columns.length,
      sizeBytes: 0,
      sizeFormatted: '0 B',
      rlsEnabled: enableRls ?? true,
      columns: columns.map((col) => ({
        name: col.name,
        type: col.type,
        nullable: col.nullable ?? true,
        default: col.default,
        isPrimaryKey: col.primaryKey ?? false,
        isUnique: col.unique ?? false,
      })),
    };

    return c.json({
      success: true,
      message: `Table ${name} created`,
      table,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('already exists')) {
      return c.json({ error: 'Table already exists' }, 409);
    }
    throw error;
  }
});

// POST /database/tables/:tableName/columns - Add column to table
databaseRouter.post('/tables/:tableName/columns', requireRole('admin'), async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const schemaName = `tenant_${tenantSlug}`;

  try {
    const body = await c.req.json();
    const { name, type, nullable, default: defaultValue } = addColumnSchema.parse(body);

    let alterSql = `ALTER TABLE "${schemaName}"."${tableName}" ADD COLUMN "${name}" ${type}`;
    if (!nullable) alterSql += ' NOT NULL';
    if (defaultValue) alterSql += ` DEFAULT ${defaultValue}`;

    await sql.unsafe(alterSql);

    logger.info({ tenantSlug, tableName, columnName: name }, 'Column added');

    return c.json({
      success: true,
      message: `Column ${name} added to ${tableName}`,
    }, 201);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    if (error.message?.includes('already exists')) {
      return c.json({ error: 'Column already exists' }, 409);
    }
    throw error;
  }
});

// DELETE /database/tables/:tableName - Drop a table
databaseRouter.delete('/tables/:tableName', requireRole('admin'), async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const schemaName = `tenant_${tenantSlug}`;
  const cascade = c.req.query('cascade') === 'true';

  try {
    // SECURITY FIX: Validate table name
    if (!validateIdentifier(tableName)) {
      logger.warn({ tenantSlug, tableName }, 'Invalid table name in DROP rejected');
      return c.json({ error: 'Invalid table name' }, 400);
    }

    // SECURITY FIX: Verify table exists in tenant schema (prevents schema escape)
    const [tableExists] = await sql`
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    `;
    if (!tableExists) {
      return c.json({ error: 'Table not found' }, 404);
    }

    await sql.unsafe(`
      DROP TABLE "${schemaName}"."${tableName}" ${cascade ? 'CASCADE' : ''}
    `);

    logger.info({ tenantSlug, tableName, cascade }, 'Table dropped');

    return c.json({
      success: true,
      message: `Table ${tableName} dropped`,
    });
  } catch (error: any) {
    if (error.message?.includes('does not exist')) {
      return c.json({ error: 'Table not found' }, 404);
    }
    if (error.message?.includes('depends on')) {
      return c.json({
        error: 'Table has dependencies. Use cascade=true to force drop.',
      }, 400);
    }
    throw error;
  }
});

// POST /database/tables/:tableName/data - Insert row
databaseRouter.post('/tables/:tableName/data', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const schemaName = `tenant_${tenantSlug}`;

  try {
    // SECURITY FIX: Validate table name
    if (!validateIdentifier(tableName)) {
      logger.warn({ tenantSlug, tableName }, 'Invalid table name in INSERT rejected');
      return c.json({ error: 'Invalid table name' }, 400);
    }

    const body = await c.req.json();

    // SECURITY FIX: Validate column names from request body
    const columns = Object.keys(body);
    for (const col of columns) {
      if (!validateIdentifier(col)) {
        logger.warn({ tenantSlug, tableName, column: col }, 'Invalid column name in INSERT rejected');
        return c.json({ error: `Invalid column name: ${col}` }, 400);
      }
    }

    // SECURITY FIX: Verify columns exist in the actual table schema
    const validColumns = await sql`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    `;
    const validColumnNames = new Set(validColumns.map((c: any) => c.column_name));

    for (const col of columns) {
      if (!validColumnNames.has(col)) {
        return c.json({ error: `Column '${col}' does not exist in table '${tableName}'` }, 400);
      }
    }

    // Build insert query - now safe as columns are validated
    const values = Object.values(body);
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

    const result = await sql.unsafe(`
      INSERT INTO "${schemaName}"."${tableName}" (${columns.map(col => `"${col}"`).join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `, values as (string | number | boolean | null)[]);

    logger.info({ tenantSlug, tableName }, 'Row inserted');

    return c.json({
      success: true,
      row: result[0],
    }, 201);
  } catch (error: any) {
    throw error;
  }
});

// PATCH /database/tables/:tableName/data/:id - Update row
databaseRouter.patch('/tables/:tableName/data/:id', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const id = c.req.param('id');
  const schemaName = `tenant_${tenantSlug}`;

  try {
    // SECURITY FIX: Validate table name
    if (!validateIdentifier(tableName)) {
      logger.warn({ tenantSlug, tableName }, 'Invalid table name in UPDATE rejected');
      return c.json({ error: 'Invalid table name' }, 400);
    }

    const body = await c.req.json();

    // SECURITY FIX: Validate column names from request body
    const columns = Object.keys(body);
    if (columns.length === 0) {
      return c.json({ error: 'No columns to update' }, 400);
    }

    for (const col of columns) {
      if (!validateIdentifier(col)) {
        logger.warn({ tenantSlug, tableName, column: col }, 'Invalid column name in UPDATE rejected');
        return c.json({ error: `Invalid column name: ${col}` }, 400);
      }
    }

    // SECURITY FIX: Verify columns exist in the actual table schema
    const validColumns = await sql`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    `;
    const validColumnNames = new Set(validColumns.map((c: any) => c.column_name));

    for (const col of columns) {
      if (!validColumnNames.has(col)) {
        return c.json({ error: `Column '${col}' does not exist in table '${tableName}'` }, 400);
      }
    }

    // Build update query - now safe as columns are validated
    const values = Object.values(body);
    const setClause = columns.map((col, i) => `"${col}" = $${i + 1}`).join(', ');

    const result = await sql.unsafe(`
      UPDATE "${schemaName}"."${tableName}"
      SET ${setClause}
      WHERE id = $${columns.length + 1}
      RETURNING *
    `, [...values, id] as (string | number | boolean | null)[]);

    if (result.length === 0) {
      return c.json({ error: 'Row not found' }, 404);
    }

    logger.info({ tenantSlug, tableName, id }, 'Row updated');

    return c.json({
      success: true,
      row: result[0],
    });
  } catch (error: any) {
    throw error;
  }
});

// DELETE /database/tables/:tableName/data/:id - Delete row
databaseRouter.delete('/tables/:tableName/data/:id', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const tableName = c.req.param('tableName');
  const id = c.req.param('id');
  const schemaName = `tenant_${tenantSlug}`;

  try {
    // SECURITY FIX: Validate table name
    if (!validateIdentifier(tableName)) {
      logger.warn({ tenantSlug, tableName }, 'Invalid table name in DELETE row rejected');
      return c.json({ error: 'Invalid table name' }, 400);
    }

    // SECURITY FIX: Verify table exists in tenant schema
    const [tableExists] = await sql`
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    `;
    if (!tableExists) {
      return c.json({ error: 'Table not found' }, 404);
    }

    const result = await sql.unsafe(`
      DELETE FROM "${schemaName}"."${tableName}"
      WHERE id = $1
      RETURNING id
    `, [id]);

    if (result.length === 0) {
      return c.json({ error: 'Row not found' }, 404);
    }

    logger.info({ tenantSlug, tableName, id }, 'Row deleted');

    return c.json({
      success: true,
      message: 'Row deleted',
    });
  } catch (error: any) {
    throw error;
  }
});

// POST /database/refresh-schema - Refresh schema cache
databaseRouter.post('/refresh-schema', async (c) => {
  const tenantSlug = c.get('tenantSlug');
  const schemaName = `tenant_${tenantSlug}`;

  // Analyze all tables to update statistics
  const tables = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = ${schemaName} AND table_type = 'BASE TABLE'
  `;

  for (const table of tables) {
    await sql.unsafe(`ANALYZE "${schemaName}"."${table.table_name}"`);
  }

  logger.info({ tenantSlug, tableCount: tables.length }, 'Schema refreshed');

  return c.json({
    success: true,
    message: `Schema refreshed (${tables.length} tables analyzed)`,
  });
});

// GET /database/recent-queries - Get recent query history
databaseRouter.get('/recent-queries', async (c) => {
  const tenantSlug = c.get('tenantSlug');

  const queries = await sql`
    SELECT
      query,
      calls,
      total_exec_time / calls as avg_time_ms,
      rows / calls as avg_rows
    FROM pg_stat_statements
    WHERE query LIKE ${'%tenant_' + tenantSlug + '%'}
    ORDER BY total_exec_time DESC
    LIMIT 20
  `;

  return c.json({
    success: true,
    queries: queries.map((q: any) => ({
      query: q.query.slice(0, 200),
      calls: q.calls,
      avgTimeMs: Math.round(q.avg_time_ms * 100) / 100,
      avgRows: Math.round(q.avg_rows),
    })),
  });
});

// Helper function
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
