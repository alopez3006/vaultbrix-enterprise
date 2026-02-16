import { sql } from '../db/queries';
import { nanoid } from 'nanoid';

export interface SchemaInfo {
  tables: TableInfo[];
  totalColumns: number;
  totalTables: number;
  introspectedAt: string;
}

export interface TableInfo {
  name: string;
  columns: ColumnInfo[];
  primaryKey: string[];
  foreignKeys: ForeignKeyInfo[];
  indexes: IndexInfo[];
  rowCount: number;
  comment?: string;
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue?: string;
  comment?: string;
}

export interface ForeignKeyInfo {
  column: string;
  referencesTable: string;
  referencesColumn: string;
}

export interface IndexInfo {
  name: string;
  columns: string[];
  unique: boolean;
}

export interface ContextResult {
  tenantSlug: string;
  schemaName: string;
  context: string;
  tokenEstimate: number;
  compressionRatio: number;
  sources: ContextSource[];
}

export interface ContextSource {
  type: 'table' | 'column' | 'index' | 'fk' | 'stat';
  reference: string;
}

/**
 * Introspect a tenant's schema and return structured info
 */
export async function introspectSchema(schemaName: string): Promise<SchemaInfo> {
  // Get all tables
  const tables = await sql`
    SELECT
      t.table_name,
      obj_description((quote_ident(t.table_schema) || '.' || quote_ident(t.table_name))::regclass) as comment
    FROM information_schema.tables t
    WHERE t.table_schema = ${schemaName}
      AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_name
  `;

  const tableInfos: TableInfo[] = [];

  for (const table of tables) {
    // Get columns
    const columns = await sql`
      SELECT
        c.column_name,
        c.data_type,
        c.is_nullable,
        c.column_default,
        col_description((quote_ident(c.table_schema) || '.' || quote_ident(c.table_name))::regclass, c.ordinal_position) as comment
      FROM information_schema.columns c
      WHERE c.table_schema = ${schemaName}
        AND c.table_name = ${table.table_name}
      ORDER BY c.ordinal_position
    `;

    // Get primary key
    const tableFQN = `${schemaName}.${table.table_name}`;
    const pk = await sql`
      SELECT a.attname
      FROM pg_index i
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
      WHERE i.indrelid = ${tableFQN}::regclass
        AND i.indisprimary
    `;

    // Get foreign keys
    const fks = await sql`
      SELECT
        kcu.column_name,
        ccu.table_name AS references_table,
        ccu.column_name AS references_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = ${schemaName}
        AND tc.table_name = ${table.table_name}
    `;

    // Get indexes
    const indexes = await sql`
      SELECT
        i.relname as index_name,
        array_agg(a.attname ORDER BY array_position(ix.indkey, a.attnum)) as columns,
        ix.indisunique as is_unique
      FROM pg_class t
      JOIN pg_index ix ON t.oid = ix.indrelid
      JOIN pg_class i ON i.oid = ix.indexrelid
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = ${schemaName}
        AND t.relname = ${table.table_name}
        AND NOT ix.indisprimary
      GROUP BY i.relname, ix.indisunique
    `;

    // Get row count estimate
    const rowCount = await sql`
      SELECT reltuples::bigint as estimate
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = ${schemaName}
        AND c.relname = ${table.table_name}
    `;

    tableInfos.push({
      name: table.table_name,
      comment: table.comment,
      columns: columns.map(c => ({
        name: c.column_name,
        type: c.data_type,
        nullable: c.is_nullable === 'YES',
        defaultValue: c.column_default,
        comment: c.comment,
      })),
      primaryKey: pk.map(p => p.attname),
      foreignKeys: fks.map(fk => ({
        column: fk.column_name,
        referencesTable: fk.references_table,
        referencesColumn: fk.references_column,
      })),
      indexes: indexes.map(idx => ({
        name: idx.index_name,
        columns: idx.columns,
        unique: idx.is_unique,
      })),
      rowCount: rowCount[0]?.estimate || 0,
    });
  }

  return {
    tables: tableInfos,
    totalTables: tableInfos.length,
    totalColumns: tableInfos.reduce((sum, t) => sum + t.columns.length, 0),
    introspectedAt: new Date().toISOString(),
  };
}

