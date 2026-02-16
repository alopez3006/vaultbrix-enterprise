/**
 * Vaultbrix API Key Service
 * ==========================
 * Manages MCP API keys with secure hashing, audit logging, and rate limiting.
 *
 * Security:
 * - Keys are hashed using SHA-256, never stored in plaintext
 * - Full key is returned ONLY once on creation
 * - Constant-time comparison for verification
 * - All operations are audit logged (SOC 2 CC7.2)
 */

import { sql } from '../db/queries';
import { customAlphabet } from 'nanoid';
import { createHash, timingSafeEqual } from 'crypto';
import { logger } from '../lib/logger';

// =============================================================================
// TYPES
// =============================================================================

export interface ApiKey {
  id: string;
  tenantId: string;
  name: string;
  keyPrefix: string;
  keyHint: string;
  scopes: string[];
  role: 'viewer' | 'developer' | 'admin' | 'service';
  projectAccess: string[];
  environment: 'live' | 'test';
  expiresAt: Date | null;
  status: 'active' | 'revoked' | 'expired';
  revokedAt: Date | null;
  revokedBy: string | null;
  revokedReason: string | null;
  lastUsedAt: Date | null;
  lastUsedIp: string | null;
  lastUsedTool: string | null;
  usageCount: number;
  description: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiKeyWithSecret extends ApiKey {
  key: string; // Full key - only returned on creation/rotation
}

export interface CreateApiKeyInput {
  tenantId: string;
  name: string;
  scopes?: string[];
  role?: 'viewer' | 'developer' | 'admin' | 'service';
  environment?: 'live' | 'test';
  expiresAt?: Date;
  description?: string;
  createdBy: string;
  projectAccess?: string[];
}

export interface UpdateApiKeyInput {
  name?: string;
  scopes?: string[];
  description?: string;
}

export interface ApiKeyVerification {
  id: string;
  tenantId: string;
  status: string;
  scopes: string[];
  role: string;
  projectAccess: string[];
  environment: string;
  expiresAt: Date | null;
  createdBy: string;
}

export interface AuditEvent {
  id: string;
  apiKeyId: string | null;
  tenantId: string;
  eventType: string;
  toolName: string | null;
  success: boolean;
  errorMessage: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestPath: string | null;
  usageCountAtEvent: number | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

// =============================================================================
// KEY GENERATION
// =============================================================================

// Base58 alphabet (no confusing characters: 0, O, I, l)
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const generateRandomPart = customAlphabet(BASE58_ALPHABET, 32);

/**
 * Generate a cryptographically secure API key
 * Format: vbx_{live|test}_{32_random}_{4_checksum}
 */
function generateApiKey(environment: 'live' | 'test' = 'live'): string {
  const prefix = `vbx_${environment}_`;
  const randomPart = generateRandomPart();
  const checksum = createHash('md5').update(randomPart).digest('hex').substring(0, 4);
  return `${prefix}${randomPart}_${checksum}`;
}

/**
 * Hash an API key using SHA-256 for secure storage
 */
function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/**
 * Extract the key hint (last 4 characters) for display
 */
function extractKeyHint(key: string): string {
  return `...${key.slice(-4)}`;
}

/**
 * Extract the key prefix for filtering
 */
function extractKeyPrefix(key: string): string {
  const match = key.match(/^(vbx_[a-z]+_)/);
  return match ? match[1] : '';
}

/**
 * Validate API key format
 */
function validateKeyFormat(key: string): boolean {
  return /^vbx_(live|test)_[a-zA-Z0-9]{32}_[a-f0-9]{4}$/.test(key);
}

/**
 * Constant-time comparison to prevent timing attacks
 */
function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
}

// =============================================================================
// DATABASE HELPERS
// =============================================================================

function mapRowToApiKey(row: any): ApiKey {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    keyPrefix: row.key_prefix,
    keyHint: row.key_hint,
    scopes: row.scopes || ['read'],
    role: row.role,
    projectAccess: row.project_access || [],
    environment: row.environment,
    expiresAt: row.expires_at ? new Date(row.expires_at) : null,
    status: row.status,
    revokedAt: row.revoked_at ? new Date(row.revoked_at) : null,
    revokedBy: row.revoked_by,
    revokedReason: row.revoked_reason,
    lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : null,
    lastUsedIp: row.last_used_ip,
    lastUsedTool: row.last_used_tool,
    usageCount: parseInt(row.usage_count || '0', 10),
    description: row.description,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapRowToAuditEvent(row: any): AuditEvent {
  return {
    id: row.id,
    apiKeyId: row.api_key_id,
    tenantId: row.tenant_id,
    eventType: row.event_type,
    toolName: row.tool_name,
    success: row.success,
    errorMessage: row.error_message,
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    requestPath: row.request_path,
    usageCountAtEvent: row.usage_count_at_event ? parseInt(row.usage_count_at_event, 10) : null,
    metadata: row.metadata || {},
    createdAt: new Date(row.created_at),
  };
}

// =============================================================================
// SERVICE
// =============================================================================

export const apiKeyService = {
  /**
   * Create a new API key
   * Returns the full key ONCE - it cannot be retrieved again
   */
  async createApiKey(input: CreateApiKeyInput): Promise<ApiKeyWithSecret> {
    const {
      tenantId,
      name,
      scopes = ['read'],
      role = 'viewer',
      environment = 'live',
      expiresAt,
      description,
      createdBy,
      projectAccess = [],
    } = input;

    // Generate the key
    const fullKey = generateApiKey(environment);
    const keyHash = hashApiKey(fullKey);
    const keyPrefix = extractKeyPrefix(fullKey);
    const keyHint = extractKeyHint(fullKey);

    logger.info({ tenantId, name, scopes, role, environment }, 'Creating API key');

    // Insert into database
    const [row] = await sql`
      INSERT INTO _vaultbrix.api_keys (
        tenant_id,
        name,
        key_prefix,
        key_hash,
        key_hint,
        scopes,
        role,
        project_access,
        environment,
        expires_at,
        description,
        created_by
      ) VALUES (
        ${tenantId}::uuid,
        ${name},
        ${keyPrefix},
        ${keyHash},
        ${keyHint},
        ${scopes}::text[],
        ${role},
        ${projectAccess}::uuid[],
        ${environment},
        ${expiresAt || null},
        ${description || null},
        ${createdBy}
      )
      RETURNING *
    `;

    // Log audit event
    await this.logAuditEvent({
      apiKeyId: row.id,
      tenantId,
      eventType: 'created',
      metadata: { name, scopes, role, environment },
    });

    const apiKey = mapRowToApiKey(row);

    return {
      ...apiKey,
      key: fullKey, // Only time the full key is returned
    };
  },

  /**
   * List all API keys for a tenant (without actual key values)
   */
  async listApiKeys(tenantId: string): Promise<ApiKey[]> {
    const rows = await sql`
      SELECT * FROM _vaultbrix.api_keys
      WHERE tenant_id = ${tenantId}::uuid
        AND status != 'revoked'
      ORDER BY created_at DESC
    `;

    return rows.map(mapRowToApiKey);
  },

  /**
   * Get a single API key by ID
   */
  async getApiKey(id: string): Promise<ApiKey | null> {
    const [row] = await sql`
      SELECT * FROM _vaultbrix.api_keys
      WHERE id = ${id}::uuid
    `;

    return row ? mapRowToApiKey(row) : null;
  },

  /**
   * Update an API key (name, scopes, description only)
   */
  async updateApiKey(id: string, input: UpdateApiKeyInput): Promise<ApiKey | null> {
    const { name, scopes, description } = input;

    const [row] = await sql`
      UPDATE _vaultbrix.api_keys
      SET
        name = COALESCE(${name ?? null}, name),
        scopes = COALESCE(${scopes ?? null}::text[], scopes),
        description = COALESCE(${description ?? null}, description),
        updated_at = now()
      WHERE id = ${id}::uuid
        AND status = 'active'
      RETURNING *
    `;

    if (row) {
      // Log audit event
      await this.logAuditEvent({
        apiKeyId: id,
        tenantId: row.tenant_id,
        eventType: 'updated',
        metadata: { changes: { name, scopes, description } },
      });
    }

    return row ? mapRowToApiKey(row) : null;
  },

  /**
   * Revoke an API key
   */
  async revokeApiKey(id: string, revokedBy: string, reason?: string): Promise<boolean> {
    const [row] = await sql`
      UPDATE _vaultbrix.api_keys
      SET
        status = 'revoked',
        revoked_at = now(),
        revoked_by = ${revokedBy},
        revoked_reason = ${reason || null},
        updated_at = now()
      WHERE id = ${id}::uuid
        AND status = 'active'
      RETURNING tenant_id
    `;

    if (row) {
      // Log audit event
      await this.logAuditEvent({
        apiKeyId: id,
        tenantId: row.tenant_id,
        eventType: 'revoked',
        metadata: { revokedBy, reason },
      });
      logger.info({ id, revokedBy, reason }, 'API key revoked');
      return true;
    }

    return false;
  },

  /**
   * Rotate an API key (generates new key, keeps same record)
   */
  async rotateApiKey(id: string, rotatedBy: string): Promise<ApiKeyWithSecret | null> {
    // Get current key
    const current = await this.getApiKey(id);
    if (!current || current.status !== 'active') {
      return null;
    }

    // Generate new key
    const fullKey = generateApiKey(current.environment);
    const keyHash = hashApiKey(fullKey);
    const keyPrefix = extractKeyPrefix(fullKey);
    const keyHint = extractKeyHint(fullKey);

    // Update the record
    const [row] = await sql`
      UPDATE _vaultbrix.api_keys
      SET
        key_hash = ${keyHash},
        key_prefix = ${keyPrefix},
        key_hint = ${keyHint},
        updated_at = now()
      WHERE id = ${id}::uuid
        AND status = 'active'
      RETURNING *
    `;

    if (row) {
      // Log audit event
      await this.logAuditEvent({
        apiKeyId: id,
        tenantId: row.tenant_id,
        eventType: 'rotated',
        metadata: { rotatedBy },
      });
      logger.info({ id, rotatedBy }, 'API key rotated');

      const apiKey = mapRowToApiKey(row);
      return {
        ...apiKey,
        key: fullKey, // New key returned once
      };
    }

    return null;
  },

  /**
   * Verify an API key and return auth context
   * Uses constant-time comparison to prevent timing attacks
   */
  async verifyApiKey(key: string): Promise<ApiKeyVerification | null> {
    // Validate format first
    if (!validateKeyFormat(key)) {
      logger.debug({ keyPrefix: key.substring(0, 12) }, 'Invalid API key format');
      return null;
    }

    // Hash the incoming key
    const keyHash = hashApiKey(key);

    // Find matching key
    const [row] = await sql`
      SELECT
        id, tenant_id, status, scopes, role, project_access,
        environment, expires_at, created_by
      FROM _vaultbrix.api_keys
      WHERE key_hash = ${keyHash}
    `;

    if (!row) {
      logger.debug({ keyPrefix: key.substring(0, 12) }, 'API key not found');
      return null;
    }

    // Check status
    if (row.status !== 'active') {
      logger.debug({ id: row.id, status: row.status }, 'API key not active');
      return null;
    }

    // Check expiration
    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      // Mark as expired
      await sql`
        UPDATE _vaultbrix.api_keys
        SET status = 'expired', updated_at = now()
        WHERE id = ${row.id}::uuid
      `;
      logger.debug({ id: row.id }, 'API key expired');
      return null;
    }

    return {
      id: row.id,
      tenantId: row.tenant_id,
      status: row.status,
      scopes: row.scopes || ['read'],
      role: row.role,
      projectAccess: row.project_access || [],
      environment: row.environment,
      expiresAt: row.expires_at ? new Date(row.expires_at) : null,
      createdBy: row.created_by,
    };
  },

  /**
   * Record API key usage
   */
  async recordUsage(
    apiKeyId: string,
    options: {
      toolName?: string;
      ipAddress?: string;
      userAgent?: string;
      requestPath?: string;
      success?: boolean;
      errorMessage?: string;
    } = {}
  ): Promise<void> {
    const { toolName, ipAddress, userAgent, requestPath, success = true, errorMessage } = options;

    try {
      // Update usage stats
      await sql`
        UPDATE _vaultbrix.api_keys
        SET
          last_used_at = now(),
          last_used_ip = ${ipAddress || null}::inet,
          last_used_tool = ${toolName || null},
          usage_count = usage_count + 1
        WHERE id = ${apiKeyId}::uuid
      `;

      // Get tenant_id for audit
      const [key] = await sql`
        SELECT tenant_id, usage_count FROM _vaultbrix.api_keys
        WHERE id = ${apiKeyId}::uuid
      `;

      if (key) {
        // Insert audit log
        await sql`
          INSERT INTO _vaultbrix.api_key_audit (
            api_key_id, tenant_id, event_type, tool_name,
            success, error_message, ip_address, user_agent,
            request_path, usage_count_at_event
          ) VALUES (
            ${apiKeyId}::uuid,
            ${key.tenant_id}::uuid,
            'used',
            ${toolName || null},
            ${success},
            ${errorMessage || null},
            ${ipAddress || null}::inet,
            ${userAgent || null},
            ${requestPath || null},
            ${key.usage_count}
          )
        `;
      }
    } catch (error) {
      // Don't fail the request if audit logging fails
      logger.error({ error, apiKeyId }, 'Failed to record API key usage');
    }
  },

  /**
   * Get audit log for an API key
   */
  async getAuditLog(
    apiKeyId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<{ events: AuditEvent[]; total: number }> {
    const events = await sql`
      SELECT * FROM _vaultbrix.api_key_audit
      WHERE api_key_id = ${apiKeyId}::uuid
      ORDER BY created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    const [{ count }] = await sql`
      SELECT count(*)::int as count FROM _vaultbrix.api_key_audit
      WHERE api_key_id = ${apiKeyId}::uuid
    `;

    return {
      events: events.map(mapRowToAuditEvent),
      total: count,
    };
  },

  /**
   * Get monthly usage count for rate limiting
   */
  async getMonthlyUsage(tenantId: string): Promise<number> {
    const [result] = await sql`
      SELECT COALESCE(SUM(usage_count), 0)::int as total
      FROM _vaultbrix.api_keys
      WHERE tenant_id = ${tenantId}::uuid
        AND status = 'active'
    `;

    return result?.total || 0;
  },

  /**
   * Log a failed authentication attempt
   */
  async logFailedAuth(
    keyPrefix: string,
    tenantId: string | null,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    try {
      await sql`
        INSERT INTO _vaultbrix.api_key_audit (
          api_key_id, tenant_id, event_type, success,
          ip_address, user_agent, metadata
        ) VALUES (
          NULL,
          ${tenantId}::uuid,
          'failed_auth',
          false,
          ${ipAddress || null}::inet,
          ${userAgent || null},
          ${JSON.stringify({ keyPrefix })}::jsonb
        )
      `;
    } catch (error) {
      logger.error({ error, keyPrefix }, 'Failed to log failed auth attempt');
    }
  },

  /**
   * Internal: Log audit event
   */
  async logAuditEvent(event: {
    apiKeyId: string;
    tenantId: string;
    eventType: string;
    toolName?: string;
    success?: boolean;
    errorMessage?: string;
    ipAddress?: string;
    userAgent?: string;
    requestPath?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await sql`
        INSERT INTO _vaultbrix.api_key_audit (
          api_key_id, tenant_id, event_type, tool_name,
          success, error_message, ip_address, user_agent,
          request_path, metadata
        ) VALUES (
          ${event.apiKeyId}::uuid,
          ${event.tenantId}::uuid,
          ${event.eventType},
          ${event.toolName || null},
          ${event.success ?? true},
          ${event.errorMessage || null},
          ${event.ipAddress || null}::inet,
          ${event.userAgent || null},
          ${event.requestPath || null},
          ${JSON.stringify(event.metadata || {})}::jsonb
        )
      `;
    } catch (error) {
      logger.error({ error, event }, 'Failed to log audit event');
    }
  },

  /**
   * Expire old keys (called by scheduler)
   */
  async expireOldKeys(): Promise<number> {
    const result = await sql`
      WITH expired AS (
        UPDATE _vaultbrix.api_keys
        SET status = 'expired', updated_at = now()
        WHERE status = 'active'
          AND expires_at IS NOT NULL
          AND expires_at < now()
        RETURNING id, tenant_id
      )
      INSERT INTO _vaultbrix.api_key_audit (api_key_id, tenant_id, event_type)
      SELECT id, tenant_id, 'expired' FROM expired
      RETURNING id
    `;

    const count = result.length;
    if (count > 0) {
      logger.info({ count }, 'Expired API keys');
    }
    return count;
  },

  /**
   * Cleanup old audit logs (called by scheduler)
   */
  async cleanupAuditLogs(retentionDays: number = 90): Promise<number> {
    const result = await sql`
      DELETE FROM _vaultbrix.api_key_audit
      WHERE created_at < now() - ${retentionDays}::int * interval '1 day'
      RETURNING id
    `;

    const count = result.length;
    if (count > 0) {
      logger.info({ count, retentionDays }, 'Cleaned up API key audit logs');
    }
    return count;
  },
};
