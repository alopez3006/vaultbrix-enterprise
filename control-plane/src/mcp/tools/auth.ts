/**
 * Vaultbrix Management MCP - Auth Tools
 * ======================================
 * Tools for auth configuration: providers, security settings, redirect URLs.
 */

import { registerTool } from '../index';
import { authSettingsService } from '../../services/auth-settings';
import { provisioner } from '../../services/provisioner';
import type { MCPAuthContext, MCPToolResult } from '../types';
import {
  listAuthProvidersSchema,
  getAuthSettingsSchema,
  configureAuthProviderSchema,
  updateSecuritySettingsSchema,
  updateRedirectUrlsSchema,
} from '../schemas/validation';
import { logger } from '../../lib/logger';

/**
 * Register all auth configuration tools
 */
export function registerAuthTools(): void {
  // =========================================================================
  // list_auth_providers - List available auth providers
  // =========================================================================
  registerTool(
    'list_auth_providers',
    'List all authentication providers for a project and their enabled status.',
    'read',
    listAuthProvidersSchema,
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: list_auth_providers');

      const providers = await authSettingsService.listProviders(project_id);

      // Mask sensitive data
      const maskedProviders = providers.map(p => ({
        provider: p.provider,
        enabled: p.enabled,
        configured: !!(p.clientId || p.metadataUrl),
        // Don't expose secrets
      }));

      return {
        success: true,
        result: {
          providers: maskedProviders,
          availableProviders: [
            'email', 'google', 'github', 'microsoft', 'apple',
            'facebook', 'twitter', 'discord', 'slack', 'saml', 'oidc',
          ],
        },
      };
    }
  );

  // =========================================================================
  // get_auth_settings - Get full auth settings
  // =========================================================================
  registerTool(
    'get_auth_settings',
    'Get complete authentication settings including providers, security, and email configuration.',
    'read',
    getAuthSettingsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id } = args as { project_id: string };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can view auth settings',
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

      logger.debug({ userId: ctx.userId, project_id }, 'MCP: get_auth_settings');

      const settings = await authSettingsService.getSettings(project_id);

      if (!settings) {
        return {
          success: false,
          error: 'Auth settings not found',
          errorCode: 'NOT_FOUND',
        };
      }

      // Mask sensitive data
      return {
        success: true,
        result: {
          siteUrl: settings.siteUrl,
          redirectUrls: settings.redirectUrls,
          providers: settings.providers.map(p => ({
            provider: p.provider,
            enabled: p.enabled,
            configured: !!(p.clientId || p.metadataUrl),
          })),
          security: {
            passwordMinLength: settings.security?.passwordMinLength,
            passwordRequireUppercase: settings.security?.passwordRequireUppercase,
            passwordRequireNumber: settings.security?.passwordRequireNumber,
            sessionDuration: settings.security?.sessionDuration,
            jwtExpiresIn: settings.security?.jwtExpiresIn,
            mfaEnabled: settings.security?.mfaEnabled,
            mfaEnforced: settings.security?.mfaEnforced,
          },
          email: {
            smtpConfigured: !!(settings.email?.smtpHost && settings.email?.smtpUser),
            senderName: settings.email?.senderName,
            senderEmail: settings.email?.senderEmail,
          },
        },
      };
    }
  );

  // =========================================================================
  // configure_auth_provider - Configure an auth provider (dangerous)
  // =========================================================================
  registerTool(
    'configure_auth_provider',
    'Configure an authentication provider (OAuth, SAML, OIDC). Requires confirm: true.',
    'dangerous',
    configureAuthProviderSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, provider, enabled, config } = args as {
        project_id: string;
        provider: string;
        enabled: boolean;
        config?: Record<string, string>;
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can configure auth providers',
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

      logger.warn({ userId: ctx.userId, project_id, provider, enabled }, 'MCP: configure_auth_provider');

      try {
        const result = await authSettingsService.updateProvider(project_id, {
          provider: provider as any,
          enabled,
          ...config,
        });

        if (!result) {
          return {
            success: false,
            error: 'Failed to configure provider',
            errorCode: 'CONFIG_FAILED',
          };
        }

        return {
          success: true,
          result: {
            provider,
            enabled: result.enabled,
            message: `Auth provider "${provider}" ${enabled ? 'enabled' : 'disabled'} successfully.`,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('requires')) {
          return {
            success: false,
            error: error.message,
            errorCode: 'PLAN_RESTRICTION',
          };
        }
        return {
          success: false,
          error: `Failed to configure provider: ${error.message}`,
          errorCode: 'CONFIG_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // update_security_settings - Update security settings (dangerous)
  // =========================================================================
  registerTool(
    'update_security_settings',
    'Update authentication security settings (password policy, session duration, MFA). Requires confirm: true.',
    'dangerous',
    updateSecuritySettingsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, settings } = args as {
        project_id: string;
        settings: {
          password_min_length?: number;
          require_email_verification?: boolean;
          enable_captcha?: boolean;
          jwt_expiry_seconds?: number;
          refresh_token_expiry_seconds?: number;
          rate_limit_emails_per_hour?: number;
        };
        confirm: true;
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can update security settings',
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

      logger.warn({ userId: ctx.userId, project_id, settings }, 'MCP: update_security_settings');

      try {
        // Map snake_case to camelCase for service
        const mappedSettings: Record<string, unknown> = {};
        if (settings.password_min_length !== undefined) {
          mappedSettings.passwordMinLength = settings.password_min_length;
        }
        if (settings.jwt_expiry_seconds !== undefined) {
          mappedSettings.jwtExpiresIn = settings.jwt_expiry_seconds;
        }
        if (settings.refresh_token_expiry_seconds !== undefined) {
          mappedSettings.sessionDuration = settings.refresh_token_expiry_seconds;
        }

        const result = await authSettingsService.updateSecuritySettings(project_id, mappedSettings);

        return {
          success: true,
          result: {
            passwordMinLength: result.passwordMinLength,
            sessionDuration: result.sessionDuration,
            jwtExpiresIn: result.jwtExpiresIn,
            mfaEnabled: result.mfaEnabled,
            message: 'Security settings updated successfully.',
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        if (error.message?.includes('requires')) {
          return {
            success: false,
            error: error.message,
            errorCode: 'PLAN_RESTRICTION',
          };
        }
        return {
          success: false,
          error: `Failed to update security settings: ${error.message}`,
          errorCode: 'UPDATE_FAILED',
        };
      }
    }
  );

  // =========================================================================
  // update_redirect_urls - Update allowed redirect URLs
  // =========================================================================
  registerTool(
    'update_redirect_urls',
    'Update the list of allowed redirect URLs for OAuth flows.',
    'write',
    updateRedirectUrlsSchema,
    async (args, ctx): Promise<MCPToolResult> => {
      const { project_id, redirect_urls } = args as {
        project_id: string;
        redirect_urls: string[];
      };

      // Check access - admin only
      if (ctx.role !== 'service' && ctx.role !== 'admin') {
        return {
          success: false,
          error: 'Only admins can update redirect URLs',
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

      logger.info({ userId: ctx.userId, project_id, urlCount: redirect_urls.length }, 'MCP: update_redirect_urls');

      try {
        const result = await authSettingsService.updateUrls(project_id, undefined, redirect_urls);

        if (!result) {
          return {
            success: false,
            error: 'Auth settings not found',
            errorCode: 'NOT_FOUND',
          };
        }

        return {
          success: true,
          result: {
            redirectUrls: result.redirectUrls,
            message: `Updated ${redirect_urls.length} redirect URL(s).`,
          },
          affectedResources: [`project:${project_id}`],
        };
      } catch (error: any) {
        return {
          success: false,
          error: `Failed to update redirect URLs: ${error.message}`,
          errorCode: 'UPDATE_FAILED',
        };
      }
    }
  );

  logger.debug('Auth tools registered (5 tools)');
}
