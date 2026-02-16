import { tenantQueries, schemaQueries } from '../db/queries';
import { customAlphabet } from 'nanoid';
import { initializeSniparaForTenant } from './snipara';
import { activityService } from './activity';
import { backupService } from './backup';
import { emailService } from './email';
import { authSettingsService } from './auth-settings';

// Generate URL-safe slugs
const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8);

// Generate secure passwords (24 chars, no ambiguous characters)
const generatePassword = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', 24);

// Get encryption key from environment
const getEncryptionKey = () => {
  const key = process.env.DB_PASSWORD_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!key) {
    throw new Error('DB_PASSWORD_ENCRYPTION_KEY or JWT_SECRET is required for password encryption');
  }
  return key;
};

export interface CreateTenantInput {
  name: string;
  ownerEmail: string;
  slug?: string;
  plan?: 'free' | 'pro' | 'enterprise';
}

export interface TenantResult {
  id: string;
  slug: string;
  name: string;
  status: string;
  plan: string;
  ownerEmail: string;
  schemaName: string;
  createdAt: Date;
  sniparaProjectId?: string;
  sniparaMcpEndpoint?: string;
}

export const provisioner = {
  /**
   * Provision a new tenant with schema and default tables
   */
  async createTenant(input: CreateTenantInput): Promise<TenantResult> {
    const slug = input.slug || nanoid();

    // 1. Generate database password for tenant
    const dbPassword = generatePassword();

    // 2. Create tenant record
    const tenant = await tenantQueries.create({
      slug,
      name: input.name,
      ownerEmail: input.ownerEmail,
      plan: input.plan || 'free',
    });

    // 3. Create tenant schema with default tables and database role
    const schemaName = await schemaQueries.createTenantSchema(slug, dbPassword);

    // 4. Store encrypted password
    try {
      const encryptionKey = getEncryptionKey();
      await tenantQueries.storePassword(tenant.id, dbPassword, encryptionKey);
      console.log(`Database password stored for ${slug}`);
    } catch (error) {
      console.error(`Failed to store encrypted password for ${slug}:`, error);
      // Continue - the role was still created with the password
    }

    // 3. Initialize Snipara Context Engine for the tenant
    try {
      const sniparaResult = await initializeSniparaForTenant(tenant.id, slug);
      console.log(`Snipara initialized for ${slug}: ${sniparaResult.context.tokenEstimate} tokens`);
    } catch (error) {
      console.error(`Failed to initialize Snipara for ${slug}:`, error);
      // Non-blocking - tenant creation continues even if Snipara fails
    }

    // 4. Initialize scale-to-zero config based on plan
    try {
      const scaleConfig = activityService.getScaleToZeroConfig(tenant.plan);
      console.log(`Scale-to-zero configured for ${slug}: idle timeout ${scaleConfig.idle_timeout_minutes}min`);
    } catch (error) {
      console.error(`Failed to configure scale-to-zero for ${slug}:`, error);
    }

    // 5. Set up default backup schedule based on plan
    try {
      const retentionPolicy = backupService.getRetentionPolicy(tenant.plan);
      await backupService.upsertSchedule(tenant.id, {
        schedule_type: tenant.plan === 'free' ? 'daily' : 'hourly',
        retention_hours: retentionPolicy.max_retention_hours,
        enabled: true,
      });
      console.log(`Backup schedule configured for ${slug}: ${retentionPolicy.max_retention_hours}h retention`);
    } catch (error) {
      console.error(`Failed to configure backup schedule for ${slug}:`, error);
    }

    // 6. Log the creation event
    await tenantQueries.logUsage(tenant.id, 'tenant_created', {
      slug,
      plan: tenant.plan,
    });

    // 7. Send project created email notification
    try {
      await emailService.sendProjectCreated(
        tenant.owner_email,
        tenant.name,
        slug,
        tenant.plan
      );
    } catch (error) {
      console.error(`Failed to send project created email for ${slug}:`, error);
      // Non-blocking - tenant creation continues even if email fails
    }

    // 8. Create default auth settings for the tenant
    try {
      await authSettingsService.createSettings(tenant.id, 'https://app.vaultbrix.com');
      console.log(`Auth settings created for ${slug}`);
    } catch (error) {
      console.error(`Failed to create auth settings for ${slug}:`, error);
      // Non-blocking - tenant creation continues even if auth settings creation fails
    }

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      plan: tenant.plan,
      ownerEmail: tenant.owner_email,
      schemaName,
      createdAt: tenant.created_at,
    };
  },

  /**
   * Pause a tenant (disable access but keep data)
   */
  async pauseTenant(idOrSlug: string): Promise<TenantResult | null> {
    const [existing] = await tenantQueries.get(idOrSlug);
    if (!existing) return null;

    const tenant = await tenantQueries.pause(existing.id);
    if (!tenant) return null;

    await tenantQueries.logUsage(tenant.id, 'tenant_paused', {});

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      plan: tenant.plan,
      ownerEmail: tenant.owner_email,
      schemaName: `tenant_${tenant.slug}`,
      createdAt: tenant.created_at,
    };
  },

  /**
   * Resume a paused tenant
   */
  async resumeTenant(idOrSlug: string): Promise<TenantResult | null> {
    const [existing] = await tenantQueries.get(idOrSlug);
    if (!existing) return null;

    const tenant = await tenantQueries.resume(existing.id);
    if (!tenant) return null;

    await tenantQueries.logUsage(tenant.id, 'tenant_resumed', {});

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      plan: tenant.plan,
      ownerEmail: tenant.owner_email,
      schemaName: `tenant_${tenant.slug}`,
      createdAt: tenant.created_at,
    };
  },

  /**
   * Update tenant metadata (name, displayName)
   */
  async updateTenant(idOrSlug: string, data: { name?: string; displayName?: string }): Promise<TenantResult | null> {
    const [existing] = await tenantQueries.get(idOrSlug);
    if (!existing) return null;

    const tenant = await tenantQueries.update(existing.id, data);
    if (!tenant) return null;

    await tenantQueries.logUsage(tenant.id, 'tenant_updated', { fields: Object.keys(data) });

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      plan: tenant.plan,
      ownerEmail: tenant.owner_email,
      schemaName: `tenant_${tenant.slug}`,
      createdAt: tenant.created_at,
    };
  },

  /**
   * Delete a tenant (soft delete + optional schema drop)
   */
  async deleteTenant(idOrSlug: string, dropSchema = false): Promise<boolean> {
    const [existing] = await tenantQueries.get(idOrSlug);
    if (!existing) return false;

    // Store tenant info before deletion for email
    const tenantName = existing.name;
    const tenantSlug = existing.slug;
    const ownerEmail = existing.owner_email;

    // Soft delete the tenant record
    const tenant = await tenantQueries.delete(existing.id);
    if (!tenant) return false;

    // Optionally drop the schema
    if (dropSchema) {
      await schemaQueries.dropTenantSchema(tenant.slug);
    }

    await tenantQueries.logUsage(tenant.id, 'tenant_deleted', {
      schemaDropped: dropSchema,
    });

    // Send project deleted email notification
    try {
      await emailService.sendProjectDeleted(ownerEmail, tenantName, tenantSlug);
    } catch (error) {
      console.error(`Failed to send project deleted email for ${tenantSlug}:`, error);
      // Non-blocking
    }

    return true;
  },

  /**
   * Get tenant info
   */
  async getTenant(idOrSlug: string): Promise<TenantResult | null> {
    const [tenant] = await tenantQueries.get(idOrSlug);
    if (!tenant) return null;

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      plan: tenant.plan,
      ownerEmail: tenant.owner_email,
      schemaName: `tenant_${tenant.slug}`,
      createdAt: tenant.created_at,
    };
  },

  /**
   * List all tenants
   */
  async listTenants(status?: string): Promise<TenantResult[]> {
    const tenants = await tenantQueries.list(status);

    return tenants.map((t: any) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      status: t.status,
      plan: t.plan,
      ownerEmail: t.owner_email,
      schemaName: `tenant_${t.slug}`,
      createdAt: t.created_at,
    }));
  },

  /**
   * Get tenant database password (decrypted)
   */
  async getTenantPassword(idOrSlug: string): Promise<string | null> {
    const [existing] = await tenantQueries.get(idOrSlug);
    if (!existing) return null;

    try {
      const encryptionKey = getEncryptionKey();
      return await tenantQueries.getPassword(existing.id, encryptionKey);
    } catch (error) {
      console.error(`Failed to get password for ${idOrSlug}:`, error);
      return null;
    }
  },

  /**
   * Rotate tenant database password
   */
  async rotateTenantPassword(idOrSlug: string): Promise<string | null> {
    const [existing] = await tenantQueries.get(idOrSlug);
    if (!existing) return null;

    try {
      const encryptionKey = getEncryptionKey();
      const newPassword = await tenantQueries.rotatePassword(existing.id, encryptionKey);

      await tenantQueries.logUsage(existing.id, 'password_rotated', {});

      return newPassword;
    } catch (error) {
      console.error(`Failed to rotate password for ${idOrSlug}:`, error);
      return null;
    }
  },
};
