-- ============================================================================
-- Migration 026: Schema Cache for Snipara Integration
-- ============================================================================
-- Purpose: Stores cached schema introspection results for the Snipara context
-- engine. This reduces database introspection overhead by caching results with
-- a configurable TTL (default 5 minutes).
--
-- SOC 2 Compliance: Supports CC6.1 (Data Protection) by caching schema
-- metadata per tenant with proper isolation via tenant_id FK.
-- ============================================================================

-- Create schema_cache table
CREATE TABLE IF NOT EXISTS _vaultbrix.schema_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
    schema_name VARCHAR(100) NOT NULL,
    introspection_data JSONB NOT NULL DEFAULT '{}',
    token_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, schema_name)
);

-- Indexes for efficient lookups
CREATE INDEX IF NOT EXISTS idx_schema_cache_tenant ON _vaultbrix.schema_cache(tenant_id);
CREATE INDEX IF NOT EXISTS idx_schema_cache_updated ON _vaultbrix.schema_cache(updated_at);

-- Enable RLS
ALTER TABLE _vaultbrix.schema_cache ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY schema_cache_service_role_all ON _vaultbrix.schema_cache
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Authenticated users can only see their own tenant's cache
CREATE POLICY schema_cache_tenant_select ON _vaultbrix.schema_cache
    FOR SELECT
    TO authenticated
    USING (
        tenant_id IN (
            SELECT t.id FROM _vaultbrix.tenants t
            WHERE t.owner_email = (current_setting('request.jwt.claims', true)::json->>'email')
        )
    );

-- Comment for documentation
COMMENT ON TABLE _vaultbrix.schema_cache IS 'Caches schema introspection results for Snipara context engine. TTL managed by application logic (default 5 minutes).';
COMMENT ON COLUMN _vaultbrix.schema_cache.introspection_data IS 'JSON containing table, column, FK, and index information from schema introspection.';
COMMENT ON COLUMN _vaultbrix.schema_cache.token_count IS 'Estimated token count for the optimized context string.';
