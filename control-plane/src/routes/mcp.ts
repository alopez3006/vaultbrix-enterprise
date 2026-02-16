import { Hono } from 'hono';
import { sql } from '../db/queries';
import {
  introspectSchema,
  generateContext,
  cacheIntrospection,
  getCachedIntrospection,
  getAgentMemory,
  addAgentMemory,
} from '../services/snipara';
import { validateIdentifier, validateQuery } from '../lib/sqlValidator';

const app = new Hono();

/**
 * MCP Server Info - returns capabilities
 */
app.get('/:tenantSlug', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  // Validate tenant exists
  const tenant = await sql`
    SELECT id, slug, name, status, snipara_project_id, snipara_mcp_endpoint
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  return c.json({
    name: `vaultbrix-${tenantSlug}`,
    version: '1.0.0',
    protocol: 'mcp',
    capabilities: {
      resources: true,
      tools: true,
      prompts: true,
    },
    tenant: {
      slug: tenant[0].slug,
      name: tenant[0].name,
      projectId: tenant[0].snipara_project_id,
    },
  });
});

/**
 * Get schema context - the main Context Engine endpoint
 */
app.get('/:tenantSlug/context', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');
  const forceRefresh = c.req.query('refresh') === 'true';

  // Validate tenant
  const tenant = await sql`
    SELECT id, slug, status
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  const tenantId = tenant[0].id;
  const schemaName = `tenant_${tenantSlug}`;

  // Check cache first
  let schema = forceRefresh ? null : await getCachedIntrospection(tenantId, schemaName);

  // Validate cached schema has required properties
  if (schema && (!schema.tables || !Array.isArray(schema.tables))) {
    schema = null; // Force refresh if cache is malformed
  }

  if (!schema) {
    // Introspect fresh
    schema = await introspectSchema(schemaName);
    const contextResult = generateContext(schema, tenantSlug);
    await cacheIntrospection(tenantId, schemaName, schema, contextResult.tokenEstimate);

    // Update sync timestamp
    await sql`
      UPDATE _vaultbrix.tenants
      SET snipara_last_sync = now(),
          snipara_context_tokens = ${contextResult.tokenEstimate}
      WHERE id = ${tenantId}::uuid
    `;
  }

  const contextResult = generateContext(schema, tenantSlug);

  return c.json({
    success: true,
    tenant: tenantSlug,
    schema: {
      tables: schema.totalTables,
      columns: schema.totalColumns,
      introspectedAt: schema.introspectedAt,
    },
    context: contextResult.context,
    tokenEstimate: contextResult.tokenEstimate,
    compressionRatio: `${contextResult.compressionRatio}%`,
    sources: contextResult.sources.length,
  });
});

/**
 * Get raw schema info (for debugging/advanced use)
 */
app.get('/:tenantSlug/schema', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  // Validate tenant
  const tenant = await sql`
    SELECT id, status
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  const schemaName = `tenant_${tenantSlug}`;
  const schema = await introspectSchema(schemaName);

  return c.json({
    success: true,
    tenant: tenantSlug,
    schema,
  });
});

/**
 * Get Agent Memory
 */
app.get('/:tenantSlug/memory', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  const tenant = await sql`
    SELECT id, status
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  const memory = await getAgentMemory(tenant[0].id);

  return c.json({
    success: true,
    tenant: tenantSlug,
    memory,
    count: memory.length,
  });
});

/**
 * Add to Agent Memory
 */
