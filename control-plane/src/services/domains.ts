/**
 * Vaultbrix Custom Domain Service
 * ================================
 * Handles domain registration, DNS verification, and SSL provisioning.
 */

import { sql } from '../db/queries';
import { customAlphabet } from 'nanoid';
import { Resolver } from 'dns/promises';
import type {
  CustomDomain,
  CreateDomainInput,
  DomainStatus,
  DomainResult,
  DomainVerificationResult,
  DomainVerificationInstructions,
  DNSRecord,
  DNSCheckResult,
  CaddyUpdateResult,
  DOMAIN_LIMITS,
} from '../types/custom-domains';

// Generate verification tokens (32 chars, lowercase alphanumeric)
const generateToken = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 32);

// DNS resolver with public DNS servers
const resolver = new Resolver();
resolver.setServers(['8.8.8.8', '1.1.1.1', '9.9.9.9']);

// Configuration from environment
const VAULTBRIX_DOMAIN = process.env.VAULTBRIX_DOMAIN || 'vaultbrix.com';
const CADDY_ADMIN_URL = process.env.CADDY_ADMIN_URL || 'http://localhost:2019';

// Plan limits for custom domains
const DOMAIN_PLAN_LIMITS: Record<string, { custom_domains: number; allowed: boolean }> = {
  free: { custom_domains: 0, allowed: false },
  pro: { custom_domains: 1, allowed: true },
  enterprise: { custom_domains: 5, allowed: true },
};

