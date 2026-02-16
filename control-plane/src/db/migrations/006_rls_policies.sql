-- =============================================================================
-- Migration: 006_rls_policies.sql
-- Description: Add Row Level Security policies to system tables
-- =============================================================================

-- =============================================================================
-- TENANTS TABLE RLS
-- =============================================================================

-- Enable RLS on tenants table
ALTER TABLE _vaultbrix.tenants ENABLE ROW LEVEL SECURITY;

-- Service role has full access (for control plane operations)
CREATE POLICY "tenants_service_role_all" ON _vaultbrix.tenants
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Authenticated users can only see tenants they own
CREATE POLICY "tenants_owner_select" ON _vaultbrix.tenants
  FOR SELECT
  TO authenticated
  USING (
    owner_email = current_setting('request.jwt.claims', true)::json->>'email'
  );

-- =============================================================================
-- BRANCHES TABLE RLS
-- =============================================================================

ALTER TABLE _vaultbrix.branches ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "branches_service_role_all" ON _vaultbrix.branches
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can access branches for tenants they own
CREATE POLICY "branches_tenant_owner" ON _vaultbrix.branches
  FOR ALL
  TO authenticated
  USING (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  );

-- =============================================================================
-- ACTIVITY LOG TABLE RLS
-- =============================================================================

ALTER TABLE _vaultbrix.activity_log ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "activity_log_service_role_all" ON _vaultbrix.activity_log
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can read activity for their tenants
CREATE POLICY "activity_log_tenant_owner_select" ON _vaultbrix.activity_log
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  );

-- =============================================================================
-- RECOVERY POINTS TABLE RLS
-- =============================================================================

ALTER TABLE _vaultbrix.recovery_points ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "recovery_points_service_role_all" ON _vaultbrix.recovery_points
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can access recovery points for their tenants
CREATE POLICY "recovery_points_tenant_owner" ON _vaultbrix.recovery_points
  FOR ALL
  TO authenticated
  USING (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  );

-- =============================================================================
-- BACKUPS TABLE RLS
-- =============================================================================

ALTER TABLE _vaultbrix.backups ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "backups_service_role_all" ON _vaultbrix.backups
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can access backups for their tenants
CREATE POLICY "backups_tenant_owner" ON _vaultbrix.backups
  FOR ALL
  TO authenticated
  USING (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  );

-- =============================================================================
-- USAGE LOGS TABLE RLS
-- =============================================================================

ALTER TABLE _vaultbrix.usage_logs ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "usage_logs_service_role_all" ON _vaultbrix.usage_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can read usage logs for their tenants
CREATE POLICY "usage_logs_tenant_owner_select" ON _vaultbrix.usage_logs
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT id FROM _vaultbrix.tenants
      WHERE owner_email = current_setting('request.jwt.claims', true)::json->>'email'
    )
  );

-- =============================================================================
-- MIGRATIONS TABLE RLS
-- =============================================================================

-- Check if migrations table exists before adding RLS
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = '_vaultbrix' AND table_name = 'migrations'
  ) THEN
    ALTER TABLE _vaultbrix.migrations ENABLE ROW LEVEL SECURITY;

    -- Service role has full access
    EXECUTE 'CREATE POLICY "migrations_service_role_all" ON _vaultbrix.migrations
      FOR ALL TO service_role USING (true) WITH CHECK (true)';

    -- Users can access migrations for their tenants
    EXECUTE 'CREATE POLICY "migrations_tenant_owner" ON _vaultbrix.migrations
      FOR ALL TO authenticated
      USING (tenant_id IN (SELECT id FROM _vaultbrix.tenants WHERE owner_email = current_setting(''request.jwt.claims'', true)::json->>''email''))
      WITH CHECK (tenant_id IN (SELECT id FROM _vaultbrix.tenants WHERE owner_email = current_setting(''request.jwt.claims'', true)::json->>''email''))';
  END IF;
END $$;

-- =============================================================================
-- BACKUP SCHEDULES TABLE RLS
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = '_vaultbrix' AND table_name = 'backup_schedules'
  ) THEN
    ALTER TABLE _vaultbrix.backup_schedules ENABLE ROW LEVEL SECURITY;

    EXECUTE 'CREATE POLICY "backup_schedules_service_role_all" ON _vaultbrix.backup_schedules
      FOR ALL TO service_role USING (true) WITH CHECK (true)';

    EXECUTE 'CREATE POLICY "backup_schedules_tenant_owner" ON _vaultbrix.backup_schedules
      FOR ALL TO authenticated
      USING (tenant_id IN (SELECT id FROM _vaultbrix.tenants WHERE owner_email = current_setting(''request.jwt.claims'', true)::json->>''email''))
      WITH CHECK (tenant_id IN (SELECT id FROM _vaultbrix.tenants WHERE owner_email = current_setting(''request.jwt.claims'', true)::json->>''email''))';
  END IF;
END $$;

-- =============================================================================
-- GRANT USAGE ON _vaultbrix SCHEMA
-- =============================================================================

GRANT USAGE ON SCHEMA _vaultbrix TO authenticated;
GRANT USAGE ON SCHEMA _vaultbrix TO service_role;

-- Grant SELECT on specific tables to authenticated users (RLS will filter)
GRANT SELECT ON _vaultbrix.tenants TO authenticated;
GRANT SELECT ON _vaultbrix.branches TO authenticated;
GRANT SELECT ON _vaultbrix.backups TO authenticated;
GRANT SELECT ON _vaultbrix.recovery_points TO authenticated;
GRANT SELECT ON _vaultbrix.usage_logs TO authenticated;
GRANT SELECT ON _vaultbrix.activity_log TO authenticated;

-- Service role gets full access
GRANT ALL ON ALL TABLES IN SCHEMA _vaultbrix TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA _vaultbrix TO service_role;
