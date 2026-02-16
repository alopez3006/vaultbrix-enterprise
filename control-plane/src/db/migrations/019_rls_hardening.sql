-- Migration: 019_rls_hardening.sql
-- Description: Enable RLS on all _vaultbrix tables for SOC 2 compliance
-- SOC 2 Controls: CC6.1 (Access Control), CC6.3 (Role-Based Access), CC6.6 (Security Testing)
--
-- This migration addresses security scan findings by enabling Row Level Security
-- on 16 tables that were previously unprotected.

-- =============================================================================
-- ENABLE RLS ON ALL TABLES
-- =============================================================================

-- Custom Domains (tenant-scoped)
ALTER TABLE _vaultbrix.custom_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.custom_domains FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.domain_verification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.domain_verification_log FORCE ROW LEVEL SECURITY;

-- Edge Functions (tenant-scoped, high security)
ALTER TABLE _vaultbrix.edge_function_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.edge_function_audit_log FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.edge_function_env ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.edge_function_env FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.edge_function_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.edge_function_files FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.edge_function_invocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.edge_function_invocations FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.edge_function_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.edge_function_versions FORCE ROW LEVEL SECURITY;

-- Integrations (contains API tokens - high security)
ALTER TABLE _vaultbrix.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.integrations FORCE ROW LEVEL SECURITY;

-- Migration logs (tenant-scoped)
ALTER TABLE _vaultbrix.migration_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.migration_logs FORCE ROW LEVEL SECURITY;

-- Schema management (tenant-scoped)
ALTER TABLE _vaultbrix.schema_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.schema_definitions FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.schema_diffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.schema_diffs FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.schema_migrations FORCE ROW LEVEL SECURITY;

-- Storage (tenant-scoped, contains file access)
ALTER TABLE _vaultbrix.storage_bucket_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.storage_bucket_policies FORCE ROW LEVEL SECURITY;

ALTER TABLE _vaultbrix.storage_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.storage_objects FORCE ROW LEVEL SECURITY;

-- Tenant user invites (sensitive - invitation links)
ALTER TABLE _vaultbrix.tenant_user_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.tenant_user_invites FORCE ROW LEVEL SECURITY;

-- Waitlist (low risk but should still have RLS)
ALTER TABLE _vaultbrix.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.waitlist FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- SERVICE ROLE POLICIES (Full Access)
-- =============================================================================
-- Service role needs full access for system operations

DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'custom_domains',
        'domain_verification_log',
        'edge_function_audit_log',
        'edge_function_env',
        'edge_function_files',
        'edge_function_invocations',
        'edge_function_versions',
        'integrations',
        'migration_logs',
        'schema_definitions',
        'schema_diffs',
        'schema_migrations',
        'storage_bucket_policies',
        'storage_objects',
        'tenant_user_invites',
        'waitlist'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables
    LOOP
        -- Drop existing policy if exists (idempotent)
        EXECUTE format('DROP POLICY IF EXISTS %I_service_all ON _vaultbrix.%I', tbl, tbl);

        -- Create service role policy
        EXECUTE format(
            'CREATE POLICY %I_service_all ON _vaultbrix.%I
             FOR ALL TO service_role
             USING (true)
             WITH CHECK (true)',
            tbl, tbl
        );
    END LOOP;
END $$;

