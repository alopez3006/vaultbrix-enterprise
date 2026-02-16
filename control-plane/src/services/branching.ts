/**
 * Vaultbrix Database Branching Service
 * =====================================
 * Implements Neon-style database branching with copy-on-write semantics.
 * Part of Feature 1: Database Branching implementation.
 */

import { sql } from '../db/queries';
import {
  quoteIdentifier,
  quoteQualifiedIdentifier,
  validateTenantSchema,
  validateBranchSchema,
} from '../lib/sqlValidator';
import type {
  Branch,
  BranchStatus,
  CreateBranchInput,
  MergeBranchInput,
  BranchDiff,
  TableModification,
  DiffWarning,
  BreakingChange,
} from '../types/competitive-features';

/**
 * Validates and quotes a schema name (tenant or branch)
 * Throws if the schema name doesn't match expected patterns
 */
function safeQuoteSchema(schemaName: string): string {
  if (!validateTenantSchema(schemaName) && !validateBranchSchema(schemaName)) {
    throw new Error(`Invalid schema name: ${schemaName}. Must match tenant_ or branch_ pattern.`);
  }
  return quoteIdentifier(schemaName);
}

export interface BranchResult {
  id: string;
  tenantId: string;
  name: string;
  parentBranchId: string | null;
  schemaName: string;
  status: BranchStatus;
  gitRef: string | null;
  prNumber: number | null;
  autoDelete: boolean;
  ttlHours: number | null;
  createdAt: Date;
}

