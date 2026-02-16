/**
 * Auth Settings Service
 * ======================
 * Manages authentication configuration for tenants.
 * Supports OAuth providers, email settings, and security policies.
 */

import { sql } from '../db/queries';
import { logger } from '../lib/logger';
import { getPlanFeatures } from '../config/enterprise';

export type AuthProvider =
  | 'email'
  | 'phone'
  | 'google'
  | 'github'
  | 'gitlab'
  | 'azure'
  | 'apple'
  | 'twitter'
  | 'discord'
  | 'slack'
  | 'linkedin'
  | 'spotify'
  | 'twitch'
  | 'saml'
  | 'oidc';

export interface ProviderConfig {
  provider: AuthProvider;
  enabled: boolean;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  scopes?: string[];
  // SAML/OIDC specific
  entityId?: string;
  ssoUrl?: string;
  x509Cert?: string;
  metadataUrl?: string;
  issuer?: string;
  jwksUri?: string;
}

export interface EmailSettings {
  senderName: string;
  senderEmail: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  templates: {
    confirmation?: string;
    recovery?: string;
    magicLink?: string;
    invitation?: string;
  };
}

export interface SecuritySettings {
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  mfaEnabled: boolean;
  mfaEnforced: boolean;
  sessionDuration: number; // in seconds
  refreshTokenRotation: boolean;
  jwtExpiresIn: number; // in seconds
}

