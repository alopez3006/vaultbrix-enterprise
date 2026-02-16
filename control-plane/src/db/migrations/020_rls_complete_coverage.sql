-- Migration: 020_rls_complete_coverage.sql
-- Description: Complete RLS coverage for remaining 7 tables
-- SOC 2 Controls: CC6.1 (Access Control), CC6.3 (Role-Based Access)
--
-- RISK ASSESSMENT:
-- - auth_settings: CRITICAL - OAuth config, redirect URLs
-- - edge_functions: HIGH - Function code and configuration
-- - storage_buckets: HIGH - Storage access policies
-- - tenant_users: HIGH - Team membership
-- - agent_memory: MEDIUM - AI conversation context
-- - known_devices: MEDIUM - User device fingerprints
-- - suspicious_activity_patterns: LOW - Global security patterns

-- =============================================================================
-- ENABLE RLS ON ALL TABLES
-- =============================================================================

-- Critical: Auth settings (OAuth, security config)
ALTER TABLE _vaultbrix.auth_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.auth_settings FORCE ROW LEVEL SECURITY;

-- High: Edge functions (code, config)
ALTER TABLE _vaultbrix.edge_functions ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.edge_functions FORCE ROW LEVEL SECURITY;

-- High: Storage buckets (file access)
ALTER TABLE _vaultbrix.storage_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.storage_buckets FORCE ROW LEVEL SECURITY;

-- High: Tenant users (team membership)
ALTER TABLE _vaultbrix.tenant_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.tenant_users FORCE ROW LEVEL SECURITY;

-- Medium: Agent memory (AI context)
ALTER TABLE _vaultbrix.agent_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.agent_memory FORCE ROW LEVEL SECURITY;

-- Medium: Known devices (user devices)
ALTER TABLE _vaultbrix.known_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.known_devices FORCE ROW LEVEL SECURITY;

-- Low: Suspicious activity patterns (global security)
ALTER TABLE _vaultbrix.suspicious_activity_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.suspicious_activity_patterns FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- SERVICE ROLE POLICIES (Full Access for system operations)
-- =============================================================================

DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'auth_settings',
        'edge_functions',
        'storage_buckets',
        'tenant_users',
        'agent_memory',
        'known_devices',
        'suspicious_activity_patterns'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I_service_all ON _vaultbrix.%I', tbl, tbl);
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
-- AUTH_SETTINGS: Tenant isolation (CRITICAL)
-- Only tenant owner can manage auth settings
-- =============================================================================

DROP POLICY IF EXISTS auth_settings_tenant_isolation ON _vaultbrix.auth_settings;
CREATE POLICY auth_settings_tenant_isolation ON _vaultbrix.auth_settings
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

-- =============================================================================
-- EDGE_FUNCTIONS: Tenant isolation (HIGH)
-- Tenant members can read, only owner can modify
-- =============================================================================

DROP POLICY IF EXISTS edge_functions_tenant_isolation ON _vaultbrix.edge_functions;
CREATE POLICY edge_functions_tenant_isolation ON _vaultbrix.edge_functions
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

-- =============================================================================
-- STORAGE_BUCKETS: Tenant isolation (HIGH)
-- Tenant members can read, only owner can modify
-- =============================================================================

DROP POLICY IF EXISTS storage_buckets_tenant_isolation ON _vaultbrix.storage_buckets;
CREATE POLICY storage_buckets_tenant_isolation ON _vaultbrix.storage_buckets
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

-- =============================================================================
-- TENANT_USERS: Tenant isolation (HIGH)
-- Members can see other members, only owner can add/remove
-- =============================================================================

DROP POLICY IF EXISTS tenant_users_tenant_isolation ON _vaultbrix.tenant_users;
CREATE POLICY tenant_users_tenant_isolation ON _vaultbrix.tenant_users
    FOR ALL TO authenticated
    USING (
        -- Can see members of tenants you belong to
        tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids())
        OR
        -- Can see your own membership records
        email = _vaultbrix.current_user_email()
    )
    WITH CHECK (
        -- Only tenant owner can add/modify members
        tenant_id IN (
            SELECT id FROM _vaultbrix.tenants
            WHERE owner_email = _vaultbrix.current_user_email()
        )
    );