-- =============================================================================
-- HELPER FUNCTION: Get user email from JWT
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.current_user_email()
RETURNS TEXT AS $$
BEGIN
    RETURN COALESCE(
        current_setting('request.jwt.claims', true)::json->>'email',
        ''
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- HELPER FUNCTION: Check if user is admin
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN COALESCE(
        (current_setting('request.jwt.claims', true)::json->>'role') = 'admin'
        OR
        (current_setting('request.jwt.claims', true)::json->>'is_super_admin')::boolean = true,
        false
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- HELPER FUNCTION: Get accessible tenant IDs for current user
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.accessible_tenant_ids()
RETURNS SETOF UUID AS $$
DECLARE
    user_email TEXT;
BEGIN
    user_email := _vaultbrix.current_user_email();

    IF user_email = '' THEN
        RETURN;
    END IF;

    -- Return tenant IDs where user is owner or team member
    RETURN QUERY
    SELECT id FROM _vaultbrix.tenants WHERE owner_email = user_email
    UNION
    SELECT tenant_id FROM _vaultbrix.tenant_users WHERE email = user_email AND status = 'active';
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- TENANT ISOLATION POLICIES
-- =============================================================================

-- Custom domains: tenant can only see their own domains
DROP POLICY IF EXISTS custom_domains_tenant_isolation ON _vaultbrix.custom_domains;
CREATE POLICY custom_domains_tenant_isolation ON _vaultbrix.custom_domains
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

-- Domain verification log: follows custom_domains access
DROP POLICY IF EXISTS domain_verification_log_tenant_isolation ON _vaultbrix.domain_verification_log;
CREATE POLICY domain_verification_log_tenant_isolation ON _vaultbrix.domain_verification_log
    FOR SELECT TO authenticated
    USING (
        domain_id IN (
            SELECT id FROM _vaultbrix.custom_domains
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    );

-- Edge function tables: tenant isolation via function_id -> tenant_id chain
DROP POLICY IF EXISTS edge_function_env_tenant_isolation ON _vaultbrix.edge_function_env;
CREATE POLICY edge_function_env_tenant_isolation ON _vaultbrix.edge_function_env
    FOR ALL TO authenticated
    USING (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    )
    WITH CHECK (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (
                SELECT id FROM _vaultbrix.tenants
                WHERE owner_email = _vaultbrix.current_user_email()
            )
        )
    );

DROP POLICY IF EXISTS edge_function_files_tenant_isolation ON _vaultbrix.edge_function_files;
CREATE POLICY edge_function_files_tenant_isolation ON _vaultbrix.edge_function_files
    FOR ALL TO authenticated
    USING (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    )
    WITH CHECK (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (
                SELECT id FROM _vaultbrix.tenants
                WHERE owner_email = _vaultbrix.current_user_email()
            )
        )
    );

DROP POLICY IF EXISTS edge_function_versions_tenant_isolation ON _vaultbrix.edge_function_versions;
CREATE POLICY edge_function_versions_tenant_isolation ON _vaultbrix.edge_function_versions
    FOR ALL TO authenticated
    USING (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    )
    WITH CHECK (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (
                SELECT id FROM _vaultbrix.tenants
                WHERE owner_email = _vaultbrix.current_user_email()
            )
        )
    );

DROP POLICY IF EXISTS edge_function_invocations_tenant_isolation ON _vaultbrix.edge_function_invocations;
CREATE POLICY edge_function_invocations_tenant_isolation ON _vaultbrix.edge_function_invocations
    FOR SELECT TO authenticated
    USING (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    );

DROP POLICY IF EXISTS edge_function_audit_log_tenant_isolation ON _vaultbrix.edge_function_audit_log;
CREATE POLICY edge_function_audit_log_tenant_isolation ON _vaultbrix.edge_function_audit_log
    FOR SELECT TO authenticated
    USING (
        function_id IN (
            SELECT id FROM _vaultbrix.edge_functions
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    );

-- Integrations: tenant isolation
DROP POLICY IF EXISTS integrations_tenant_isolation ON _vaultbrix.integrations;
CREATE POLICY integrations_tenant_isolation ON _vaultbrix.integrations
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

-- Migration logs: admin read-only (system table, no tenant_id)
DROP POLICY IF EXISTS migration_logs_admin_read ON _vaultbrix.migration_logs;
CREATE POLICY migration_logs_admin_read ON _vaultbrix.migration_logs
    FOR SELECT TO authenticated
    USING (_vaultbrix.is_admin());

-- Schema tables: tenant isolation
DROP POLICY IF EXISTS schema_definitions_tenant_isolation ON _vaultbrix.schema_definitions;
CREATE POLICY schema_definitions_tenant_isolation ON _vaultbrix.schema_definitions
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

DROP POLICY IF EXISTS schema_diffs_tenant_isolation ON _vaultbrix.schema_diffs;
CREATE POLICY schema_diffs_tenant_isolation ON _vaultbrix.schema_diffs
    FOR SELECT TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()));