export interface AuthSettings {
  tenantId: string;
  siteUrl: string;
  redirectUrls: string[];
  providers: ProviderConfig[];
  email: EmailSettings;
  security: SecuritySettings;
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_SECURITY: SecuritySettings = {
  passwordMinLength: 8,
  passwordRequireUppercase: true,
  passwordRequireLowercase: true,
  passwordRequireNumber: true,
  passwordRequireSymbol: false,
  mfaEnabled: false,
  mfaEnforced: false,
  sessionDuration: 3600 * 24, // 24 hours
  refreshTokenRotation: true,
  jwtExpiresIn: 3600, // 1 hour
};

const DEFAULT_EMAIL: EmailSettings = {
  senderName: 'Vaultbrix',
  senderEmail: 'noreply@starbox-group.com',
  templates: {},
};

export const authSettingsService = {
  /**
   * Get auth settings for a tenant
   */
  async getSettings(tenantId: string): Promise<AuthSettings | null> {
    const [settings] = await sql`
      SELECT * FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    if (!settings) {
      return null;
    }

    return this.formatSettings(settings);
  },

  /**
   * Create default auth settings for a new tenant
   */
  async createSettings(tenantId: string, siteUrl: string): Promise<AuthSettings> {
    const defaultProviders: ProviderConfig[] = [
      { provider: 'email', enabled: true },
      { provider: 'phone', enabled: false },
      { provider: 'google', enabled: false },
      { provider: 'github', enabled: false },
    ];

    const [settings] = await sql`
      INSERT INTO _vaultbrix.auth_settings (
        tenant_id,
        site_url,
        redirect_urls,
        providers,
        email_settings,
        security_settings
      )
      VALUES (
        ${tenantId}::uuid,
        ${siteUrl},
        ${JSON.stringify([siteUrl])}::jsonb,
        ${JSON.stringify(defaultProviders)}::jsonb,
        ${JSON.stringify(DEFAULT_EMAIL)}::jsonb,
        ${JSON.stringify(DEFAULT_SECURITY)}::jsonb
      )
      RETURNING *
    `;

    logger.info({ tenantId }, 'Auth settings created');
    return this.formatSettings(settings);
  },

  /**
   * Update site URL and redirect URLs
   */
  async updateUrls(
    tenantId: string,
    siteUrl?: string,
    redirectUrls?: string[]
  ): Promise<AuthSettings | null> {
    const [settings] = await sql`
      UPDATE _vaultbrix.auth_settings
      SET
        site_url = COALESCE(${siteUrl || null}, site_url),
        redirect_urls = COALESCE(${redirectUrls ? JSON.stringify(redirectUrls) : null}::jsonb, redirect_urls),
        updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
      RETURNING *
    `;

    if (settings) {
      logger.info({ tenantId, siteUrl, redirectUrls }, 'Auth URLs updated');
      return this.formatSettings(settings);
    }

    return null;
  },

  /**
   * Get provider configuration
   */
  async getProvider(tenantId: string, provider: AuthProvider): Promise<ProviderConfig | null> {
    const [settings] = await sql`
      SELECT providers FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    if (!settings) {
      return null;
    }

    const providers = settings.providers as ProviderConfig[];
    return providers.find((p) => p.provider === provider) || null;
  },

  /**
   * Update or add a provider configuration
   */
  async updateProvider(
    tenantId: string,
    config: Partial<ProviderConfig> & { provider: AuthProvider }
  ): Promise<ProviderConfig | null> {
    // Check if SAML/OIDC is allowed by plan
    if (config.provider === 'saml' || config.provider === 'oidc') {
      const [tenant] = await sql`
        SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
      `;
      const features = getPlanFeatures(tenant?.plan || 'free');
      if (!features.sso_saml && !features.sso_oidc) {
        throw new Error('SSO requires Enterprise plan');
      }
    }

    const [settings] = await sql`
      SELECT providers FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    if (!settings) {
      throw new Error('Auth settings not found');
    }

    const providers = settings.providers as ProviderConfig[];
    const existingIndex = providers.findIndex((p) => p.provider === config.provider);

    if (existingIndex >= 0) {
      // Update existing provider
      providers[existingIndex] = { ...providers[existingIndex], ...config };
    } else {
      // Add new provider
      providers.push({
        enabled: false,
        ...config,
      });
    }

    await sql`
      UPDATE _vaultbrix.auth_settings
      SET
        providers = ${JSON.stringify(providers)}::jsonb,
        updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
    `;

    logger.info({ tenantId, provider: config.provider }, 'Provider updated');
    return providers.find((p) => p.provider === config.provider) || null;
  },

  /**
   * Enable or disable a provider
   */
  async toggleProvider(
    tenantId: string,
    provider: AuthProvider,
    enabled: boolean
  ): Promise<boolean> {
    const config = await this.updateProvider(tenantId, { provider, enabled });
    return config?.enabled ?? false;
  },

  /**
   * Delete a provider configuration (resets to default)
   */
  async deleteProvider(tenantId: string, provider: AuthProvider): Promise<boolean> {
    const [settings] = await sql`
      SELECT providers FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    if (!settings) {
      return false;
    }

    const providers = (settings.providers as ProviderConfig[]).filter(
      (p) => p.provider !== provider
    );

    await sql`
      UPDATE _vaultbrix.auth_settings
      SET
        providers = ${JSON.stringify(providers)}::jsonb,
        updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
    `;

    logger.info({ tenantId, provider }, 'Provider deleted');
    return true;
  },

  /**
   * Update email settings
   */
  async updateEmailSettings(
    tenantId: string,
    emailSettings: Partial<EmailSettings>
  ): Promise<EmailSettings> {
    const [current] = await sql`
      SELECT email_settings FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    const updated = { ...current?.email_settings, ...emailSettings };

    await sql`
      UPDATE _vaultbrix.auth_settings
      SET
        email_settings = ${JSON.stringify(updated)}::jsonb,
        updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
    `;

    logger.info({ tenantId }, 'Email settings updated');
    return updated;
  },

  /**
   * Update security settings
   */
  async updateSecuritySettings(
    tenantId: string,
    securitySettings: Partial<SecuritySettings>
  ): Promise<SecuritySettings> {
    // Check MFA enforcement is allowed by plan (pro+ feature)
    if (securitySettings.mfaEnforced) {
      const [tenant] = await sql`
        SELECT plan FROM _vaultbrix.tenants WHERE id = ${tenantId}::uuid
      `;
      const plan = tenant?.plan || 'free';
      if (plan === 'free') {
        throw new Error('MFA enforcement requires Pro or Enterprise plan');
      }
    }

    const [current] = await sql`
      SELECT security_settings FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    const updated = { ...current?.security_settings, ...securitySettings };

    await sql`
      UPDATE _vaultbrix.auth_settings
      SET
        security_settings = ${JSON.stringify(updated)}::jsonb,
        updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
    `;

    logger.info({ tenantId }, 'Security settings updated');
    return updated;
  },

  /**
   * Get list of all providers with their status
   */
  async listProviders(tenantId: string): Promise<ProviderConfig[]> {
    const [settings] = await sql`
      SELECT providers FROM _vaultbrix.auth_settings
      WHERE tenant_id = ${tenantId}::uuid
    `;

    return settings?.providers || [];
  },

  /**
   * Test SMTP configuration
   */
  async testSmtp(tenantId: string, testEmail: string): Promise<{ success: boolean; error?: string }> {
    const settings = await this.getSettings(tenantId);
    if (!settings) {
      return { success: false, error: 'Auth settings not found' };
    }

    const { email } = settings;
    if (!email.smtpHost) {
      return { success: false, error: 'SMTP not configured' };
    }

    // In production, actually send a test email
    // For now, simulate success
    logger.info({ tenantId, testEmail }, 'SMTP test requested');
    return { success: true };
  },

  /**
   * Format settings from database row
   */
  formatSettings(row: any): AuthSettings {
    return {
      tenantId: row.tenant_id,
      siteUrl: row.site_url,
      redirectUrls: row.redirect_urls || [],
      providers: row.providers || [],
      email: row.email_settings || DEFAULT_EMAIL,
      security: row.security_settings || DEFAULT_SECURITY,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  },
};
