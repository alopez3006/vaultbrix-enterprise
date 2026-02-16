import postgres from 'postgres';

// Database connection - MUST be set via environment variable
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

export const sql = postgres(connectionString);

// Tenant queries
export const tenantQueries = {
  // List all tenants
  async list(status?: string) {
    if (status) {
      return sql`
        SELECT id, slug, name, status, plan, owner_email, created_at, updated_at
        FROM _vaultbrix.tenants
        WHERE status = ${status}
        ORDER BY created_at DESC
      `;
    }
    return sql`
      SELECT id, slug, name, status, plan, owner_email, created_at, updated_at
      FROM _vaultbrix.tenants
      WHERE status != 'deleted'
      ORDER BY created_at DESC
    `;
  },

  // Get tenant by ID or slug
  async get(idOrSlug: string) {
    return sql`
      SELECT * FROM _vaultbrix.tenants
      WHERE (id::text = ${idOrSlug} OR slug = ${idOrSlug})
        AND status != 'deleted'
      LIMIT 1
    `;
  },

  // Create tenant
  async create(data: {
    slug: string;
    name: string;
    ownerEmail: string;
    plan?: string;
  }) {
    const [tenant] = await sql`
      INSERT INTO _vaultbrix.tenants (slug, name, owner_email, plan)
      VALUES (${data.slug}, ${data.name}, ${data.ownerEmail}, ${data.plan || 'free'})
      RETURNING *
    `;
    return tenant;
  },

  // Update tenant
  async update(id: string, data: Partial<{
    name: string;
    displayName: string;
    status: string;
    plan: string;
    metadata: object;
  }>) {
    // Build dynamic update query
    const [updated] = await sql`
      UPDATE _vaultbrix.tenants
      SET
        name = COALESCE(${data.name ?? null}, name),
        updated_at = now()
      WHERE id::text = ${id} AND status != 'deleted'
      RETURNING *
    `;
    return updated;
  },

  // Pause tenant
  async pause(id: string) {
    const [tenant] = await sql`
      UPDATE _vaultbrix.tenants
      SET status = 'paused', paused_at = now()
      WHERE id::text = ${id} AND status = 'active'
      RETURNING *
    `;
    return tenant;
  },

  // Resume tenant
  async resume(id: string) {
    const [tenant] = await sql`
      UPDATE _vaultbrix.tenants
      SET status = 'active', paused_at = NULL
      WHERE id::text = ${id} AND status = 'paused'
      RETURNING *
    `;
    return tenant;
  },

  // Soft delete tenant
  async delete(id: string) {
    const [tenant] = await sql`
      UPDATE _vaultbrix.tenants
      SET status = 'deleted', deleted_at = now()
      WHERE id::text = ${id} AND status != 'deleted'
      RETURNING *
    `;
    return tenant;
  },

  // Log usage event
  async logUsage(tenantId: string, eventType: string, eventData: object = {}) {
    await sql`
      INSERT INTO _vaultbrix.usage_logs (tenant_id, event_type, event_data)
      VALUES (${tenantId}::uuid, ${eventType}, ${JSON.stringify(eventData)})
    `;
  },

  // Store password for tenant (encrypts and saves)
  async storePassword(tenantId: string, password: string, encryptionKey: string): Promise<void> {
    await sql`
      UPDATE _vaultbrix.tenants
      SET
        db_password_encrypted = _vaultbrix.encrypt_password(${password}, ${encryptionKey}),
        db_password_hash = crypt(${password}, gen_salt('bf')),
        db_password_rotated_at = now()
      WHERE id::text = ${tenantId}
    `;
  },

  // Get decrypted password for tenant
  async getPassword(tenantId: string, encryptionKey: string): Promise<string | null> {
    const [result] = await sql`
      SELECT _vaultbrix.decrypt_password(db_password_encrypted, ${encryptionKey}) as password
      FROM _vaultbrix.tenants
      WHERE id::text = ${tenantId}
    `;
    return result?.password || null;
  },

  // Rotate password for tenant (generates new password, updates role, stores encrypted)
  async rotatePassword(tenantId: string, encryptionKey: string): Promise<string> {
    const [result] = await sql`
      SELECT _vaultbrix.rotate_tenant_password(${tenantId}::uuid, ${encryptionKey}) as password
    `;
    return result.password;
  },
};