-- schema_migrations: admin read-only (system table, no tenant_id)
DROP POLICY IF EXISTS schema_migrations_admin_read ON _vaultbrix.schema_migrations;
CREATE POLICY schema_migrations_admin_read ON _vaultbrix.schema_migrations
    FOR SELECT TO authenticated
    USING (_vaultbrix.is_admin());

-- Storage: tenant isolation via bucket_id
DROP POLICY IF EXISTS storage_bucket_policies_tenant_isolation ON _vaultbrix.storage_bucket_policies;
CREATE POLICY storage_bucket_policies_tenant_isolation ON _vaultbrix.storage_bucket_policies
    FOR ALL TO authenticated
    USING (
        bucket_id IN (
            SELECT id FROM _vaultbrix.storage_buckets
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    )
    WITH CHECK (
        bucket_id IN (
            SELECT id FROM _vaultbrix.storage_buckets
            WHERE tenant_id IN (
                SELECT id FROM _vaultbrix.tenants
                WHERE owner_email = _vaultbrix.current_user_email()
            )
        )
    );

DROP POLICY IF EXISTS storage_objects_tenant_isolation ON _vaultbrix.storage_objects;
CREATE POLICY storage_objects_tenant_isolation ON _vaultbrix.storage_objects
    FOR ALL TO authenticated
    USING (
        bucket_id IN (
            SELECT id FROM _vaultbrix.storage_buckets
            WHERE tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        )
    )
    WITH CHECK (
        bucket_id IN (
            SELECT id FROM _vaultbrix.storage_buckets
            WHERE tenant_id IN (
                SELECT id FROM _vaultbrix.tenants
                WHERE owner_email = _vaultbrix.current_user_email()
            )
        )
    );

-- Tenant user invites: accessible by tenant owner or invitee
DROP POLICY IF EXISTS tenant_user_invites_access ON _vaultbrix.tenant_user_invites;
CREATE POLICY tenant_user_invites_access ON _vaultbrix.tenant_user_invites
    FOR ALL TO authenticated
    USING (
        -- Tenant owner can see all invites for their tenants
        tenant_id IN (
            SELECT id FROM _vaultbrix.tenants
            WHERE owner_email = _vaultbrix.current_user_email()
        )
        OR
        -- Invitee can see their own invite
        email = _vaultbrix.current_user_email()
    )
    WITH CHECK (
        -- Only tenant owner can create/modify invites
        tenant_id IN (
            SELECT id FROM _vaultbrix.tenants
            WHERE owner_email = _vaultbrix.current_user_email()
        )
    );

-- Waitlist: admin only (service role handles writes, no user access needed)
DROP POLICY IF EXISTS waitlist_admin_read ON _vaultbrix.waitlist;
CREATE POLICY waitlist_admin_read ON _vaultbrix.waitlist
    FOR SELECT TO authenticated
    USING (_vaultbrix.is_admin());

-- =============================================================================
-- COMMENTS
-- =============================================================================

COMMENT ON FUNCTION _vaultbrix.current_user_email() IS
    'Returns the email from the current JWT claims';

COMMENT ON FUNCTION _vaultbrix.is_admin() IS
    'Returns true if the current user has admin role';

COMMENT ON FUNCTION _vaultbrix.accessible_tenant_ids() IS
    'Returns all tenant IDs the current user can access (as owner or team member)';

COMMENT ON POLICY custom_domains_tenant_isolation ON _vaultbrix.custom_domains IS
    'SOC 2 CC6.1: Tenant can only access their own custom domains';

COMMENT ON POLICY integrations_tenant_isolation ON _vaultbrix.integrations IS
    'SOC 2 CC6.1: Tenant can only access their own integrations (contains API tokens)';

COMMENT ON POLICY edge_function_env_tenant_isolation ON _vaultbrix.edge_function_env IS
    'SOC 2 CC6.1: Tenant can only access environment variables for their own functions';