/**
 * Generate optimized context string from schema info
 * This is the "Context Optimizer" from the Snipara concept
 */
export function generateContext(schema: SchemaInfo, tenantSlug: string): ContextResult {
  const sources: ContextSource[] = [];
  const lines: string[] = [];

  lines.push(`# Schema: tenant_${tenantSlug}`);
  lines.push(`# Introspected: ${schema.introspectedAt}`);
  lines.push(`# Tables: ${schema.totalTables}, Columns: ${schema.totalColumns}`);
  lines.push('');

  for (const table of schema.tables) {
    sources.push({ type: 'table', reference: `${tenantSlug}.${table.name}` });

    lines.push(`## Table: ${table.name}`);
    if (table.comment) {
      lines.push(`-- ${table.comment}`);
    }
    lines.push(`-- Rows: ~${table.rowCount.toLocaleString()}`);
    lines.push('');

    // Columns
    lines.push('Columns:');
    for (const col of table.columns) {
      sources.push({ type: 'column', reference: `${table.name}.${col.name}` });
      let colLine = `  - ${col.name}: ${col.type}`;
      if (!col.nullable) colLine += ' NOT NULL';
      if (col.defaultValue) colLine += ` DEFAULT ${col.defaultValue}`;
      if (col.comment) colLine += ` -- ${col.comment}`;
      lines.push(colLine);
    }
    lines.push('');

    // Primary Key
    if (table.primaryKey.length > 0) {
      lines.push(`Primary Key: (${table.primaryKey.join(', ')})`);
    }

    // Foreign Keys
    if (table.foreignKeys.length > 0) {
      lines.push('Foreign Keys:');
      for (const fk of table.foreignKeys) {
        sources.push({ type: 'fk', reference: `${table.name}.${fk.column} -> ${fk.referencesTable}` });
        lines.push(`  - ${fk.column} -> ${fk.referencesTable}(${fk.referencesColumn})`);
      }
    }

    // Indexes
    if (table.indexes.length > 0) {
      lines.push('Indexes:');
      for (const idx of table.indexes) {
        sources.push({ type: 'index', reference: idx.name });
        const unique = idx.unique ? 'UNIQUE ' : '';
        lines.push(`  - ${unique}${idx.name} ON (${idx.columns.join(', ')})`);
      }
    }

    lines.push('');
  }

  const context = lines.join('\n');

  // Estimate tokens (~4 chars per token for English text)
  const tokenEstimate = Math.ceil(context.length / 4);

  // Calculate compression ratio (raw SQL schema is typically ~10x larger)
  const rawEstimate = schema.totalColumns * 100 + schema.totalTables * 500;
  const compressionRatio = rawEstimate > 0 ? (1 - context.length / rawEstimate) * 100 : 0;

  return {
    tenantSlug,
    schemaName: `tenant_${tenantSlug}`,
    context,
    tokenEstimate,
    compressionRatio: Math.max(0, Math.round(compressionRatio)),
    sources,
  };
}

/**
 * Cache the introspection result
 */
export async function cacheIntrospection(tenantId: string, schemaName: string, schema: SchemaInfo, tokenCount: number) {
  await sql`
    INSERT INTO _vaultbrix.schema_cache (tenant_id, schema_name, introspection_data, token_count, updated_at)
    VALUES (${tenantId}::uuid, ${schemaName}, ${JSON.stringify(schema)}, ${tokenCount}, now())
    ON CONFLICT (tenant_id, schema_name)
    DO UPDATE SET
      introspection_data = EXCLUDED.introspection_data,
      token_count = EXCLUDED.token_count,
      updated_at = now()
  `;
}

/**
 * Get cached introspection if recent
 */
export async function getCachedIntrospection(tenantId: string, schemaName: string, maxAgeMinutes = 5): Promise<SchemaInfo | null> {
  const intervalStr = `${maxAgeMinutes} minutes`;
  const result = await sql`
    SELECT introspection_data
    FROM _vaultbrix.schema_cache
    WHERE tenant_id = ${tenantId}::uuid
      AND schema_name = ${schemaName}
      AND updated_at > now() - ${intervalStr}::interval
  `;

  return result.length > 0 ? result[0].introspection_data as SchemaInfo : null;
}

