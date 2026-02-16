-- =============================================================================
-- Migration: 011_security_hardening.sql
-- Description: Security hardening - RLS for admin_users, query timeout, audit
-- Date: 2026-02-11
-- =============================================================================

-- =============================================================================
-- ADMIN USERS TABLE RLS
-- =============================================================================

-- Enable RLS on admin_users table
ALTER TABLE _vaultbrix.admin_users ENABLE ROW LEVEL SECURITY;

-- Service role has full access (for control plane operations)
CREATE POLICY "admin_users_service_role_all" ON _vaultbrix.admin_users
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Super admins can view other admins
-- Note: This uses the JWT claims set by the control plane
CREATE POLICY "admin_users_admin_select" ON _vaultbrix.admin_users
  FOR SELECT
  TO authenticated
  USING (
    -- User must be an active admin themselves to see other admins
    EXISTS (
      SELECT 1 FROM _vaultbrix.admin_users au
      WHERE au.email = current_setting('request.jwt.claims', true)::json->>'email'
        AND au.status = 'active'
    )
  );

-- Grant SELECT to authenticated for RLS to work
GRANT SELECT ON _vaultbrix.admin_users TO authenticated;

-- =============================================================================
-- QUERY TIMEOUT CONFIGURATION
-- =============================================================================

-- Set default statement timeout to 30 seconds for all sessions
-- This prevents DoS via expensive queries
ALTER DATABASE postgres SET statement_timeout = '30s';

-- Set for current session as well
SET statement_timeout = '30s';

-- =============================================================================
-- ADMIN AUDIT TRIGGER
-- =============================================================================

-- Function to log admin user changes
CREATE OR REPLACE FUNCTION _vaultbrix.audit_admin_changes()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO _vaultbrix.activity_log (tenant_id, event_type, event_data, user_id)
  VALUES (
    NULL,  -- No tenant context for admin operations
    'admin_user_' || lower(TG_OP),
    jsonb_build_object(
      'target_email', COALESCE(NEW.email, OLD.email),
      'target_role', COALESCE(NEW.role, OLD.role),
      'action', TG_OP,
      'changed_by', COALESCE(
        current_setting('request.jwt.claims', true)::json->>'email',
        'system'
      ),
      'timestamp', now()
    ),
    COALESCE(
      current_setting('request.jwt.claims', true)::json->>'sub',
      'system'
    )
  );
  RETURN COALESCE(NEW, OLD);
EXCEPTION
  WHEN OTHERS THEN
    -- Don't fail the operation if audit logging fails
    RAISE WARNING 'Audit logging failed: %', SQLERRM;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for admin user changes
DROP TRIGGER IF EXISTS audit_admin_users_changes ON _vaultbrix.admin_users;
CREATE TRIGGER audit_admin_users_changes
  AFTER INSERT OR UPDATE OR DELETE ON _vaultbrix.admin_users
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.audit_admin_changes();

-- =============================================================================
-- ADDITIONAL SECURITY CONSTRAINTS
-- =============================================================================

-- Prevent deletion of the last super admin
CREATE OR REPLACE FUNCTION _vaultbrix.prevent_last_admin_deletion()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM _vaultbrix.admin_users WHERE status = 'active' AND role = 'super_admin') <= 1
     AND OLD.status = 'active' AND OLD.role = 'super_admin'
     AND (NEW.status != 'active' OR NEW.role != 'super_admin' OR TG_OP = 'DELETE') THEN
    RAISE EXCEPTION 'Cannot remove the last active super admin';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS prevent_last_admin_deletion ON _vaultbrix.admin_users;
CREATE TRIGGER prevent_last_admin_deletion
  BEFORE UPDATE OR DELETE ON _vaultbrix.admin_users
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.prevent_last_admin_deletion();

-- =============================================================================
-- RECORD MIGRATION
-- =============================================================================

INSERT INTO _vaultbrix.schema_migrations (version) VALUES ('011_security_hardening')
ON CONFLICT (version) DO NOTHING;