// Schema provisioning queries
export const schemaQueries = {
  // Create tenant schema with default tables and RLS policies
  async createTenantSchema(tenantId: string, password?: string) {
    const schemaName = `tenant_${tenantId}`;
    const roleName = `tenant_${tenantId}`;

    await sql.unsafe(`
      -- Create schema
      CREATE SCHEMA IF NOT EXISTS ${schemaName};

      -- Create roles for this tenant
      DO $$ BEGIN
        CREATE ROLE ${schemaName}_anon NOLOGIN;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      DO $$ BEGIN
        CREATE ROLE ${schemaName}_authenticated NOLOGIN;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      -- Grant schema usage
      GRANT USAGE ON SCHEMA ${schemaName} TO ${schemaName}_anon;
      GRANT USAGE ON SCHEMA ${schemaName} TO ${schemaName}_authenticated;
      GRANT USAGE ON SCHEMA ${schemaName} TO service_role;

      -- Default profiles table with user_id for RLS
      CREATE TABLE IF NOT EXISTS ${schemaName}.profiles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
        email TEXT UNIQUE NOT NULL,
        display_name TEXT,
        avatar_url TEXT,
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now(),
        metadata JSONB DEFAULT '{}'::jsonb
      );

      -- Create index on user_id for faster RLS lookups
      CREATE INDEX IF NOT EXISTS idx_${schemaName}_profiles_user_id
        ON ${schemaName}.profiles(user_id);

      -- Enable Row Level Security
      ALTER TABLE ${schemaName}.profiles ENABLE ROW LEVEL SECURITY;

      -- =======================================================================
      -- RLS POLICIES FOR PROFILES TABLE
      -- =======================================================================

      -- Policy: Users can only view their own profile
      CREATE POLICY "profiles_select_own" ON ${schemaName}.profiles
        FOR SELECT
        TO ${schemaName}_authenticated
        USING (user_id = auth.uid());

      -- Policy: Users can only insert their own profile
      CREATE POLICY "profiles_insert_own" ON ${schemaName}.profiles
        FOR INSERT
        TO ${schemaName}_authenticated
        WITH CHECK (user_id = auth.uid());

      -- Policy: Users can only update their own profile
      CREATE POLICY "profiles_update_own" ON ${schemaName}.profiles
        FOR UPDATE
        TO ${schemaName}_authenticated
        USING (user_id = auth.uid())
        WITH CHECK (user_id = auth.uid());

      -- Policy: Users can only delete their own profile
      CREATE POLICY "profiles_delete_own" ON ${schemaName}.profiles
        FOR DELETE
        TO ${schemaName}_authenticated
        USING (user_id = auth.uid());

      -- Policy: Anon users can read public profiles (if needed)
      CREATE POLICY "profiles_anon_select" ON ${schemaName}.profiles
        FOR SELECT
        TO ${schemaName}_anon
        USING (true);

      -- Policy: Service role bypasses all RLS (for admin operations)
      CREATE POLICY "profiles_service_role_all" ON ${schemaName}.profiles
        FOR ALL
        TO service_role
        USING (true)
        WITH CHECK (true);

      -- =======================================================================
      -- GRANTS
      -- =======================================================================

      -- Grant table permissions
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schemaName}
        TO ${schemaName}_authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA ${schemaName}
        TO ${schemaName}_anon;
      GRANT ALL ON ALL TABLES IN SCHEMA ${schemaName}
        TO service_role;

      -- Default permissions for future tables
      ALTER DEFAULT PRIVILEGES IN SCHEMA ${schemaName}
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${schemaName}_authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA ${schemaName}
        GRANT SELECT ON TABLES TO ${schemaName}_anon;
      ALTER DEFAULT PRIVILEGES IN SCHEMA ${schemaName}
        GRANT ALL ON TABLES TO service_role;

      -- Grant sequence usage for auto-increment columns
      GRANT USAGE ON ALL SEQUENCES IN SCHEMA ${schemaName}
        TO ${schemaName}_authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA ${schemaName}
        GRANT USAGE ON SEQUENCES TO ${schemaName}_authenticated;
    `);

    // Create the tenant database role with login if password provided
    if (password) {
      await sql.unsafe(`
        -- Create tenant login role
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${roleName}') THEN
            CREATE ROLE ${roleName} LOGIN PASSWORD '${password.replace(/'/g, "''")}';
          ELSE
            ALTER ROLE ${roleName} PASSWORD '${password.replace(/'/g, "''")}';
          END IF;
        END $$;

        -- Grant connect and schema permissions on TENANT schema
        GRANT CONNECT ON DATABASE postgres TO ${roleName};
        GRANT USAGE ON SCHEMA ${schemaName} TO ${roleName};
        GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA ${schemaName} TO ${roleName};
        GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA ${schemaName} TO ${roleName};
        ALTER DEFAULT PRIVILEGES IN SCHEMA ${schemaName} GRANT ALL ON TABLES TO ${roleName};
        ALTER DEFAULT PRIVILEGES IN SCHEMA ${schemaName} GRANT ALL ON SEQUENCES TO ${roleName};

        -- Grant permissions on PUBLIC schema for full database access
        GRANT USAGE ON SCHEMA public TO ${roleName};
        GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${roleName};
        GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO ${roleName};
        GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO ${roleName};
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO ${roleName};
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO ${roleName};
      `);
    }

    return schemaName;
  },

  // Drop tenant schema
  async dropTenantSchema(tenantId: string) {
    const schemaName = `tenant_${tenantId}`;

    await sql.unsafe(`
      DROP SCHEMA IF EXISTS ${schemaName} CASCADE;
      DROP ROLE IF EXISTS ${schemaName}_anon;
      DROP ROLE IF EXISTS ${schemaName}_authenticated;
    `);
  },

  // Check if schema exists
  async schemaExists(tenantId: string) {
    const schemaName = `tenant_${tenantId}`;
    const result = await sql`
      SELECT schema_name FROM information_schema.schemata
      WHERE schema_name = ${schemaName}
    `;
    return result.length > 0;
  },

  /**
   * Re-grant permissions to tenant role on all tables in the schema.
   * This is needed after migrations because tables created by superuser
   * don't inherit the default privileges set for the tenant role.
   */
  async grantTenantPermissions(tenantSlug: string) {
    const schemaName = `tenant_${tenantSlug}`;
    const roleName = `tenant_${tenantSlug}`;

    // Check if the role exists first
    const roleExists = await sql`
      SELECT 1 FROM pg_roles WHERE rolname = ${roleName}
    `;

    if (roleExists.length === 0) {
      console.log(`Role ${roleName} does not exist, skipping permission grant`);
      return;
    }

    await sql.unsafe(`
      -- Grant SELECT, INSERT, UPDATE, DELETE on ALL existing tables in tenant schema
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schemaName} TO ${roleName};

      -- Grant USAGE on ALL sequences (for auto-increment columns)
      GRANT USAGE ON ALL SEQUENCES IN SCHEMA ${schemaName} TO ${roleName};

      -- Ensure schema usage is granted
      GRANT USAGE ON SCHEMA ${schemaName} TO ${roleName};

      -- Also grant to the anon/authenticated roles for RLS-based access
      GRANT SELECT ON ALL TABLES IN SCHEMA ${schemaName} TO ${schemaName}_anon;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schemaName} TO ${schemaName}_authenticated;
      GRANT ALL ON ALL TABLES IN SCHEMA ${schemaName} TO service_role;

      -- Grant sequence usage
      GRANT USAGE ON ALL SEQUENCES IN SCHEMA ${schemaName} TO ${schemaName}_authenticated;

      -- CRITICAL: Grant permissions on PUBLIC schema for full database access
      -- This allows tenant role to access public tables (extensions, shared data, etc.)
      GRANT USAGE ON SCHEMA public TO ${roleName};
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${roleName};
      GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO ${roleName};
      GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO ${roleName};

      -- Set default privileges for future tables in public schema
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO ${roleName};
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO ${roleName};
    `);

    console.log(`Permissions granted for ${roleName} on schemas ${schemaName} and public`);
  },

  /**
   * Grant permissions to ALL tenant roles on all tables.
   * Use this to fix existing tenants that were created before the permission fix.
   */
  async grantAllTenantsPermissions() {
    // Get all tenant slugs from the projects table
    const tenants = await sql`
      SELECT slug FROM _vaultbrix.projects WHERE status != 'deleted'
    `;

    const results: { slug: string; success: boolean; error?: string }[] = [];

    for (const tenant of tenants) {
      try {
        await this.grantTenantPermissions(tenant.slug);
        results.push({ slug: tenant.slug, success: true });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Failed to grant permissions for tenant ${tenant.slug}:`, errorMessage);
        results.push({ slug: tenant.slug, success: false, error: errorMessage });
      }
    }

    return results;
  },
};