/**
 * Initialize Snipara for a tenant
 */
export async function initializeSniparaForTenant(tenantId: string, tenantSlug: string) {
  const sniparaProjectId = `vb_${nanoid(12)}`;
  // Use API_BASE_URL for production, fallback to localhost for dev
  const apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:4100';
  const mcpEndpoint = `${apiBaseUrl}/mcp/${tenantSlug}`;

  // Update tenant with Snipara info
  await sql`
    UPDATE _vaultbrix.tenants
    SET snipara_project_id = ${sniparaProjectId},
        snipara_mcp_endpoint = ${mcpEndpoint}
    WHERE id = ${tenantId}::uuid
  `;

  // Perform initial introspection
  const schemaName = `tenant_${tenantSlug}`;
  const schema = await introspectSchema(schemaName);
  const contextResult = generateContext(schema, tenantSlug);

  // Cache it
  await cacheIntrospection(tenantId, schemaName, schema, contextResult.tokenEstimate);

  // Update sync timestamp and token count
  await sql`
    UPDATE _vaultbrix.tenants
    SET snipara_last_sync = now(),
        snipara_context_tokens = ${contextResult.tokenEstimate}
    WHERE id = ${tenantId}::uuid
  `;

  // Add initial conventions to Agent Memory
  const conventions = detectConventions(schema);
  for (const conv of conventions) {
    await sql`
      INSERT INTO _vaultbrix.agent_memory (tenant_id, memory_type, content, source, verified)
      VALUES (${tenantId}::uuid, 'convention', ${conv.content}, ${conv.source}, true)
    `;
  }

  return {
    projectId: sniparaProjectId,
    mcpEndpoint,
    schema,
    context: contextResult,
    conventions,
  };
}

/**
 * Detect naming conventions and patterns from schema
 */
function detectConventions(schema: SchemaInfo): Array<{ content: string; source: string }> {
  const conventions: Array<{ content: string; source: string }> = [];

  // Check ID column type
  const idTypes = new Set<string>();
  for (const table of schema.tables) {
    const idCol = table.columns.find(c => c.name === 'id');
    if (idCol) idTypes.add(idCol.type);
  }
  if (idTypes.size === 1) {
    const idType = [...idTypes][0];
    conventions.push({
      content: `Primary keys use ${idType.toUpperCase()} type`,
      source: 'schema introspection - all id columns',
    });
  }

  // Check timestamp columns
  const hasCreatedAt = schema.tables.every(t => t.columns.some(c => c.name === 'created_at'));
  if (hasCreatedAt) {
    conventions.push({
      content: 'All tables have created_at timestamp column',
      source: 'schema introspection - timestamp pattern',
    });
  }

  // Check naming convention (snake_case vs camelCase)
  const allColumns = schema.tables.flatMap(t => t.columns.map(c => c.name));
  const snakeCaseCount = allColumns.filter(n => n.includes('_')).length;
  if (snakeCaseCount / allColumns.length > 0.8) {
    conventions.push({
      content: 'Naming convention: snake_case for columns',
      source: 'schema introspection - naming analysis',
    });
  }

  return conventions;
}

/**
 * Get Agent Memory for a tenant
 */
export async function getAgentMemory(tenantId: string) {
  return await sql`
    SELECT id, memory_type, content, source, verified, created_at
    FROM _vaultbrix.agent_memory
    WHERE tenant_id = ${tenantId}::uuid
    ORDER BY created_at DESC
  `;
}

/**
 * Add to Agent Memory
 */
export async function addAgentMemory(tenantId: string, memoryType: string, content: string, source?: string) {
  return await sql`
    INSERT INTO _vaultbrix.agent_memory (tenant_id, memory_type, content, source)
    VALUES (${tenantId}::uuid, ${memoryType}, ${content}, ${source || null})
    RETURNING id, memory_type, content, source, created_at
  `;
}
