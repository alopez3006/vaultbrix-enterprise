/**
 * Edge Functions Service
 * ======================
 * Manages edge functions deployment for tenants.
 * Integrates with Supabase Edge Runtime (Deno Deploy compatible).
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { getPlanFeatures } from '../config/enterprise';

export type FunctionStatus =
  | 'pending'
  | 'deploying'
  | 'active'
  | 'failed'
  | 'disabled';

export interface EdgeFunction {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  version: number;
  status: FunctionStatus;
  entrypoint: string;
  importMapPath?: string;
  verifyJwt: boolean;
  createdAt: Date;
  updatedAt: Date;
  deployedAt?: Date;
  invokeUrl?: string;
  lastInvokedAt?: Date;
  invocationCount?: number;
}

export interface FunctionVersion {
  id: string;
  functionId: string;
  version: number;
  entrypoint: string;
  status: FunctionStatus;
  deployedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface DeployFunctionInput {
  name: string;
  entrypoint?: string;
  importMapPath?: string;
  verifyJwt?: boolean;
  files: Array<{
    name: string;
    content: string;
  }>;
  envVars?: Record<string, string>;
}

export interface UpdateFunctionInput {
  verifyJwt?: boolean;
  status?: 'active' | 'disabled';
  envVars?: Record<string, string>;
}

export interface FunctionInvocation {
  id: string;
  functionId: string;
  status: 'success' | 'error' | 'timeout';
  durationMs: number;
  httpStatus?: number;
  errorMessage?: string;
  invokedAt: Date;
}

/**
 * Audit logging for SOC 2 CC7.2 compliance
 * Logs all edge function operations for security and compliance reporting
 */
interface AuditLogEntry {
  functionId?: string;
  tenantId: string;
  action: 'deploy' | 'invoke' | 'rollback' | 'delete' | 'update' | 'env_update';
  actorId: string;
  actorIp?: string;
  actorUserAgent?: string;
  functionName?: string;
  functionVersion?: number;
  details?: Record<string, unknown>;
  status?: 'success' | 'failure' | 'pending';
  errorMessage?: string;
  durationMs?: number;
}

async function logAudit(entry: AuditLogEntry): Promise<void> {
  try {
    await sql`
      INSERT INTO _vaultbrix.edge_function_audit_log (
        function_id,
        tenant_id,
        action,
        actor_id,
        actor_ip,
        actor_user_agent,
        function_name,
        function_version,
        details,
        status,
        error_message,
        duration_ms
      ) VALUES (
        ${entry.functionId ?? null}::uuid,
        ${entry.tenantId}::uuid,
        ${entry.action},
        ${entry.actorId},
        ${entry.actorIp ?? null}::inet,
        ${entry.actorUserAgent ?? null},
        ${entry.functionName ?? null},
        ${entry.functionVersion ?? null},
        ${JSON.stringify(entry.details ?? {})},
        ${entry.status ?? 'success'},
        ${entry.errorMessage ?? null},
        ${entry.durationMs ?? null}
      )
    `;
    logger.debug({ action: entry.action, functionId: entry.functionId }, 'Audit log entry created');
  } catch (error) {
    // Non-blocking - log error but don't fail the operation
    logger.error({ error, entry }, 'Failed to create audit log entry');
  }
}

