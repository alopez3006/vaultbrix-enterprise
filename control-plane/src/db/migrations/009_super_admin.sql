-- Migration: 009_super_admin
-- Purpose: Add platform super admin support for cross-tenant management
-- Date: 2026-02-11
-- Author: Claude + alopez

-- =============================================================================
-- Super Admin Users Table
-- =============================================================================
-- This table stores platform-level administrators who can access all tenants
-- Separate from tenant_users which are tenant-scoped

CREATE TABLE IF NOT EXISTS _vaultbrix.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Identity
  email VARCHAR(255) UNIQUE NOT NULL,

  -- Role: super_admin has full access, support is read-only (future)
  role VARCHAR(20) NOT NULL DEFAULT 'super_admin'
    CHECK (role IN ('super_admin', 'support')),

  -- Status: active admins can access, suspended are blocked
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended')),

  -- Audit trail
  granted_by VARCHAR(255),  -- Email of admin who promoted this user
  granted_at TIMESTAMPTZ DEFAULT now(),
  last_login_at TIMESTAMPTZ,

  -- Extensible metadata
  metadata JSONB DEFAULT '{}'::jsonb,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================================================
-- Indexes
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_admin_users_email
  ON _vaultbrix.admin_users(email);

CREATE INDEX IF NOT EXISTS idx_admin_users_active
  ON _vaultbrix.admin_users(status)
  WHERE status = 'active';

-- =============================================================================
-- Comments
-- =============================================================================

COMMENT ON TABLE _vaultbrix.admin_users IS
  'Platform super admins with cross-tenant access. Checked during JWT token generation.';

COMMENT ON COLUMN _vaultbrix.admin_users.role IS
  'super_admin: full platform access; support: read-only access (future)';

COMMENT ON COLUMN _vaultbrix.admin_users.granted_by IS
  'Email of the admin who promoted this user to super admin';

-- =============================================================================
-- Seed Initial Super Admin
-- =============================================================================

INSERT INTO _vaultbrix.admin_users (email, role, status, granted_by, metadata)
VALUES (
  'alopez.nevicom@gmail.com',
  'super_admin',
  'active',
  'system',
  '{"notes": "Initial platform admin", "promoted_reason": "Founder"}'::jsonb
)
ON CONFLICT (email) DO UPDATE SET
  status = 'active',
  updated_at = now();

-- =============================================================================
-- Row Level Security
-- =============================================================================

ALTER TABLE _vaultbrix.admin_users ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write admin users (control-plane API only)
-- This prevents direct database access from clients
DROP POLICY IF EXISTS "service_role_full_access" ON _vaultbrix.admin_users;
CREATE POLICY "service_role_full_access" ON _vaultbrix.admin_users
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Postgres superuser bypass
DROP POLICY IF EXISTS "postgres_full_access" ON _vaultbrix.admin_users;
CREATE POLICY "postgres_full_access" ON _vaultbrix.admin_users
  TO postgres
  USING (true)
  WITH CHECK (true);

-- =============================================================================
-- Update Trigger
-- =============================================================================

-- Reuse existing trigger function if available
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_admin_users_updated_at'
  ) THEN
    CREATE TRIGGER update_admin_users_updated_at
      BEFORE UPDATE ON _vaultbrix.admin_users
      FOR EACH ROW
      EXECUTE FUNCTION _vaultbrix.update_updated_at_column();
  END IF;
EXCEPTION
  WHEN undefined_function THEN
    -- Trigger function doesn't exist, create it
    CREATE OR REPLACE FUNCTION _vaultbrix.update_updated_at_column()
    RETURNS TRIGGER AS $func$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $func$ LANGUAGE plpgsql;

    CREATE TRIGGER update_admin_users_updated_at
      BEFORE UPDATE ON _vaultbrix.admin_users
      FOR EACH ROW
      EXECUTE FUNCTION _vaultbrix.update_updated_at_column();
END
$$;

-- =============================================================================
-- Permissions
-- =============================================================================

GRANT ALL ON _vaultbrix.admin_users TO postgres;
GRANT ALL ON _vaultbrix.admin_users TO service_role;

-- =============================================================================
-- Migration Record
-- =============================================================================

INSERT INTO _vaultbrix.schema_migrations (version)
VALUES ('009_super_admin')
ON CONFLICT (version) DO NOTHING;

-- =============================================================================
-- Verification Query (run after migration)
-- =============================================================================
-- SELECT * FROM _vaultbrix.admin_users;
-- Expected: 1 row with alopez.nevicom@gmail.com as super_admin