export const domainService = {
  /**
   * Add a custom domain to a project
   */
  async addDomain(tenantId: string, input: CreateDomainInput): Promise<DomainResult> {
    const { domain } = input;

    // Validate domain format
    if (!this.isValidDomain(domain)) {
      throw new Error('Invalid domain format. Use format: api.yourdomain.com');
    }

    // Check plan limits
    const tenant = await this.getTenantWithPlan(tenantId);
    if (!tenant) {
      throw new Error('Tenant not found');
    }

    const limits = DOMAIN_PLAN_LIMITS[tenant.plan as string] || DOMAIN_PLAN_LIMITS.free;
    if (!limits.allowed) {
      throw new Error('Custom domains are not available on the free plan. Please upgrade to Pro or Enterprise.');
    }

    // Check existing domain count
    const existingCount = await this.getDomainCount(tenantId);
    if (existingCount >= limits.custom_domains) {
      throw new Error(`Domain limit reached. Your plan allows ${limits.custom_domains} custom domain(s).`);
    }

    // Check if domain is already registered
    const existing = await this.getDomainByName(domain);
    if (existing) {
      throw new Error('Domain is already registered to another project');
    }

    // Generate verification token
    const verificationToken = generateToken();
    const targetSubdomain = tenant.slug;

    // Create domain record
    const [domainRecord] = await sql`
      INSERT INTO _vaultbrix.custom_domains (
        tenant_id,
        domain,
        target_subdomain,
        verification_token,
        verification_type,
        status
      )
      VALUES (
        ${tenantId}::uuid,
        ${domain.toLowerCase()},
        ${targetSubdomain},
        ${verificationToken},
        'cname',
        'pending_verification'
      )
      RETURNING *
    `;

    // Log the creation
    await sql`
      INSERT INTO _vaultbrix.usage_logs (tenant_id, event_type, event_data)
      VALUES (${tenantId}::uuid, 'custom_domain_added', ${JSON.stringify({ domain })})
    `;

    return this.formatDomain(domainRecord);
  },

  /**
   * Get domain by ID
   */
  async getDomain(tenantId: string, domainId: string): Promise<DomainResult | null> {
    const [domain] = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE id = ${domainId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status != 'deleted'
    `;

    return domain ? this.formatDomain(domain) : null;
  },

  /**
   * List all domains for a tenant
   */
  async listDomains(tenantId: string): Promise<DomainResult[]> {
    const domains = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE tenant_id = ${tenantId}::uuid
        AND status != 'deleted'
      ORDER BY created_at DESC
    `;

    return domains.map((d: any) => this.formatDomain(d));
  },

  /**
   * Verify domain DNS configuration
   */
  async verifyDomain(tenantId: string, domainId: string): Promise<DomainVerificationResult> {
    const [domain] = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE id = ${domainId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status != 'deleted'
    `;

    if (!domain) {
      throw new Error('Domain not found');
    }

    // Update status to verification_in_progress
    await sql`
      UPDATE _vaultbrix.custom_domains
      SET status = 'verification_in_progress',
          verification_attempts = verification_attempts + 1,
          last_verification_at = now()
      WHERE id = ${domainId}::uuid
    `;

    const startTime = Date.now();
    let result: DomainVerificationResult;

    try {
      // Check CNAME record
      const cnameResult = await this.checkCNAME(domain.domain, domain.target_subdomain);

      // Check TXT record for verification token
      const txtResult = await this.checkTXTRecord(domain.domain, domain.verification_token);

      if (cnameResult.success && txtResult.success) {
        // Both checks passed - move to SSL provisioning
        await sql`
          UPDATE _vaultbrix.custom_domains
          SET status = 'pending_ssl',
              verification_error = NULL
          WHERE id = ${domainId}::uuid
        `;

        result = {
          success: true,
          status: 'pending_ssl',
          dnsRecordsFound: [...cnameResult.records, ...txtResult.records],
          expectedRecord: {
            type: 'CNAME',
            name: domain.domain,
            value: `${domain.target_subdomain}.${VAULTBRIX_DOMAIN}`,
          },
        };

        // Trigger SSL provisioning asynchronously
        this.provisionSSL(domain.id).catch(console.error);
      } else {
        // Verification failed
        const errorMessage = !cnameResult.success
          ? cnameResult.error
          : txtResult.error;

        await sql`
          UPDATE _vaultbrix.custom_domains
          SET status = 'verification_failed',
              verification_error = ${errorMessage || 'Unknown error'}
          WHERE id = ${domainId}::uuid
        `;

        result = {
          success: false,
          status: 'verification_failed',
          dnsRecordsFound: [...cnameResult.records, ...txtResult.records],
          expectedRecord: {
            type: 'CNAME',
            name: domain.domain,
            value: `${domain.target_subdomain}.${VAULTBRIX_DOMAIN}`,
          },
          errorCode: 'DNS_VERIFICATION_FAILED',
          errorMessage,
        };
      }
    } catch (error: any) {
      await sql`
        UPDATE _vaultbrix.custom_domains
        SET status = 'verification_failed',
            verification_error = ${error.message}
        WHERE id = ${domainId}::uuid
      `;

      result = {
        success: false,
        status: 'verification_failed',
        dnsRecordsFound: [],
        expectedRecord: {
          type: 'CNAME',
          name: domain.domain,
          value: `${domain.target_subdomain}.${VAULTBRIX_DOMAIN}`,
        },
        errorCode: 'DNS_LOOKUP_ERROR',
        errorMessage: error.message,
      };
    }

    // Log verification attempt
    const duration = Date.now() - startTime;
    await sql`
      INSERT INTO _vaultbrix.domain_verification_log (
        domain_id,
        verification_type,
        result,
        dns_records_found,
        expected_record,
        error_code,
        error_message,
        completed_at,
        duration_ms
      )
      VALUES (
        ${domainId}::uuid,
        'cname',
        ${result.success ? 'success' : 'failure'},
        ${JSON.stringify(result.dnsRecordsFound)},
        ${JSON.stringify(result.expectedRecord)},
        ${result.errorCode || null},
        ${result.errorMessage || null},
        now(),
        ${duration}
      )
    `;

    return result;
  },

  /**
   * Check CNAME record
   */
  async checkCNAME(domain: string, targetSubdomain: string): Promise<DNSCheckResult> {
    try {
      const records = await resolver.resolveCname(domain);
      const expectedValue = `${targetSubdomain}.${VAULTBRIX_DOMAIN}`;

      const dnsRecords: DNSRecord[] = records.map(value => ({
        type: 'CNAME',
        name: domain,
        value,
      }));

      const found = records.some(
        r => r.toLowerCase() === expectedValue.toLowerCase() ||
             r.toLowerCase() === `${expectedValue}.`.toLowerCase()
      );

      return {
        success: found,
        records: dnsRecords,
        error: found ? undefined : `Expected CNAME to point to ${expectedValue}, found: ${records.join(', ')}`,
      };
    } catch (error: any) {
      if (error.code === 'ENODATA' || error.code === 'ENOTFOUND') {
        return {
          success: false,
          records: [],
          error: `No CNAME record found for ${domain}`,
        };
      }
      throw error;
    }
  },

  /**
   * Check TXT record for verification token
   */
  async checkTXTRecord(domain: string, token: string): Promise<DNSCheckResult> {
    const txtHost = `_vaultbrix-verify.${domain}`;

    try {
      const records = await resolver.resolveTxt(txtHost);
      const flatRecords = records.map(r => r.join(''));

      const dnsRecords: DNSRecord[] = flatRecords.map(value => ({
        type: 'TXT',
        name: txtHost,
        value,
      }));

      const found = flatRecords.some(r => r === token);

      return {
        success: found,
        records: dnsRecords,
        error: found ? undefined : `Verification token not found in TXT records`,
      };
    } catch (error: any) {
      if (error.code === 'ENODATA' || error.code === 'ENOTFOUND') {
        return {
          success: false,
          records: [],
          error: `No TXT record found for ${txtHost}`,
        };
      }
      throw error;
    }
  },

  /**
   * Provision SSL certificate via Caddy
   */
  async provisionSSL(domainId: string): Promise<void> {
    const [domain] = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE id = ${domainId}::uuid
    `;

    if (!domain || domain.status !== 'pending_ssl') {
      return;
    }

    await sql`
      UPDATE _vaultbrix.custom_domains
      SET status = 'ssl_provisioning',
          ssl_status = 'provisioning'
      WHERE id = ${domainId}::uuid
    `;

    try {
      // Call Caddy admin API to add the domain
      const caddyResponse = await this.updateCaddyConfig(domain.domain, domain.target_subdomain);

      if (caddyResponse.success) {
        await sql`
          UPDATE _vaultbrix.custom_domains
          SET status = 'active',
              ssl_status = 'active',
              ssl_issuer = 'lets_encrypt',
              activated_at = now()
          WHERE id = ${domainId}::uuid
        `;

        // Log activation
        await sql`
          INSERT INTO _vaultbrix.usage_logs (tenant_id, event_type, event_data)
          SELECT tenant_id, 'custom_domain_activated', ${JSON.stringify({ domain: domain.domain })}
          FROM _vaultbrix.custom_domains WHERE id = ${domainId}::uuid
        `;
      } else {
        throw new Error(caddyResponse.error || 'SSL provisioning failed');
      }
    } catch (error: any) {
      await sql`
        UPDATE _vaultbrix.custom_domains
        SET status = 'ssl_failed',
            ssl_status = 'error',
            verification_error = ${error.message}
        WHERE id = ${domainId}::uuid
      `;
    }
  },

  /**
   * Update Caddy configuration for new domain
   */
  async updateCaddyConfig(domain: string, targetSubdomain: string): Promise<CaddyUpdateResult> {
    try {
      // Add route to Caddy for the custom domain via admin API
      const routeConfig = {
        '@id': `custom-domain-${domain.replace(/\./g, '-')}`,
        match: [{ host: [domain] }],
        handle: [
          {
            handler: 'subroute',
            routes: [
              {
                handle: [
                  {
                    handler: 'reverse_proxy',
                    upstreams: [{ dial: `${targetSubdomain}.${VAULTBRIX_DOMAIN}:443` }],
                    transport: {
                      protocol: 'http',
                      tls: {
                        server_name: `${targetSubdomain}.${VAULTBRIX_DOMAIN}`,
                      },
                    },
                    headers: {
                      request: {
                        set: {
                          'Host': [`${targetSubdomain}.${VAULTBRIX_DOMAIN}`],
                          'X-Forwarded-Host': [domain],
                          'X-Original-Host': [domain],
                        },
                      },
                    },
                  },
                ],
              },
            ],
          },
        ],
        terminal: true,
      };

      const response = await fetch(`${CADDY_ADMIN_URL}/config/apps/http/servers/srv0/routes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(routeConfig),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error };
      }

      return { success: true };
    } catch (error: any) {
      // In development, Caddy might not be available - still mark as success
      if (process.env.NODE_ENV === 'development') {
        console.log(`[DEV] Caddy not available, simulating success for ${domain}`);
        return { success: true };
      }
      return { success: false, error: error.message };
    }
  },

  /**
   * Delete a custom domain
   */
  async deleteDomain(tenantId: string, domainId: string): Promise<boolean> {
    const [domain] = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE id = ${domainId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND status != 'deleted'
    `;

    if (!domain) {
      return false;
    }

    // Remove from Caddy if active
    if (domain.status === 'active') {
      await this.removeCaddyConfig(domain.domain).catch(console.error);
    }

    // Soft delete
    await sql`
      UPDATE _vaultbrix.custom_domains
      SET status = 'deleted',
          deleted_at = now()
      WHERE id = ${domainId}::uuid
    `;

    // Log deletion
    await sql`
      INSERT INTO _vaultbrix.usage_logs (tenant_id, event_type, event_data)
      VALUES (${tenantId}::uuid, 'custom_domain_removed', ${JSON.stringify({ domain: domain.domain })})
    `;

    return true;
  },

  /**
   * Remove domain from Caddy configuration
   */
  async removeCaddyConfig(domain: string): Promise<void> {
    const routeId = `custom-domain-${domain.replace(/\./g, '-')}`;

    try {
      await fetch(`${CADDY_ADMIN_URL}/id/${routeId}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error(`Failed to remove Caddy config for ${domain}:`, error);
    }
  },

  /**
   * Validate domain format
   */
  isValidDomain(domain: string): boolean {
    // RFC 1035 compliant domain validation
    const domainRegex = /^(?!-)[a-zA-Z0-9-]{1,63}(?<!-)(\.[a-zA-Z0-9-]{1,63})*\.[a-zA-Z]{2,}$/;

    if (!domainRegex.test(domain)) {
      return false;
    }

    // Must be a subdomain (has at least one dot before TLD)
    const parts = domain.split('.');
    if (parts.length < 3) {
      return false;
    }

    // Cannot use vaultbrix domains
    if (domain.endsWith('.vaultbrix.com')) {
      return false;
    }

    return true;
  },

  /**
   * Get tenant with plan info
   */
  async getTenantWithPlan(tenantId: string) {
    const [tenant] = await sql`
      SELECT id, slug, plan FROM _vaultbrix.tenants
      WHERE id = ${tenantId}::uuid AND status != 'deleted'
    `;
    return tenant;
  },

  /**
   * Get domain count for tenant
   */
  async getDomainCount(tenantId: string): Promise<number> {
    const [result] = await sql`
      SELECT COUNT(*)::int as count FROM _vaultbrix.custom_domains
      WHERE tenant_id = ${tenantId}::uuid AND status != 'deleted'
    `;
    return result?.count || 0;
  },

  /**
   * Get domain by name (for uniqueness check)
   */
  async getDomainByName(domain: string) {
    const [existing] = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE domain = ${domain.toLowerCase()} AND status != 'deleted'
    `;
    return existing;
  },

  /**
   * Get domain by name for internal validation (Caddy ask endpoint)
   */
  async getActiveDomainByName(domain: string) {
    const [existing] = await sql`
      SELECT d.*, t.slug as tenant_slug
      FROM _vaultbrix.custom_domains d
      JOIN _vaultbrix.tenants t ON t.id = d.tenant_id
      WHERE d.domain = ${domain.toLowerCase()}
        AND d.status = 'active'
    `;
    return existing;
  },

  /**
   * Get all active domains (for scheduler/cache refresh)
   */
  async getActiveDomains(): Promise<DomainResult[]> {
    const domains = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE status = 'active'
    `;
    return domains.map((d: any) => this.formatDomain(d));
  },

  /**
   * Get active domain mapping (domain -> target_subdomain)
   */
  async getActiveDomainMapping(): Promise<Map<string, string>> {
    const domains = await sql`
      SELECT domain, target_subdomain
      FROM _vaultbrix.custom_domains
      WHERE status = 'active'
    `;

    const mapping = new Map<string, string>();
    for (const d of domains) {
      mapping.set(d.domain, d.target_subdomain);
    }
    return mapping;
  },

  /**
   * Check and refresh SSL certificates (called by scheduler)
   */
  async refreshExpiringSSL(): Promise<string[]> {
    // Find domains with SSL expiring in the next 14 days
    const expiringDomains = await sql`
      SELECT * FROM _vaultbrix.custom_domains
      WHERE status = 'active'
        AND ssl_expires_at IS NOT NULL
        AND ssl_expires_at < now() + interval '14 days'
    `;

    const refreshed: string[] = [];

    for (const domain of expiringDomains) {
      try {
        // Caddy automatically renews certs, but we track it
        console.log(`Checking SSL renewal for ${domain.domain}`);
        refreshed.push(domain.domain);
      } catch (error) {
        console.error(`Failed to refresh SSL for ${domain.domain}:`, error);
      }
    }

    return refreshed;
  },

  /**
   * Retry failed verifications (called by scheduler)
   */
  async retryPendingVerifications(): Promise<string[]> {
    // Find domains pending verification for more than 1 hour but less than 7 days
    const pendingDomains = await sql`
      SELECT d.*, t.id as tenant_id
      FROM _vaultbrix.custom_domains d
      JOIN _vaultbrix.tenants t ON t.id = d.tenant_id
      WHERE d.status IN ('pending_verification', 'verification_failed')
        AND d.created_at > now() - interval '7 days'
        AND (d.last_verification_at IS NULL OR d.last_verification_at < now() - interval '1 hour')
        AND d.verification_attempts < 10
    `;

    const retried: string[] = [];

    for (const domain of pendingDomains) {
      try {
        await this.verifyDomain(domain.tenant_id, domain.id);
        retried.push(domain.domain);
      } catch (error) {
        console.error(`Failed to retry verification for ${domain.domain}:`, error);
      }
    }

    return retried;
  },

  /**
   * Format domain record for API response
   */
  formatDomain(domain: any): DomainResult {
    const needsInstructions = domain.status === 'pending_verification' ||
                               domain.status === 'verification_failed';

    const instructions: DomainVerificationInstructions | null = needsInstructions
      ? {
          domain: domain.domain,
          verificationType: domain.verification_type,
          instructions: {
            recordType: 'CNAME',
            recordName: domain.domain,
            recordValue: `${domain.target_subdomain}.${VAULTBRIX_DOMAIN}`,
            targetHost: `${domain.target_subdomain}.${VAULTBRIX_DOMAIN}`,
            txtRecordName: `_vaultbrix-verify.${domain.domain}`,
            txtRecordValue: domain.verification_token,
          },
          estimatedPropagationTime: '5-30 minutes',
        }
      : null;

    return {
      id: domain.id,
      tenantId: domain.tenant_id,
      domain: domain.domain,
      targetSubdomain: domain.target_subdomain,
      status: domain.status,
      sslStatus: domain.ssl_status || 'pending',
      verificationInstructions: instructions,
      createdAt: domain.created_at,
      activatedAt: domain.activated_at,
    };
  },
};
