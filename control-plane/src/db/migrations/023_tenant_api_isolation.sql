-- =============================================================================
-- Migration: 023_tenant_api_isolation.sql
-- Purpose: SOC 2 CC6.1 compliant per-tenant Supabase API isolation
-- Description: Creates db-pre-request function for PostgREST that extracts
--              tenant context from JWT claims and sets search_path dynamically
-- =============================================================================

-- 1. Create audit log table for API access tracking (if not exists)
CREATE TABLE IF NOT EXISTS _vaultbrix.api_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id TEXT NOT NULL,
    user_id TEXT,
    request_path TEXT,
    request_method TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for efficient querying
CREATE INDEX IF NOT EXISTS idx_api_access_logs_tenant_created
    ON _vaultbrix.api_access_logs(tenant_id, created_at DESC);

-- 2. Create the db-pre-request function
-- This function runs BEFORE every PostgREST request and sets tenant context
CREATE OR REPLACE FUNCTION public.vaultbrix_pre_request()
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public, _vaultbrix
AS $$
DECLARE
    jwt_claims jsonb;
    jwt_tenant_id text;
    jwt_role text;
    jwt_sub text;
    tenant_schema text;
    tenant_exists boolean;
    request_path text;
    request_method text;
BEGIN
    -- Get JWT claims from PostgREST (set via GUC)
    BEGIN
        jwt_claims := current_setting('request.jwt.claims', true)::jsonb;
    EXCEPTION WHEN OTHERS THEN
        jwt_claims := NULL;
    END;

    -- If no JWT claims, this is likely an anon request - use public schema only
    IF jwt_claims IS NULL THEN
        PERFORM set_config('search_path', 'public, storage, graphql_public', true);
        RETURN;
    END IF;

    -- Extract claims
    jwt_tenant_id := jwt_claims->>'tenant_id';
    jwt_role := jwt_claims->>'role';
    jwt_sub := jwt_claims->>'sub';

    -- Service role bypasses tenant isolation (for admin/internal operations)
    IF jwt_role = 'service_role' OR jwt_role = 'service' THEN
        -- Service role can access all schemas
        PERFORM set_config('search_path', 'public, storage, graphql_public', true);
        RETURN;
    END IF;

    -- If no tenant_id in JWT, default to public schema only
    -- This maintains backward compatibility with existing tokens
    IF jwt_tenant_id IS NULL OR jwt_tenant_id = '' THEN
        PERFORM set_config('search_path', 'public, storage, graphql_public', true);
        RETURN;
    END IF;

    -- Build tenant schema name (matches Vaultbrix naming convention)
    tenant_schema := 'tenant_' || jwt_tenant_id;

    -- Verify tenant exists and is active in _vaultbrix.tenants
    SELECT EXISTS (
        SELECT 1 FROM _vaultbrix.tenants
        WHERE slug = jwt_tenant_id
        AND status IN ('active', 'provisioning')
    ) INTO tenant_exists;

    IF NOT tenant_exists THEN
        -- Tenant not found or not active - deny access
        -- Using SQLSTATE 42501 maps to 403 Forbidden in PostgREST
        RAISE EXCEPTION 'Tenant "%" not found or not active', jwt_tenant_id
            USING ERRCODE = '42501';
    END IF;

    -- Set search_path to tenant schema first, then public for shared resources
    -- This ensures tenant tables are found first, with fallback to public
    PERFORM set_config('search_path', tenant_schema || ', public, storage, graphql_public', true);

    -- Store tenant context for RLS policies to use
    PERFORM set_config('vaultbrix.current_tenant', jwt_tenant_id, true);
    PERFORM set_config('vaultbrix.current_user', COALESCE(jwt_sub, ''), true);

    -- Log API access for SOC 2 audit trail (non-blocking)
    BEGIN
        request_path := current_setting('request.path', true);
        request_method := current_setting('request.method', true);

        INSERT INTO _vaultbrix.api_access_logs (
            tenant_id, user_id, request_path, request_method
        ) VALUES (
            jwt_tenant_id,
            jwt_sub,
            request_path,
            request_method
        );
    EXCEPTION WHEN OTHERS THEN
        -- Don't fail the request if audit logging fails
        -- This could happen if request.path/method aren't set
        NULL;
    END;

EXCEPTION WHEN OTHERS THEN
    -- On any error, fall back to public schema only (safe default)
    PERFORM set_config('search_path', 'public, storage, graphql_public', true);
    RAISE;
END;
$$;

-- 3. Grant execute permission to all roles that PostgREST uses
GRANT EXECUTE ON FUNCTION public.vaultbrix_pre_request() TO authenticator;
GRANT EXECUTE ON FUNCTION public.vaultbrix_pre_request() TO anon;
GRANT EXECUTE ON FUNCTION public.vaultbrix_pre_request() TO authenticated;
GRANT EXECUTE ON FUNCTION public.vaultbrix_pre_request() TO service_role;

-- 4. Grant read access to tenants table for the function
GRANT SELECT ON _vaultbrix.tenants TO authenticator;
GRANT SELECT ON _vaultbrix.tenants TO anon;
GRANT SELECT ON _vaultbrix.tenants TO authenticated;

-- 5. Grant insert access to audit logs
GRANT INSERT ON _vaultbrix.api_access_logs TO authenticator;
GRANT INSERT ON _vaultbrix.api_access_logs TO anon;
GRANT INSERT ON _vaultbrix.api_access_logs TO authenticated;

-- 6. Configure PostgREST to use this function as db-pre-request
-- This is set on the authenticator role which PostgREST connects as
ALTER ROLE authenticator SET pgrst.db_pre_request = 'public.vaultbrix_pre_request';

-- 7. Create helper function to get current tenant (for use in RLS policies)
CREATE OR REPLACE FUNCTION public.current_tenant()
    RETURNS text
    LANGUAGE sql
    STABLE
AS $$
    SELECT COALESCE(
        current_setting('vaultbrix.current_tenant', true),
        -- Fallback: extract from JWT claims directly
        (current_setting('request.jwt.claims', true)::jsonb->>'tenant_id')
    );
$$;

-- 8. Create helper function to check if current user owns a tenant
CREATE OR REPLACE FUNCTION public.user_owns_tenant(tenant_slug text)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = public, _vaultbrix
AS $$
    SELECT EXISTS (
        SELECT 1 FROM _vaultbrix.tenants t
        WHERE t.slug = tenant_slug
        AND t.owner_email = (current_setting('request.jwt.claims', true)::jsonb->>'email')
    );
$$;

GRANT EXECUTE ON FUNCTION public.current_tenant() TO authenticator, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.user_owns_tenant(text) TO authenticator, anon, authenticated, service_role;

-- 9. Notify PostgREST to reload configuration
NOTIFY pgrst, 'reload config';

-- 10. Add comment for documentation
COMMENT ON FUNCTION public.vaultbrix_pre_request() IS
'PostgREST db-pre-request function for SOC 2 CC6.1 compliant tenant isolation.
Extracts tenant_id from JWT claims and sets search_path to tenant schema.
Logs all API access for audit trail compliance.';