-- =============================================================================
-- AGENT_MEMORY: Tenant isolation (MEDIUM)
-- AI memory is strictly tenant-scoped
-- =============================================================================

DROP POLICY IF EXISTS agent_memory_tenant_isolation ON _vaultbrix.agent_memory;
CREATE POLICY agent_memory_tenant_isolation ON _vaultbrix.agent_memory
    FOR ALL TO authenticated
    USING (tenant_id IN (SELECT _vaultbrix.accessible_tenant_ids()))
    WITH CHECK (tenant_id IN (
        SELECT id FROM _vaultbrix.tenants
        WHERE owner_email = _vaultbrix.current_user_email()
    ));

-- =============================================================================
-- KNOWN_DEVICES: User isolation (MEDIUM)
-- Users can only see their own devices
-- =============================================================================

-- First, we need a helper to get user ID from JWT
CREATE OR REPLACE FUNCTION _vaultbrix.current_user_id()
RETURNS UUID AS $$
BEGIN
    RETURN COALESCE(
        (current_setting('request.jwt.claims', true)::json->>'sub')::uuid,
        '00000000-0000-0000-0000-000000000000'::uuid
    );
EXCEPTION WHEN OTHERS THEN
    RETURN '00000000-0000-0000-0000-000000000000'::uuid;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

DROP POLICY IF EXISTS known_devices_user_isolation ON _vaultbrix.known_devices;
CREATE POLICY known_devices_user_isolation ON _vaultbrix.known_devices
    FOR ALL TO authenticated
    USING (user_id = _vaultbrix.current_user_id())
    WITH CHECK (user_id = _vaultbrix.current_user_id());

-- Admins can view all devices for security monitoring
DROP POLICY IF EXISTS known_devices_admin_read ON _vaultbrix.known_devices;
CREATE POLICY known_devices_admin_read ON _vaultbrix.known_devices
    FOR SELECT TO authenticated
    USING (_vaultbrix.is_admin());

-- =============================================================================
-- SUSPICIOUS_ACTIVITY_PATTERNS: Admin only (LOW)
-- Global security patterns, admin-only access
-- =============================================================================

DROP POLICY IF EXISTS suspicious_activity_patterns_admin ON _vaultbrix.suspicious_activity_patterns;
CREATE POLICY suspicious_activity_patterns_admin ON _vaultbrix.suspicious_activity_patterns
    FOR ALL TO authenticated
    USING (_vaultbrix.is_admin())
    WITH CHECK (_vaultbrix.is_admin());

-- =============================================================================
-- COMMENTS
-- =============================================================================

COMMENT ON POLICY auth_settings_tenant_isolation ON _vaultbrix.auth_settings IS
    'SOC 2 CC6.1: CRITICAL - OAuth config strictly tenant-scoped';

COMMENT ON POLICY edge_functions_tenant_isolation ON _vaultbrix.edge_functions IS
    'SOC 2 CC6.1: HIGH - Function code protected by tenant isolation';

COMMENT ON POLICY storage_buckets_tenant_isolation ON _vaultbrix.storage_buckets IS
    'SOC 2 CC6.1: HIGH - Storage config protected by tenant isolation';

COMMENT ON POLICY tenant_users_tenant_isolation ON _vaultbrix.tenant_users IS
    'SOC 2 CC6.1: HIGH - Team membership protected, owner-only modifications';

COMMENT ON POLICY agent_memory_tenant_isolation ON _vaultbrix.agent_memory IS
    'SOC 2 CC6.1: MEDIUM - AI context strictly tenant-scoped';

COMMENT ON POLICY known_devices_user_isolation ON _vaultbrix.known_devices IS
    'SOC 2 CC6.1: MEDIUM - Device info user-scoped, admin readable';

COMMENT ON POLICY suspicious_activity_patterns_admin ON _vaultbrix.suspicious_activity_patterns IS
    'SOC 2 CC6.1: LOW - Global patterns admin-only to prevent detection bypass';

COMMENT ON FUNCTION _vaultbrix.current_user_id() IS
    'Returns the user UUID from JWT sub claim';