export const functionsService = {
  // Export audit logging for use in routes
  logAudit,

  /**
   * Deploy a new edge function
   */
  async deployFunction(
    tenantId: string,
    input: DeployFunctionInput
  ): Promise<EdgeFunction> {
    const {
      name,
      entrypoint = 'index.ts',
      importMapPath,
      verifyJwt = true,
      files,
      envVars,
    } = input;

    // Validate function name
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    if (!/^[a-z][a-z0-9-]*[a-z0-9]$/.test(slug) || slug.length > 63) {
      throw new Error(
        'Function name must start with a letter, contain only lowercase alphanumeric and hyphens, max 63 chars'
      );
    }

    // Check function limit for plan
    const [tenant] = await sql`
      SELECT plan, slug as tenant_slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;
    const features = getPlanFeatures(tenant?.plan || 'free');

    const [functionCount] = await sql`
      SELECT COUNT(*) as count FROM _vaultbrix.edge_functions
      WHERE tenant_id = ${tenantId}::uuid
    `;

    const maxFunctions = features.databases * 10; // 10 functions per database
    if (parseInt(functionCount.count, 10) >= maxFunctions) {
      throw new Error(`Maximum ${maxFunctions} functions allowed on ${tenant?.plan || 'free'} plan`);
    }

    // Check if function exists (for updates)
    const [existing] = await sql`
      SELECT id, version FROM _vaultbrix.edge_functions
      WHERE tenant_id = ${tenantId}::uuid AND slug = ${slug}
    `;

    let func: any;
    let version = 1;

    if (existing) {
      // Update existing function - create new version
      version = existing.version + 1;

      func = (await sql`
        UPDATE _vaultbrix.edge_functions
        SET
          version = ${version},
          entrypoint = ${entrypoint},
          import_map_path = ${importMapPath || null},
          verify_jwt = ${verifyJwt},
          status = 'deploying',
          updated_at = now()
        WHERE id = ${existing.id}::uuid
        RETURNING *
      `)[0];
    } else {
      // Create new function
      func = (await sql`
        INSERT INTO _vaultbrix.edge_functions (
          tenant_id,
          name,
          slug,
          version,
          entrypoint,
          import_map_path,
          verify_jwt,
          status
        )
        VALUES (
          ${tenantId}::uuid,
          ${name},
          ${slug},
          ${version},
          ${entrypoint},
          ${importMapPath || null},
          ${verifyJwt},
          'deploying'
        )
        RETURNING *
      `)[0];
    }

    // Store function files
    await this.storeFiles(func.id, version, files);

    // Store environment variables
    if (envVars) {
      await this.setEnvVars(tenantId, func.id, envVars);
    }

    // Create version record
    await sql`
      INSERT INTO _vaultbrix.edge_function_versions (
        function_id,
        version,
        entrypoint,
        status,
        metadata
      )
      VALUES (
        ${func.id}::uuid,
        ${version},
        ${entrypoint},
        'deploying',
        ${JSON.stringify({ files: files.map(f => f.name) })}::jsonb
      )
    `;

    // Simulate deployment (in production, deploy to edge runtime)
    await this.simulateDeployment(func.id);

    // Get updated function
    const [deployed] = await sql`
      SELECT * FROM _vaultbrix.edge_functions WHERE id = ${func.id}::uuid
    `;

    logger.info({ tenantId, functionId: func.id, slug, version }, 'Function deployed');

    return this.formatFunction(deployed, tenant?.tenant_slug);
  },

  /**
   * List functions for a tenant
   */
  async listFunctions(tenantId: string): Promise<EdgeFunction[]> {
    const [tenant] = await sql`
      SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;

    const functions = await sql`
      SELECT * FROM _vaultbrix.edge_functions
      WHERE tenant_id = ${tenantId}::uuid
      ORDER BY created_at ASC
    `;

    return functions.map((f: any) => this.formatFunction(f, tenant?.slug));
  },

  /**
   * Get function by ID
   */
  async getFunction(tenantId: string, functionId: string): Promise<EdgeFunction | null> {
    const [tenant] = await sql`
      SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;

    const [func] = await sql`
      SELECT * FROM _vaultbrix.edge_functions
      WHERE id = ${functionId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    return func ? this.formatFunction(func, tenant?.slug) : null;
  },

  /**
   * Get function by slug
   */
  async getFunctionBySlug(tenantId: string, slug: string): Promise<EdgeFunction | null> {
    const [tenant] = await sql`
      SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;

    const [func] = await sql`
      SELECT * FROM _vaultbrix.edge_functions
      WHERE tenant_id = ${tenantId}::uuid AND slug = ${slug}
    `;

    return func ? this.formatFunction(func, tenant?.slug) : null;
  },

  /**
   * Update function settings
   */
  async updateFunction(
    tenantId: string,
    functionId: string,
    input: UpdateFunctionInput
  ): Promise<EdgeFunction | null> {
    const { verifyJwt, status, envVars } = input;

    const [func] = await sql`
      UPDATE _vaultbrix.edge_functions
      SET
        verify_jwt = COALESCE(${verifyJwt ?? null}, verify_jwt),
        status = COALESCE(${status || null}, status),
        updated_at = now()
      WHERE id = ${functionId}::uuid AND tenant_id = ${tenantId}::uuid
      RETURNING *
    `;

    if (func && envVars) {
      await this.setEnvVars(tenantId, functionId, envVars);
    }

    if (func) {
      const [tenant] = await sql`
        SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
      `;
      logger.info({ tenantId, functionId, changes: input }, 'Function updated');
      return this.formatFunction(func, tenant?.slug);
    }

    return null;
  },

  /**
   * Delete a function
   */
  async deleteFunction(tenantId: string, functionId: string): Promise<boolean> {
    // Delete files
    await sql`
      DELETE FROM _vaultbrix.edge_function_files WHERE function_id = ${functionId}::uuid
    `;

    // Delete versions
    await sql`
      DELETE FROM _vaultbrix.edge_function_versions WHERE function_id = ${functionId}::uuid
    `;

    // Delete env vars
    await sql`
      DELETE FROM _vaultbrix.edge_function_env WHERE function_id = ${functionId}::uuid
    `;

    // Delete function
    const result = await sql`
      DELETE FROM _vaultbrix.edge_functions
      WHERE id = ${functionId}::uuid AND tenant_id = ${tenantId}::uuid
    `;

    if (result.count > 0) {
      logger.info({ tenantId, functionId }, 'Function deleted');
      return true;
    }

    return false;
  },

  /**
   * Get function versions
   */
  async getVersions(
    tenantId: string,
    functionId: string
  ): Promise<FunctionVersion[]> {
    const versions = await sql`
      SELECT fv.* FROM _vaultbrix.edge_function_versions fv
      JOIN _vaultbrix.edge_functions f ON f.id = fv.function_id
      WHERE fv.function_id = ${functionId}::uuid AND f.tenant_id = ${tenantId}::uuid
      ORDER BY fv.version DESC
    `;

    return versions.map((v: any) => ({
      id: v.id,
      functionId: v.function_id,
      version: v.version,
      entrypoint: v.entrypoint,
      status: v.status,
      deployedAt: v.deployed_at,
      metadata: v.metadata,
      createdAt: v.created_at,
    }));
  },

  /**
   * Rollback to a previous version
   */
  async rollbackToVersion(
    tenantId: string,
    functionId: string,
    version: number
  ): Promise<EdgeFunction | null> {
    // Get the version
    const [targetVersion] = await sql`
      SELECT * FROM _vaultbrix.edge_function_versions
      WHERE function_id = ${functionId}::uuid AND version = ${version}
    `;

    if (!targetVersion) {
      throw new Error('Version not found');
    }

    // Update function to use this version
    const [func] = await sql`
      UPDATE _vaultbrix.edge_functions
      SET
        version = ${version},
        entrypoint = ${targetVersion.entrypoint},
        status = 'deploying',
        updated_at = now()
      WHERE id = ${functionId}::uuid AND tenant_id = ${tenantId}::uuid
      RETURNING *
    `;

    if (func) {
      // Re-deploy
      await this.simulateDeployment(functionId);

      const [tenant] = await sql`
        SELECT slug FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
      `;

      const [updated] = await sql`
        SELECT * FROM _vaultbrix.edge_functions WHERE id = ${functionId}::uuid
      `;

      logger.info({ tenantId, functionId, version }, 'Function rolled back');
      return this.formatFunction(updated, tenant?.slug);
    }

    return null;
  },

  /**
   * Get invocation logs
   */
  async getInvocations(
    tenantId: string,
    functionId: string,
    limit = 100
  ): Promise<FunctionInvocation[]> {
    const invocations = await sql`
      SELECT i.* FROM _vaultbrix.edge_function_invocations i
      JOIN _vaultbrix.edge_functions f ON f.id = i.function_id
      WHERE i.function_id = ${functionId}::uuid AND f.tenant_id = ${tenantId}::uuid
      ORDER BY i.invoked_at DESC
      LIMIT ${limit}
    `;

    return invocations.map((i: any) => ({
      id: i.id,
      functionId: i.function_id,
      status: i.status,
      durationMs: i.duration_ms,
      httpStatus: i.http_status,
      errorMessage: i.error_message,
      invokedAt: i.invoked_at,
    }));
  },

  /**
   * Store function files
   */
  async storeFiles(
    functionId: string,
    version: number,
    files: Array<{ name: string; content: string }>
  ): Promise<void> {
    // Clear existing files for this version
    await sql`
      DELETE FROM _vaultbrix.edge_function_files
      WHERE function_id = ${functionId}::uuid AND version = ${version}
    `;

    // Insert new files
    for (const file of files) {
      await sql`
        INSERT INTO _vaultbrix.edge_function_files (
          function_id,
          version,
          file_name,
          content
        )
        VALUES (
          ${functionId}::uuid,
          ${version},
          ${file.name},
          ${file.content}
        )
      `;
    }
  },

  /**
   * Set environment variables for a function
   */
  async setEnvVars(
    tenantId: string,
    functionId: string,
    envVars: Record<string, string>
  ): Promise<void> {
    // Delete existing env vars
    await sql`
      DELETE FROM _vaultbrix.edge_function_env
      WHERE function_id = ${functionId}::uuid
    `;

    // Insert new env vars (encrypted in production)
    for (const [key, value] of Object.entries(envVars)) {
      await sql`
        INSERT INTO _vaultbrix.edge_function_env (
          function_id,
          key,
          value
        )
        VALUES (
          ${functionId}::uuid,
          ${key},
          ${value}
        )
      `;
    }
  },

  /**
   * Get environment variables for a function
   */
  async getEnvVars(functionId: string): Promise<Record<string, string>> {
    const vars = await sql`
      SELECT key, value FROM _vaultbrix.edge_function_env
      WHERE function_id = ${functionId}::uuid
    `;

    return Object.fromEntries(vars.map((v: any) => [v.key, v.value]));
  },

  /**
   * Simulate deployment (in production, deploy to edge runtime)
   */
  async simulateDeployment(functionId: string): Promise<void> {
    // Simulate deployment delay
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Mark as active
    await sql`
      UPDATE _vaultbrix.edge_functions
      SET status = 'active', deployed_at = now()
      WHERE id = ${functionId}::uuid
    `;

    // Update version status
    const [func] = await sql`
      SELECT version FROM _vaultbrix.edge_functions WHERE id = ${functionId}::uuid
    `;

    await sql`
      UPDATE _vaultbrix.edge_function_versions
      SET status = 'active', deployed_at = now()
      WHERE function_id = ${functionId}::uuid AND version = ${func.version}
    `;
  },

  /**
   * Format function for API response
   */
  formatFunction(row: any, tenantSlug?: string): EdgeFunction {
    const baseUrl = process.env.FUNCTIONS_BASE_URL || 'https://functions.vaultbrix.com';

    return {
      id: row.id,
      tenantId: row.tenant_id,
      name: row.name,
      slug: row.slug,
      version: row.version,
      status: row.status,
      entrypoint: row.entrypoint,
      importMapPath: row.import_map_path,
      verifyJwt: row.verify_jwt,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deployedAt: row.deployed_at,
      invokeUrl: tenantSlug
        ? `${baseUrl}/${tenantSlug}/${row.slug}`
        : undefined,
      lastInvokedAt: row.last_invoked_at,
      invocationCount: row.invocation_count,
    };
  },
};