app.post('/:tenantSlug/memory', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');
  const body = await c.req.json();

  const { type, content, source } = body;

  if (!type || !content) {
    return c.json({ error: 'type and content are required' }, 400);
  }

  const tenant = await sql`
    SELECT id, status
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  const result = await addAgentMemory(tenant[0].id, type, content, source);

  return c.json({
    success: true,
    tenant: tenantSlug,
    memory: result[0],
  }, 201);
});

/**
 * MCP Tools endpoint - list available tools
 */
app.get('/:tenantSlug/tools', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  return c.json({
    tools: [
      {
        name: 'get_schema_context',
        description: 'Get optimized context about the database schema including tables, columns, relationships, and indexes',
        inputSchema: {
          type: 'object',
          properties: {
            refresh: {
              type: 'boolean',
              description: 'Force refresh the schema introspection',
            },
          },
        },
      },
      {
        name: 'query_table',
        description: 'Query data from a specific table with optional filters',
        inputSchema: {
          type: 'object',
          properties: {
            table: { type: 'string', description: 'Table name' },
            limit: { type: 'number', description: 'Max rows to return' },
            where: { type: 'string', description: 'SQL WHERE clause' },
          },
          required: ['table'],
        },
      },
      {
        name: 'get_table_stats',
        description: 'Get statistics about a table including row count, size, and index usage',
        inputSchema: {
          type: 'object',
          properties: {
            table: { type: 'string', description: 'Table name' },
          },
          required: ['table'],
        },
      },
      {
        name: 'add_memory',
        description: 'Add a convention, decision, or fact to the Agent Memory',
        inputSchema: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['convention', 'decision', 'fact'] },
            content: { type: 'string', description: 'The memory content' },
            source: { type: 'string', description: 'Where this was learned from' },
          },
          required: ['type', 'content'],
        },
      },
    ],
  });
});

/**
 * MCP Tool execution endpoint
 */
app.post('/:tenantSlug/tools/:toolName', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');
  const toolName = c.req.param('toolName');
  const body = await c.req.json();

  const tenant = await sql`
    SELECT id, status
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  const schemaName = `tenant_${tenantSlug}`;

  switch (toolName) {
    case 'get_schema_context': {
      const schema = await introspectSchema(schemaName);
      const contextResult = generateContext(schema, tenantSlug);
      return c.json({
        success: true,
        result: {
          context: contextResult.context,
          tokenEstimate: contextResult.tokenEstimate,
          sources: contextResult.sources,
        },
      });
    }

    case 'query_table': {
      const { table, limit = 10, filters } = body;
      if (!table) {
        return c.json({ error: 'table is required' }, 400);
      }

      // SECURITY FIX: Validate table name
      if (!validateIdentifier(table)) {
        return c.json({ error: 'Invalid table name' }, 400);
      }

      // SECURITY FIX: Verify table exists in tenant schema
      const [tableExists] = await sql`
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = ${schemaName} AND table_name = ${table}
      `;
      if (!tableExists) {
        return c.json({ error: 'Table not found' }, 404);
      }

      try {
        // Build safe parameterized query
        const safeLimit = Math.min(Math.max(1, limit), 100);

        // SECURITY FIX: Use parameterized filters instead of raw WHERE clause
        // filters format: { column: value, ... } for simple equality filters
        if (filters && typeof filters === 'object') {
          const filterColumns = Object.keys(filters);

          // Validate filter column names
          for (const col of filterColumns) {
            if (!validateIdentifier(col)) {
              return c.json({ error: `Invalid filter column: ${col}` }, 400);
            }
          }

          // Verify filter columns exist in table
          const validColumns = await sql`
            SELECT column_name FROM information_schema.columns
            WHERE table_schema = ${schemaName} AND table_name = ${table}
          `;
          const validColumnNames = new Set(validColumns.map((c: any) => c.column_name));

          for (const col of filterColumns) {
            if (!validColumnNames.has(col)) {
              return c.json({ error: `Filter column '${col}' does not exist` }, 400);
            }
          }

          // Build parameterized WHERE clause
          const filterValues = Object.values(filters);
          const whereClause = filterColumns.map((col, i) => `"${col}" = $${i + 1}`).join(' AND ');

          const result = await sql.unsafe(`
            SELECT * FROM "${schemaName}"."${table}"
            WHERE ${whereClause}
            LIMIT ${safeLimit}
          `, filterValues as (string | number | boolean | null)[]);

          return c.json({
            success: true,
            result: {
              rows: result,
              count: result.length,
              source: `[source: ${schemaName}.${table}]`,
            },
          });
        }

        // No filters - simple SELECT with limit
        const result = await sql`
          SELECT * FROM ${sql(schemaName)}.${sql(table)}
          LIMIT ${safeLimit}
        `;

        return c.json({
          success: true,
          result: {
            rows: result,
            count: result.length,
            source: `[source: ${schemaName}.${table}]`,
          },
        });
      } catch (error: any) {
        return c.json({ error: error.message }, 400);
      }
    }

    case 'get_table_stats': {
      const { table } = body;
      if (!table) {
        return c.json({ error: 'table is required' }, 400);
      }

      const stats = await sql`
        SELECT
          schemaname,
          relname as table_name,
          n_live_tup as row_count,
          n_dead_tup as dead_rows,
          last_vacuum,
          last_autovacuum,
          last_analyze,
          seq_scan,
          idx_scan
        FROM pg_stat_user_tables
        WHERE schemaname = ${schemaName}
          AND relname = ${table}
      `;

      if (stats.length === 0) {
        return c.json({ error: 'Table not found' }, 404);
      }

      return c.json({
        success: true,
        result: {
          ...stats[0],
          source: `[source: pg_stat_user_tables, ${schemaName}.${table}]`,
        },
      });
    }

    case 'add_memory': {
      const { type, content, source } = body;
      const result = await addAgentMemory(tenant[0].id, type, content, source);
      return c.json({
        success: true,
        result: {
          memory: result[0],
        },
      });
    }

    default:
      return c.json({ error: `Unknown tool: ${toolName}` }, 404);
  }
});

/**
 * SSE endpoint for real-time context updates (MCP transport)
 */
app.get('/:tenantSlug/sse', async (c) => {
  const tenantSlug = c.req.param('tenantSlug');

  // Validate tenant
  const tenant = await sql`
    SELECT id, status
    FROM _vaultbrix.tenants
    WHERE slug = ${tenantSlug} AND status = 'active'
  `;

  if (tenant.length === 0) {
    return c.json({ error: 'Tenant not found or inactive' }, 404);
  }

  // Return SSE connection info
  return c.json({
    message: 'SSE endpoint available',
    tenant: tenantSlug,
    hint: 'Connect via EventSource for real-time updates',
  });
});

export const mcpRouter = app;
