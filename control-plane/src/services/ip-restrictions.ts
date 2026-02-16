/**
 * IP Restrictions Service
 * =======================
 * Manages platform-wide blacklist and per-tenant whitelist.
 *
 * SOC 2 Controls:
 * - CC6.1: Logical access controls
 * - CC7.2: Security monitoring (audit logging)
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { getPlanFeatures } from '../config/enterprise';

// ============================================================================
// Types
// ============================================================================

export interface BlacklistEntry {
  id: string;
  cidr: string;
  reason: string;
  source: 'manual' | 'automated' | 'threat_intel' | 'abuse_report';
  threatType?: string;
  status: 'active' | 'disabled' | 'expired';
  expiresAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface WhitelistEntry {
  id: string;
  tenantId: string;
  cidr: string;
  label?: string;
  description?: string;
  status: 'active' | 'disabled';
  createdBy: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface IPAccessLogEntry {
  id: string;
  tenantId?: string;
  ipAddress: string;
  action: 'allowed' | 'blocked_blacklist' | 'blocked_whitelist' | 'blocked_no_whitelist';
  ruleId?: string;
  requestPath?: string;
  requestMethod?: string;
  userAgent?: string;
  connectionType: 'api' | 'database' | 'realtime' | 'storage';
  createdAt: Date;
}

export interface IPCheckResult {
  allowed: boolean;
  reason?: string;
  ruleId?: string;
  ruleType?: 'blacklist' | 'whitelist';
}

export interface WhitelistSettings {
  enabled: boolean;
  mode?: 'strict' | 'permissive';
}

// ============================================================================
// Service Implementation
// ============================================================================

export const ipRestrictionsService = {
  // ==========================================================================
  // PLATFORM BLACKLIST
  // ==========================================================================

  /**
   * Check if an IP is blacklisted (platform-wide)
   */
  async isBlacklisted(ip: string): Promise<IPCheckResult> {
    try {
      const [result] = await sql`
        SELECT id, reason, threat_type
        FROM _vaultbrix.ip_blacklist
        WHERE status = 'active'
          AND (expires_at IS NULL OR expires_at > NOW())
          AND ${ip}::inet <<= cidr
        LIMIT 1
      `;

      if (result) {
        return {
          allowed: false,
          reason: result.reason,
          ruleId: result.id,
          ruleType: 'blacklist',
        };
      }

      return { allowed: true };
    } catch (error) {
      logger.error({ error, ip }, 'Error checking blacklist');
      // Fail open - don't block if we can't check
      return { allowed: true };
    }
  },

  /**
   * Add IP/CIDR to blacklist
   */
  async addToBlacklist(params: {
    cidr: string;
    reason: string;
    source?: BlacklistEntry['source'];
    threatType?: string;
    expiresAt?: Date;
    createdBy: string;
  }): Promise<BlacklistEntry> {
    // Normalize CIDR
    const normalizedCidr = this.normalizeToCIDR(params.cidr);

    // Validate CIDR format
    if (!this.isValidCIDR(normalizedCidr)) {
      throw new Error(`Invalid CIDR format: ${params.cidr}`);
    }

    const [result] = await sql`
      INSERT INTO _vaultbrix.ip_blacklist (cidr, reason, source, threat_type, expires_at, created_by)
      VALUES (
        ${normalizedCidr}::cidr,
        ${params.reason},
        ${params.source || 'manual'},
        ${params.threatType || null},
        ${params.expiresAt || null},
        ${params.createdBy}::uuid
      )
      ON CONFLICT (cidr) DO UPDATE SET
        reason = EXCLUDED.reason,
        source = EXCLUDED.source,
        threat_type = EXCLUDED.threat_type,
        expires_at = EXCLUDED.expires_at,
        status = 'active',
        updated_by = EXCLUDED.created_by,
        updated_at = NOW()
      RETURNING *
    `;

    logger.info({ cidr: normalizedCidr, reason: params.reason, source: params.source }, 'IP added to blacklist');

    return this.formatBlacklistEntry(result);
  },

  /**
   * Remove IP/CIDR from blacklist (soft delete)
   */
  async removeFromBlacklist(id: string, removedBy: string, reason?: string): Promise<void> {
    const [result] = await sql`
      UPDATE _vaultbrix.ip_blacklist
      SET status = 'disabled',
          disabled_by = ${removedBy}::uuid,
          disabled_at = NOW(),
          disabled_reason = ${reason || null},
          updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING cidr
    `;

    if (result) {
      logger.info({ id, cidr: result.cidr, removedBy }, 'IP removed from blacklist');
    }
  },

  /**
   * List all blacklist entries
   */
  async listBlacklist(filters?: {
    status?: BlacklistEntry['status'];
    source?: BlacklistEntry['source'];
    limit?: number;
    offset?: number;
  }): Promise<{ entries: BlacklistEntry[]; total: number }> {
    const { status = 'active', source, limit = 100, offset = 0 } = filters || {};

    const entries = await sql`
      SELECT * FROM _vaultbrix.ip_blacklist
      WHERE status = ${status}
        ${source ? sql`AND source = ${source}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    const [countResult] = await sql`
      SELECT COUNT(*) as total FROM _vaultbrix.ip_blacklist
      WHERE status = ${status}
        ${source ? sql`AND source = ${source}` : sql``}
    `;

    return {
      entries: entries.map(this.formatBlacklistEntry),
      total: parseInt(countResult.total, 10),
    };
  },

  /**
   * Get blacklist entry by ID
   */
  async getBlacklistEntry(id: string): Promise<BlacklistEntry | null> {
    const [result] = await sql`
      SELECT * FROM _vaultbrix.ip_blacklist WHERE id = ${id}::uuid
    `;

    return result ? this.formatBlacklistEntry(result) : null;
  },

  // ==========================================================================
  // PER-TENANT WHITELIST
  // ==========================================================================

  /**
   * Check if IP whitelisting is enabled for a tenant
   */
  async isWhitelistEnabled(tenantId: string): Promise<boolean> {
    try {
      const [tenant] = await sql`
        SELECT metadata, plan FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
      `;

      if (!tenant) return false;

      // Check plan allows IP whitelisting
      const features = getPlanFeatures(tenant.plan);
      if (!features.ip_allowlisting) return false;

      // Check if explicitly enabled in metadata
      return tenant.metadata?.ip_whitelist_enabled === true;
    } catch (error) {
      logger.error({ error, tenantId }, 'Error checking whitelist enabled');
      return false;
    }
  },

  /**
   * Get whitelist settings for a tenant
   */
  async getWhitelistSettings(tenantId: string): Promise<WhitelistSettings> {
    const [tenant] = await sql`
      SELECT metadata, plan FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
    `;

    if (!tenant) {
      return { enabled: false };
    }

    const features = getPlanFeatures(tenant.plan);
    if (!features.ip_allowlisting) {
      return { enabled: false };
    }

    return {
      enabled: tenant.metadata?.ip_whitelist_enabled === true,
      mode: tenant.metadata?.ip_whitelist_mode || 'strict',
    };
  },

  /**
   * Check if an IP is whitelisted for a tenant
   */
  async isWhitelisted(tenantId: string, ip: string): Promise<IPCheckResult> {
    try {
      // First check if whitelist is enabled
      const settings = await this.getWhitelistSettings(tenantId);
      if (!settings.enabled) {
        return { allowed: true }; // Whitelist not enabled, allow all
      }

      const [result] = await sql`
        SELECT id, label
        FROM _vaultbrix.ip_whitelist
        WHERE tenant_id = ${tenantId}::uuid
          AND status = 'active'
          AND ${ip}::inet <<= cidr
        LIMIT 1
      `;

      if (result) {
        return {
          allowed: true,
          ruleId: result.id,
          ruleType: 'whitelist',
        };
      }

      // Check if there are any whitelist rules at all
      const [hasRules] = await sql`
        SELECT 1 FROM _vaultbrix.ip_whitelist
        WHERE tenant_id = ${tenantId}::uuid AND status = 'active'
        LIMIT 1
      `;

      if (hasRules) {
        return {
          allowed: false,
          reason: 'IP not in whitelist',
          ruleType: 'whitelist',
        };
      }

      // No rules defined = allow (requires at least one rule to enforce)
      return { allowed: true };
    } catch (error) {
      logger.error({ error, tenantId, ip }, 'Error checking whitelist');
      // Fail open
      return { allowed: true };
    }
  },

  /**
   * Add IP/CIDR to tenant whitelist
   */
  async addToWhitelist(params: {
    tenantId: string;
    cidr: string;
    label?: string;
    description?: string;
    createdBy: string;
  }): Promise<WhitelistEntry> {
    // Normalize CIDR
    const normalizedCidr = this.normalizeToCIDR(params.cidr);

    // Validate CIDR format
    if (!this.isValidCIDR(normalizedCidr)) {
      throw new Error(`Invalid CIDR format: ${params.cidr}`);
    }

    // Check if tenant plan allows IP whitelisting
    const [tenant] = await sql`
      SELECT plan FROM _vaultbrix.tenants WHERE id = ${params.tenantId}::uuid
    `;

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    const features = getPlanFeatures(tenant.plan);
    if (!features.ip_allowlisting) {
      throw new Error('IP whitelisting requires Business plan or higher');
    }

    const [result] = await sql`
      INSERT INTO _vaultbrix.ip_whitelist (tenant_id, cidr, label, description, created_by)
      VALUES (
        ${params.tenantId}::uuid,
        ${normalizedCidr}::cidr,
        ${params.label || null},
        ${params.description || null},
        ${params.createdBy}
      )
      ON CONFLICT (tenant_id, cidr) DO UPDATE SET
        label = COALESCE(EXCLUDED.label, _vaultbrix.ip_whitelist.label),
        description = COALESCE(EXCLUDED.description, _vaultbrix.ip_whitelist.description),
        status = 'active',
        updated_by = EXCLUDED.created_by,
        updated_at = NOW()
      RETURNING *
    `;

    logger.info({ tenantId: params.tenantId, cidr: normalizedCidr, label: params.label }, 'IP added to whitelist');

    return this.formatWhitelistEntry(result);
  },

  /**
   * Remove IP/CIDR from tenant whitelist
   */
  async removeFromWhitelist(tenantId: string, id: string, removedBy: string): Promise<void> {
    const [result] = await sql`
      UPDATE _vaultbrix.ip_whitelist
      SET status = 'disabled',
          disabled_by = ${removedBy},
          disabled_at = NOW(),
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
      RETURNING cidr
    `;

    if (result) {
      logger.info({ tenantId, id, cidr: result.cidr, removedBy }, 'IP removed from whitelist');
    }
  },

  /**
   * List tenant whitelist entries
   */
  async listWhitelist(tenantId: string, status: 'active' | 'disabled' | 'all' = 'active'): Promise<WhitelistEntry[]> {
    const entries = await sql`
      SELECT * FROM _vaultbrix.ip_whitelist
      WHERE tenant_id = ${tenantId}::uuid
        ${status !== 'all' ? sql`AND status = ${status}` : sql``}
      ORDER BY created_at DESC
    `;

    return entries.map(this.formatWhitelistEntry);
  },

  /**
   * Enable/disable IP whitelist for a tenant
   */
  async setWhitelistEnabled(tenantId: string, enabled: boolean, updatedBy: string): Promise<void> {
    await sql`
      UPDATE _vaultbrix.tenants
      SET metadata = jsonb_set(
        COALESCE(metadata, '{}'::jsonb),
        '{ip_whitelist_enabled}',
        ${enabled}::text::jsonb
      ),
      updated_at = NOW()
      WHERE id = ${tenantId}::uuid
    `;

    logger.info({ tenantId, enabled, updatedBy }, 'IP whitelist status updated');
  },

  // ==========================================================================
  // ACCESS CHECK (Combined Blacklist + Whitelist)
  // ==========================================================================

  /**
   * Full IP access check (blacklist first, then whitelist)
   */
  async checkAccess(params: {
    ip: string;
    tenantId?: string;
    connectionType?: IPAccessLogEntry['connectionType'];
    requestPath?: string;
    requestMethod?: string;
    userAgent?: string;
    skipLogging?: boolean;
  }): Promise<IPCheckResult> {
    const {
      ip,
      tenantId,
      connectionType = 'api',
      requestPath,
      requestMethod,
      userAgent,
      skipLogging = false,
    } = params;

    // 1. Check platform blacklist first
    const blacklistResult = await this.isBlacklisted(ip);
    if (!blacklistResult.allowed) {
      // Log blocked attempt
      if (!skipLogging) {
        await this.logAccess({
          tenantId,
          ipAddress: ip,
          action: 'blocked_blacklist',
          ruleId: blacklistResult.ruleId,
          connectionType,
          requestPath,
          requestMethod,
          userAgent,
        });
      }

      return blacklistResult;
    }

    // 2. Check tenant whitelist (if tenant context exists)
    if (tenantId) {
      const whitelistResult = await this.isWhitelisted(tenantId, ip);
      if (!whitelistResult.allowed) {
        // Log blocked attempt
        if (!skipLogging) {
          await this.logAccess({
            tenantId,
            ipAddress: ip,
            action: 'blocked_no_whitelist',
            ruleId: whitelistResult.ruleId,
            connectionType,
            requestPath,
            requestMethod,
            userAgent,
          });
        }

        return whitelistResult;
      }
    }

    return { allowed: true };
  },

  // ==========================================================================
  // ACCESS LOGGING
  // ==========================================================================

  /**
   * Log IP access attempt (non-blocking)
   */
  async logAccess(params: Omit<IPAccessLogEntry, 'id' | 'createdAt'>): Promise<void> {
    try {
      await sql`
        INSERT INTO _vaultbrix.ip_access_log (
          tenant_id, ip_address, action, rule_id,
          request_path, request_method, user_agent, connection_type
        )
        VALUES (
          ${params.tenantId || null}::uuid,
          ${params.ipAddress}::inet,
          ${params.action},
          ${params.ruleId || null}::uuid,
          ${params.requestPath || null},
          ${params.requestMethod || null},
          ${params.userAgent || null},
          ${params.connectionType}
        )
      `;
    } catch (error) {
      // Don't fail the request if logging fails
      logger.error({ error, params }, 'Failed to log IP access');
    }
  },

  /**
   * Get access logs for a tenant
   */
  async getAccessLogs(tenantId: string, filters?: {
    action?: IPAccessLogEntry['action'];
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<{ entries: IPAccessLogEntry[]; total: number }> {
    const { action, startDate, endDate, limit = 100, offset = 0 } = filters || {};

    const entries = await sql`
      SELECT * FROM _vaultbrix.ip_access_log
      WHERE tenant_id = ${tenantId}::uuid
        ${action ? sql`AND action = ${action}` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    const [countResult] = await sql`
      SELECT COUNT(*) as total FROM _vaultbrix.ip_access_log
      WHERE tenant_id = ${tenantId}::uuid
        ${action ? sql`AND action = ${action}` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
    `;

    return {
      entries: entries.map(this.formatAccessLogEntry),
      total: parseInt(countResult.total, 10),
    };
  },

  /**
   * Get platform-wide access logs (admin only)
   */
  async getGlobalAccessLogs(filters?: {
    action?: IPAccessLogEntry['action'];
    ipAddress?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<{ entries: IPAccessLogEntry[]; total: number }> {
    const { action, ipAddress, startDate, endDate, limit = 100, offset = 0 } = filters || {};

    const entries = await sql`
      SELECT * FROM _vaultbrix.ip_access_log
      WHERE 1=1
        ${action ? sql`AND action = ${action}` : sql``}
        ${ipAddress ? sql`AND ip_address = ${ipAddress}::inet` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    const [countResult] = await sql`
      SELECT COUNT(*) as total FROM _vaultbrix.ip_access_log
      WHERE 1=1
        ${action ? sql`AND action = ${action}` : sql``}
        ${ipAddress ? sql`AND ip_address = ${ipAddress}::inet` : sql``}
        ${startDate ? sql`AND created_at >= ${startDate}` : sql``}
        ${endDate ? sql`AND created_at <= ${endDate}` : sql``}
    `;

    return {
      entries: entries.map(this.formatAccessLogEntry),
      total: parseInt(countResult.total, 10),
    };
  },

  // ==========================================================================
  // UTILITIES
  // ==========================================================================

  /**
   * Validate CIDR notation
   */
  isValidCIDR(cidr: string): boolean {
    // Accept both single IP and CIDR notation
    // IPv4: 1.2.3.4 or 1.2.3.4/32
    // IPv6: ::1 or ::1/128
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;
    const ipv6Regex = /^([0-9a-fA-F:]+)(\/\d{1,3})?$/;

    if (!ipv4Regex.test(cidr) && !ipv6Regex.test(cidr)) {
      return false;
    }

    // Validate IPv4 octets are 0-255
    if (ipv4Regex.test(cidr)) {
      const [ipPart, prefixPart] = cidr.split('/');
      const octets = ipPart.split('.').map(Number);
      if (octets.some(o => o < 0 || o > 255)) return false;
      if (prefixPart) {
        const prefix = parseInt(prefixPart, 10);
        if (prefix < 0 || prefix > 32) return false;
      }
    }

    // Validate IPv6 prefix
    if (ipv6Regex.test(cidr) && cidr.includes('/')) {
      const prefix = parseInt(cidr.split('/')[1], 10);
      if (prefix < 0 || prefix > 128) return false;
    }

    return true;
  },

  /**
   * Normalize IP to CIDR (add /32 for IPv4 or /128 for IPv6 if missing)
   */
  normalizeToCIDR(ip: string): string {
    if (ip.includes('/')) return ip;
    return ip.includes(':') ? `${ip}/128` : `${ip}/32`;
  },

  /**
   * Format blacklist entry from database row
   */
  formatBlacklistEntry(row: any): BlacklistEntry {
    return {
      id: row.id,
      cidr: row.cidr,
      reason: row.reason,
      source: row.source,
      threatType: row.threat_type,
      status: row.status,
      expiresAt: row.expires_at,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  },

  /**
   * Format whitelist entry from database row
   */
  formatWhitelistEntry(row: any): WhitelistEntry {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      cidr: row.cidr,
      label: row.label,
      description: row.description,
      status: row.status,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  },

  /**
   * Format access log entry from database row
   */
  formatAccessLogEntry(row: any): IPAccessLogEntry {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      ipAddress: row.ip_address,
      action: row.action,
      ruleId: row.rule_id,
      requestPath: row.request_path,
      requestMethod: row.request_method,
      userAgent: row.user_agent,
      connectionType: row.connection_type,
      createdAt: row.created_at,
    };
  },
};

export default ipRestrictionsService;
