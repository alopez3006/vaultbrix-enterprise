/**
 * Vaultbrix Management MCP - Domains Tools
 * =========================================
 * Tools for custom domain management: add, verify, delete, status.
 */

import { registerTool } from '../index';
import { domainService } from '../../services/domains';
import { provisioner } from '../../services/provisioner';
import type { MCPToolResult } from '../types';
import {
  listDomainsSchema,
  addDomainSchema,
  verifyDomainSchema,
  deleteDomainSchema,
  getDomainStatusSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Helper to find domain ID by domain name
 */
async function findDomainByName(projectId: string, domainName: string): Promise<string | null> {
  const domains = await domainService.listDomains(projectId);
  const domain = domains.find(d => d.domain.toLowerCase() === domainName.toLowerCase());
  return domain?.id || null;
}

/**
 * Register all custom domain tools
 */
export function registerDomainTools(): void {
  // =========================================================================
  // list_domains - List all custom domains
  // =========================================================================
  registerTool(
    'list_domains',
    'List all custom domains for a project with their verification and SSL status.',
    'read',
    listDomainsSchema,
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_domains');

      const domains = await domainService.listDomains(project_id);

      return {
        success: true,
        result: {
          domains: domains.map(d => ({
            id: d.id,
            domain: d.domain,
            status: d.status,
            sslStatus: d.sslStatus,
            targetSubdomain: d.targetSubdomain,
            createdAt: d.createdAt,
            activatedAt: d.activatedAt,
          })),
          count: domains.length,
        },
      };
    }
  );

  // =========================================================================
  // get_domain_status - Get domain verification status
  // =========================================================================
  registerTool(
    'get_domain_status',
    'Get detailed verification and SSL status for a custom domain.',
    'read',
    getDomainStatusSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, domain } = args as {
        project_id: string;
        domain: string;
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

      logger.debug({ userId: ctx.userId, project_id, domain }, 'MCP: get_domain_status');

      // Find domain ID by name
      const domainId = await findDomainByName(project_id, domain);
      if (!domainId) {
        return {
          success: false,
          error: `Domain "${domain}" not found`,
          errorCode: 'NOT_FOUND',
        };
      }

      const domainInfo = await domainService.getDomain(project_id, domainId);
      if (!domainInfo) {
        return {
          success: false,
          error: `Domain "${domain}" not found`,
          errorCode: 'NOT_FOUND',
        };
      }

      return {
        success: true,
        result: {
          id: domainInfo.id,
          domain: domainInfo.domain,
          status: domainInfo.status,
          sslStatus: domainInfo.sslStatus,
          targetSubdomain: domainInfo.targetSubdomain,
          createdAt: domainInfo.createdAt,
          activatedAt: domainInfo.activatedAt,
          verificationInstructions: domainInfo.verificationInstructions,
        },
      };
    }
  );

  // =========================================================================
  // add_domain - Add a custom domain
  // =========================================================================
  registerTool(
    'add_domain',
    'Add a custom domain to a project. Returns DNS verification instructions.',
    'write',
    addDomainSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, domain } = args as {
        project_id: string;
        domain: string;
      };

      // Check access - admin or service
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can add domains',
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

      logger.info({ userId: ctx.userId, project_id, domain }, 'MCP: add_domain');

      try {
        const result = await domainService.addDomain(project_id, { domain });

        return {
          success: true,
          result: {
            id: result.id,
            domain: result.domain,
            status: result.status,
            verificationInstructions: result.verificationInstructions,
            message: `Domain "${domain}" added. Configure DNS and call verify_domain.`,
          },
          affectedResources: [`project:${project_id}`, `domain:${result.id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('already registered')) {
          return {
            success: false,
            error: `Domain "${domain}" is already registered to another project`,
            errorCode: 'ALREADY_EXISTS',
          };
        }
        if (error.message?.includes('Invalid domain format')) {
          return {
            success: false,
            error: `Invalid domain format: ${domain}`,
            errorCode: 'VALIDATION_ERROR',
          };
        }
        if (error.message?.includes('not available') || error.message?.includes('limit reached')) {
          return {
            success: false,
            error: error.message,
            errorCode: 'PLAN_RESTRICTION',
          };
        }
        return {
          success: false,
          error: `Failed to add domain: ${error.message}`,
          errorCode: 'ADD_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // verify_domain - Verify domain ownership
  // =========================================================================
  registerTool(
    'verify_domain',
    'Verify domain ownership by checking DNS configuration. SSL certificate is provisioned on success.',
    'write',
    verifyDomainSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, domain } = args as {
        project_id: string;
        domain: string;
      };

      // Check access - admin or service
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can verify domains',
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

      logger.info({ userId: ctx.userId, project_id, domain }, 'MCP: verify_domain');

      // Find domain ID by name
      const domainId = await findDomainByName(project_id, domain);
      if (!domainId) {
        return {
          success: false,
          error: `Domain "${domain}" not found`,
          errorCode: 'NOT_FOUND',
        };
      }

      try {
        const result = await domainService.verifyDomain(project_id, domainId);

        if (result.success) {
          return {
            success: true,
            result: {
              domain,
              status: result.status,
              message: `Domain "${domain}" verified successfully. SSL certificate is being provisioned.`,
            },
            affectedResources: [`project:${project_id}`, `domain:${domainId}`],
          };
        } else {
          return {
            success: false,
            error: 'DNS verification failed. Check your DNS configuration.',
            errorCode: 'VERIFICATION_FAILED',
            result: {
              domain,
              status: result.status,
              expectedRecord: result.expectedRecord,
              dnsRecordsFound: result.dnsRecordsFound,
              hint: 'Ensure the DNS record is correctly added and has propagated.',
            },
          };
        }
      } catch (error: any) {
        return {
          success: false,
          error: `Verification failed: ${error.message}`,
          errorCode: 'VERIFICATION_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // delete_domain - Delete a custom domain (dangerous)
  // =========================================================================
  registerTool(
    'delete_domain',
    'Delete a custom domain from a project. SSL certificate will be revoked. Requires confirm: true.',
    'dangerous',
    deleteDomainSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, domain } = args as {
        project_id: string;
        domain: string;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can delete domains',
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

      logger.warn({ userId: ctx.userId, project_id, domain }, 'MCP: delete_domain');

      // Find domain ID by name
      const domainId = await findDomainByName(project_id, domain);
      if (!domainId) {
        return {
          success: false,
          error: `Domain "${domain}" not found`,
          errorCode: 'NOT_FOUND',
        };
      }

      try {
        const deleted = await domainService.deleteDomain(project_id, domainId);

        if (!deleted) {
          return {
            success: false,
            error: `Domain "${domain}" not found or already deleted`,
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            domain,
            message: `Domain "${domain}" removed. SSL certificate revoked.`,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Delete failed: ${error.message}`,
          errorCode: 'DELETE_FAILED',
        };
      }
    }
  );

  logger.debug('Domain tools registered (5 tools)');
}