export const branchingService = {
  /**
   * Create a new database branch
   */
  async createBranch(
    tenantId: string,
    input: CreateBranchInput
  ): Promise<BranchResult> {
    const {
      name,
      parent_branch_id,
      git_ref,
      pr_number,
      auto_delete = false,
      ttl_hours,
      include_data = true,
      metadata = {},
    } = input;

    // Generate unique schema name for the branch
    const schemaName = `branch_${tenantId.slice(0, 8)}_${name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`;

    // Create branch record
    const [branch] = await sql`
      INSERT INTO _vaultbrix.branches (
        tenant_id,
        name,
        parent_branch_id,
        schema_name,
        status,
        git_ref,
        pr_number,
        auto_delete,
        ttl_hours,
        metadata
      )
      VALUES (
        ${tenantId}::uuid,
        ${name},
        ${parent_branch_id ?? null}::uuid,
        ${schemaName},
        'creating',
        ${git_ref ?? null},
        ${pr_number ?? null},
        ${auto_delete},
        ${ttl_hours ?? null},
        ${JSON.stringify(metadata)}
      )
      RETURNING *
    `;

    // Get source schema (parent branch or main tenant schema)
    let sourceSchema: string;
    if (parent_branch_id) {
      const [parentBranch] = await sql`
        SELECT schema_name FROM _vaultbrix.branches
        WHERE id = ${parent_branch_id}::uuid AND tenant_id = ${tenantId}::uuid
      `;
      sourceSchema = parentBranch?.schema_name || `tenant_${tenantId}`;
    } else {
      sourceSchema = `tenant_${tenantId}`;
    }

    try {
      // Create branch schema by cloning source schema
      await this.cloneSchema(sourceSchema, schemaName, include_data);

      // Update branch status to ready
      await sql`
        UPDATE _vaultbrix.branches
        SET status = 'ready', source_snapshot_at = now()
        WHERE id = ${branch.id}::uuid
      `;

      return this.formatBranch({ ...branch, status: 'ready' });
    } catch (error) {
      // Mark branch as failed
      await sql`
        UPDATE _vaultbrix.branches
        SET status = 'deleted', deleted_at = now()
        WHERE id = ${branch.id}::uuid
      `;
      throw error;
    }
  },

  /**
   * Clone a schema (copy-on-write for branches)
   */
  async cloneSchema(
    sourceSchema: string,
    targetSchema: string,
    includeData: boolean
  ): Promise<void> {
    // SECURITY: Validate and quote schema names to prevent SQL injection
    const quotedSource = safeQuoteSchema(sourceSchema);
    const quotedTarget = safeQuoteSchema(targetSchema);

    // Create target schema
    await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS ${quotedTarget}`);

    // Get all tables from source schema
    const tables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = ${sourceSchema}
        AND table_type = 'BASE TABLE'
    `;

    for (const { table_name } of tables) {
      // SECURITY: Quote table names from database catalog
      const quotedTable = quoteIdentifier(table_name);
      const quotedSourceTable = `${quotedSource}.${quotedTable}`;
      const quotedTargetTable = `${quotedTarget}.${quotedTable}`;

      if (includeData) {
        // Clone table with data
        await sql.unsafe(`
          CREATE TABLE ${quotedTargetTable}
          (LIKE ${quotedSourceTable} INCLUDING ALL)
        `);
        await sql.unsafe(`
          INSERT INTO ${quotedTargetTable}
          SELECT * FROM ${quotedSourceTable}
        `);
      } else {
        // Clone table structure only
        await sql.unsafe(`
          CREATE TABLE ${quotedTargetTable}
          (LIKE ${quotedSourceTable} INCLUDING ALL)
        `);
      }

      // Enable RLS on new table
      await sql.unsafe(`
        ALTER TABLE ${quotedTargetTable} ENABLE ROW LEVEL SECURITY
      `);
    }

    // Copy views
    const views = await sql`
      SELECT table_name, view_definition
      FROM information_schema.views
      WHERE table_schema = ${sourceSchema}
    `;

    for (const { table_name, view_definition } of views) {
      // SECURITY: Quote view name
      const quotedViewName = quoteIdentifier(table_name);

      // Replace source schema with target schema in view definition
      // SECURITY: Use quoted identifiers in replacement to prevent injection
      // Note: view_definition comes from pg catalog and is trusted
      const escapedSource = sourceSchema.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const newDefinition = view_definition.replace(
        new RegExp(`"?${escapedSource}"?\\.`, 'g'),
        `${quotedTarget}.`
      );
      await sql.unsafe(`
        CREATE OR REPLACE VIEW ${quotedTarget}.${quotedViewName} AS ${newDefinition}
      `);
    }
  },

  /**
   * Get branch by ID
   */
  async getBranch(tenantId: string, branchId: string): Promise<BranchResult | null> {
    const [branch] = await sql`
      SELECT * FROM _vaultbrix.branches
      WHERE id = ${branchId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status != 'deleted'
    `;

    return branch ? this.formatBranch(branch) : null;
  },

  /**
   * List all branches for a tenant
   */
  async listBranches(tenantId: string, status?: BranchStatus): Promise<BranchResult[]> {
    let branches;
    if (status) {
      branches = await sql`
        SELECT * FROM _vaultbrix.branches
        WHERE tenant_id = ${tenantId}::uuid
          AND status = ${status}
        ORDER BY created_at DESC
      `;
    } else {
      branches = await sql`
        SELECT * FROM _vaultbrix.branches
        WHERE tenant_id = ${tenantId}::uuid
          AND status != 'deleted'
        ORDER BY created_at DESC
      `;
    }

    return branches.map((b: any) => this.formatBranch(b));
  },

  /**
   * Generate schema diff between two branches
   */
  async diffBranches(
    tenantId: string,
    sourceBranchId: string,
    targetBranchId?: string
  ): Promise<BranchDiff> {
    // Get source schema
    const [sourceBranch] = await sql`
      SELECT schema_name FROM _vaultbrix.branches
      WHERE id = ${sourceBranchId}::uuid AND tenant_id = ${tenantId}::uuid
    `;
    const sourceSchema = sourceBranch?.schema_name;

    // Get target schema (default to main tenant schema)
    let targetSchema: string;
    if (targetBranchId) {
      const [targetBranch] = await sql`
        SELECT schema_name FROM _vaultbrix.branches
        WHERE id = ${targetBranchId}::uuid AND tenant_id = ${tenantId}::uuid
      `;
      targetSchema = targetBranch?.schema_name || `tenant_${tenantId}`;
    } else {
      targetSchema = `tenant_${tenantId}`;
    }

    // Get tables in both schemas
    const sourceTables = await sql`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = ${sourceSchema} AND table_type = 'BASE TABLE'
    `;
    const targetTables = await sql`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = ${targetSchema} AND table_type = 'BASE TABLE'
    `;

    const sourceTableNames = new Set(sourceTables.map((t: any) => t.table_name));
    const targetTableNames = new Set(targetTables.map((t: any) => t.table_name));

    // Find added/removed tables
    const tablesAdded = [...sourceTableNames].filter(t => !targetTableNames.has(t));
    const tablesRemoved = [...targetTableNames].filter(t => !sourceTableNames.has(t));

    // Find modified tables
    const commonTables = [...sourceTableNames].filter(t => targetTableNames.has(t));
    const tablesModified: TableModification[] = [];
    const warnings: DiffWarning[] = [];

    for (const tableName of commonTables) {
      const modification = await this.compareTableSchemas(
        sourceSchema,
        targetSchema,
        tableName
      );
      if (modification) {
        tablesModified.push(modification);
      }
    }

    // Generate warnings for breaking changes
    for (const table of tablesRemoved) {
      warnings.push({
        severity: 'error',
        message: `Table '${table}' will be removed`,
        table_name: table,
        suggestion: 'Ensure no application code references this table',
      });
    }

    for (const mod of tablesModified) {
      for (const col of mod.columns_removed) {
        warnings.push({
          severity: 'error',
          message: `Column '${col}' will be removed from '${mod.table_name}'`,
          table_name: mod.table_name,
          column_name: col,
          suggestion: 'Ensure no application code references this column',
        });
      }
    }

    return {
      source_branch_id: sourceBranchId,
      target_branch_id: targetBranchId ?? null,
      tables_added: tablesAdded,
      tables_removed: tablesRemoved,
      tables_modified: tablesModified,
      warnings,
    };
  },

  /**
   * Compare table schemas between two schemas
   */
  async compareTableSchemas(
    sourceSchema: string,
    targetSchema: string,
    tableName: string
  ): Promise<TableModification | null> {
    const sourceColumns = await sql`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = ${sourceSchema} AND table_name = ${tableName}
      ORDER BY ordinal_position
    `;

    const targetColumns = await sql`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = ${targetSchema} AND table_name = ${tableName}
      ORDER BY ordinal_position
    `;

    const sourceColMap = new Map(sourceColumns.map((c: any) => [c.column_name, c]));
    const targetColMap = new Map(targetColumns.map((c: any) => [c.column_name, c]));

    const columnsAdded = sourceColumns
      .filter((c: any) => !targetColMap.has(c.column_name))
      .map((c: any) => ({
        name: c.column_name,
        type: c.data_type,
        nullable: c.is_nullable === 'YES',
        default_value: c.column_default,
      }));

    const columnsRemoved = targetColumns
      .filter((c: any) => !sourceColMap.has(c.column_name))
      .map((c: any) => c.column_name);

    const columnsModified: any[] = [];
    for (const [name, sourceCol] of sourceColMap) {
      const targetCol = targetColMap.get(name);
      if (targetCol) {
        const sc = sourceCol as any;
        const tc = targetCol as any;
        if (
          sc.data_type !== tc.data_type ||
          sc.is_nullable !== tc.is_nullable ||
          sc.column_default !== tc.column_default
        ) {
          columnsModified.push({
            column_name: name,
            old_type: tc.data_type,
            new_type: sc.data_type,
            old_nullable: tc.is_nullable === 'YES',
            new_nullable: sc.is_nullable === 'YES',
            old_default: tc.column_default,
            new_default: sc.column_default,
          });
        }
      }
    }

    // Compare indexes between schemas
    const sourceIndexes = await sql`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = ${sourceSchema} AND tablename = ${tableName}
      ORDER BY indexname
    `;

    const targetIndexes = await sql`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = ${targetSchema} AND tablename = ${tableName}
      ORDER BY indexname
    `;

    const sourceIdxMap = new Map(sourceIndexes.map((i: any) => [i.indexname, i.indexdef]));
    const targetIdxMap = new Map(targetIndexes.map((i: any) => [i.indexname, i.indexdef]));

    const indexesChanged: Array<{
      index_name: string;
      action: 'added' | 'removed' | 'modified';
      old_definition?: string;
      new_definition?: string;
    }> = [];

    // Indexes added in source (new indexes)
    for (const [name, def] of sourceIdxMap) {
      if (!targetIdxMap.has(name)) {
        indexesChanged.push({
          index_name: name,
          action: 'added',
          new_definition: def,
        });
      } else if (targetIdxMap.get(name) !== def) {
        indexesChanged.push({
          index_name: name,
          action: 'modified',
          old_definition: targetIdxMap.get(name),
          new_definition: def,
        });
      }
    }

    // Indexes removed from target
    for (const [name, def] of targetIdxMap) {
      if (!sourceIdxMap.has(name)) {
        indexesChanged.push({
          index_name: name,
          action: 'removed',
          old_definition: def,
        });
      }
    }

    if (
      columnsAdded.length === 0 &&
      columnsRemoved.length === 0 &&
      columnsModified.length === 0 &&
      indexesChanged.length === 0
    ) {
      return null;
    }

    return {
      table_name: tableName,
      columns_added: columnsAdded,
      columns_removed: columnsRemoved,
      columns_modified: columnsModified,
      indexes_changed: indexesChanged,
    };
  },

  /**
   * Merge a branch into its parent or main
   */
  async mergeBranch(
    tenantId: string,
    branchId: string,
    input: MergeBranchInput = {}
  ): Promise<BranchDiff> {
    const { target_branch_id, delete_after_merge = true } = input;

    // Get source branch
    const [branch] = await sql`
      SELECT * FROM _vaultbrix.branches
      WHERE id = ${branchId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status = 'ready'
    `;

    if (!branch) {
      throw new Error('Branch not found or not ready');
    }

    // Set status to merging
    await sql`
      UPDATE _vaultbrix.branches
      SET status = 'merging'
      WHERE id = ${branchId}::uuid
    `;

    try {
      // Generate diff before merge
      const diff = await this.diffBranches(tenantId, branchId, target_branch_id);

      // Check for breaking changes
      const breakingChanges = diff.warnings.filter(w => w.severity === 'error');
      if (breakingChanges.length > 0) {
        throw new Error(`Merge blocked: ${breakingChanges.length} breaking changes detected`);
      }

      // Get target schema
      let targetSchema: string;
      if (target_branch_id) {
        const [targetBranch] = await sql`
          SELECT schema_name FROM _vaultbrix.branches
          WHERE id = ${target_branch_id}::uuid
        `;
        targetSchema = targetBranch?.schema_name || `tenant_${tenantId}`;
      } else {
        targetSchema = `tenant_${tenantId}`;
      }

      // Apply schema changes to target
      // This is a simplified merge - production would need more sophisticated DDL migration
      // SECURITY: Validate and quote all identifiers
      const quotedTarget = safeQuoteSchema(targetSchema);
      const quotedBranchSchema = safeQuoteSchema(branch.schema_name);

      for (const table of diff.tables_added) {
        const quotedTable = quoteIdentifier(table);
        await sql.unsafe(`
          CREATE TABLE ${quotedTarget}.${quotedTable}
          (LIKE ${quotedBranchSchema}.${quotedTable} INCLUDING ALL)
        `);
        await sql.unsafe(`
          INSERT INTO ${quotedTarget}.${quotedTable}
          SELECT * FROM ${quotedBranchSchema}.${quotedTable}
        `);
      }

      // Update modified tables (add new columns, etc.)
      for (const mod of diff.tables_modified) {
        const quotedModTable = quoteIdentifier(mod.table_name);
        for (const col of mod.columns_added) {
          // SECURITY: Quote column name and validate type
          const quotedColName = quoteIdentifier(col.name);
          // SECURITY: Validate data type against whitelist of PostgreSQL types
          const safeType = this.validateDataType(col.type);
          if (!safeType) {
            throw new Error(`Invalid data type: ${col.type}`);
          }
          const nullable = col.nullable ? '' : 'NOT NULL';
          // SECURITY: Default values need careful handling - only allow if from trusted source
          // Since these come from information_schema, they're PostgreSQL-formatted defaults
          const defaultVal = col.default_value ? `DEFAULT ${col.default_value}` : '';
          await sql.unsafe(`
            ALTER TABLE ${quotedTarget}.${quotedModTable}
            ADD COLUMN IF NOT EXISTS ${quotedColName} ${safeType} ${nullable} ${defaultVal}
          `);
        }
      }

      // Delete branch if requested
      if (delete_after_merge) {
        await this.deleteBranch(tenantId, branchId);
      } else {
        await sql`
          UPDATE _vaultbrix.branches
          SET status = 'ready'
          WHERE id = ${branchId}::uuid
        `;
      }

      return diff;
    } catch (error) {
      // Reset status on error
      await sql`
        UPDATE _vaultbrix.branches
        SET status = 'ready'
        WHERE id = ${branchId}::uuid
      `;
      throw error;
    }
  },

  /**
   * Validate PostgreSQL data type against whitelist
   * Returns the type if valid, null if invalid
   */
  validateDataType(dataType: string): string | null {
    // Whitelist of allowed PostgreSQL data types
    const allowedTypes = new Set([
      // Numeric types
      'smallint', 'integer', 'bigint', 'decimal', 'numeric', 'real', 'double precision',
      'smallserial', 'serial', 'bigserial', 'int2', 'int4', 'int8', 'float4', 'float8',
      // Character types
      'character varying', 'varchar', 'character', 'char', 'text', 'citext',
      // Binary types
      'bytea',
      // Date/Time types
      'timestamp', 'timestamp without time zone', 'timestamp with time zone', 'timestamptz',
      'date', 'time', 'time without time zone', 'time with time zone', 'timetz', 'interval',
      // Boolean
      'boolean', 'bool',
      // UUID
      'uuid',
      // JSON types
      'json', 'jsonb',
      // Array types (will be checked with suffix)
      // Network types
      'inet', 'cidr', 'macaddr', 'macaddr8',
      // Geometric types
      'point', 'line', 'lseg', 'box', 'path', 'polygon', 'circle',
      // Full text search
      'tsvector', 'tsquery',
      // Money
      'money',
      // Bit string
      'bit', 'bit varying', 'varbit',
      // XML
      'xml',
      // Range types
      'int4range', 'int8range', 'numrange', 'tsrange', 'tstzrange', 'daterange',
      // Vector (pgvector extension)
      'vector',
    ]);

    const normalizedType = dataType.toLowerCase().trim();

    // Check for array types (e.g., "integer[]", "text[]")
    const arrayMatch = normalizedType.match(/^(.+)\[\]$/);
    if (arrayMatch) {
      const baseType = arrayMatch[1];
      if (allowedTypes.has(baseType)) {
        return dataType; // Return original case
      }
    }

    // Check for types with parameters (e.g., "varchar(255)", "numeric(10,2)")
    const paramMatch = normalizedType.match(/^([a-z ]+)(\(\d+(?:,\d+)?\))?$/);
    if (paramMatch) {
      const baseType = paramMatch[1].trim();
      if (allowedTypes.has(baseType)) {
        return dataType; // Return original case
      }
    }

    // Direct match
    if (allowedTypes.has(normalizedType)) {
      return dataType;
    }

    return null;
  },

  /**
   * Delete a branch
   */
  async deleteBranch(tenantId: string, branchId: string): Promise<boolean> {
    const [branch] = await sql`
      SELECT * FROM _vaultbrix.branches
      WHERE id = ${branchId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status != 'deleted'
    `;

    if (!branch) {
      return false;
    }

    // Drop the schema
    try {
      // SECURITY: Validate and quote schema name before DROP
      const quotedSchema = safeQuoteSchema(branch.schema_name);
      await sql.unsafe(`DROP SCHEMA IF EXISTS ${quotedSchema} CASCADE`);
    } catch (error) {
      console.error(`Failed to drop schema ${branch.schema_name}:`, error);
    }

    // Mark as deleted
    await sql`
      UPDATE _vaultbrix.branches
      SET status = 'deleted', deleted_at = now()
      WHERE id = ${branchId}::uuid
    `;

    return true;
  },

  /**
   * Reset a branch to match its parent
   */
  async resetBranch(tenantId: string, branchId: string): Promise<BranchResult> {
    const [branch] = await sql`
      SELECT * FROM _vaultbrix.branches
      WHERE id = ${branchId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status = 'ready'
    `;

    if (!branch) {
      throw new Error('Branch not found or not ready');
    }

    // Set status to resetting
    await sql`
      UPDATE _vaultbrix.branches
      SET status = 'resetting'
      WHERE id = ${branchId}::uuid
    `;

    try {
      // Get source schema
      let sourceSchema: string;
      if (branch.parent_branch_id) {
        const [parentBranch] = await sql`
          SELECT schema_name FROM _vaultbrix.branches
          WHERE id = ${branch.parent_branch_id}::uuid
        `;
        sourceSchema = parentBranch?.schema_name || `tenant_${tenantId}`;
      } else {
        sourceSchema = `tenant_${tenantId}`;
      }

      // SECURITY: Validate and quote schema name before DROP
      const quotedBranchSchema = safeQuoteSchema(branch.schema_name);

      // Drop and recreate branch schema
      await sql.unsafe(`DROP SCHEMA IF EXISTS ${quotedBranchSchema} CASCADE`);
      await this.cloneSchema(sourceSchema, branch.schema_name, true);

      // Update status
      await sql`
        UPDATE _vaultbrix.branches
        SET status = 'ready', source_snapshot_at = now()
        WHERE id = ${branchId}::uuid
      `;

      return this.formatBranch({ ...branch, status: 'ready' });
    } catch (error) {
      await sql`
        UPDATE _vaultbrix.branches
        SET status = 'ready'
        WHERE id = ${branchId}::uuid
      `;
      throw error;
    }
  },

  /**
   * Clean up expired branches (called by scheduler)
   */
  async cleanupExpiredBranches(): Promise<string[]> {
    const expiredBranches = await sql`
      SELECT id, tenant_id, schema_name, name
      FROM _vaultbrix.branches
      WHERE auto_delete = true
        AND ttl_hours IS NOT NULL
        AND created_at + (ttl_hours || ' hours')::interval < now()
        AND status != 'deleted'
    `;

    const deletedIds: string[] = [];

    for (const branch of expiredBranches) {
      try {
        await this.deleteBranch(branch.tenant_id, branch.id);
        deletedIds.push(branch.id);
        console.log(`Deleted expired branch: ${branch.name}`);
      } catch (error) {
        console.error(`Failed to delete expired branch ${branch.name}:`, error);
      }
    }

    return deletedIds;
  },

  /**
   * Format branch record for API response
   */
  formatBranch(branch: any): BranchResult {
    return {
      id: branch.id,
      tenantId: branch.tenant_id,
      name: branch.name,
      parentBranchId: branch.parent_branch_id,
      schemaName: branch.schema_name,
      status: branch.status,
      gitRef: branch.git_ref,
      prNumber: branch.pr_number,
      autoDelete: branch.auto_delete,
      ttlHours: branch.ttl_hours,
      createdAt: branch.created_at,
    };
  },
};
