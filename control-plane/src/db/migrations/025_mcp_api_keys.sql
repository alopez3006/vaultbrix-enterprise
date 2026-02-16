-- Migration: 025_mcp_api_keys.sql
-- Purpose: MCP API Key Management System
-- Date: 2026-02-16
-- SOC 2 Controls: CC6.1 (Access Control), CC7.2 (Security Monitoring)
--
-- This migration creates:
-- 1. api_keys table - stores hashed API keys for MCP authentication
-- 2. api_key_audit table - audit trail for key usage (SOC 2 compliance)
-- 3. Helper functions for key generation and hashing
-- 4. RLS policies for tenant isolation

-- Ensure pgcrypto is available for hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =============================================================================
-- API KEYS TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.api_keys (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Tenant association
    tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

    -- Key identification
    name VARCHAR(255) NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,  -- 'vbx_live_' or 'vbx_test_'
    key_hash TEXT NOT NULL,           -- SHA-256 hash (NEVER store plaintext)
    key_hint VARCHAR(12),             -- Last 4 chars for identification: '...3a7c'

    -- Permissions and scope
    scopes TEXT[] NOT NULL DEFAULT ARRAY['read'],  -- ['read', 'write', 'admin']
    role VARCHAR(20) NOT NULL DEFAULT 'viewer'
        CHECK (role IN ('viewer', 'developer', 'admin', 'service')),

    -- Project access control (empty = all tenant projects)
    project_access UUID[] DEFAULT '{}',

    -- Environment
    environment VARCHAR(10) NOT NULL DEFAULT 'live'
        CHECK (environment IN ('live', 'test')),

    -- Expiration
    expires_at TIMESTAMPTZ,  -- NULL = never expires

    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'revoked', 'expired')),
    revoked_at TIMESTAMPTZ,
    revoked_by TEXT,
    revoked_reason TEXT,

    -- Usage tracking
    last_used_at TIMESTAMPTZ,
    last_used_ip INET,
    last_used_tool VARCHAR(100),
    usage_count BIGINT DEFAULT 0,

    -- Metadata
    description TEXT,
    created_by TEXT NOT NULL,  -- User email who created key
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Comments for documentation
COMMENT ON TABLE _vaultbrix.api_keys IS 'MCP API keys for programmatic access. Keys are hashed, never stored in plaintext. SOC 2 CC6.1 compliant.';
COMMENT ON COLUMN _vaultbrix.api_keys.key_hash IS 'SHA-256 hash of the full API key. Use constant-time comparison for verification.';
COMMENT ON COLUMN _vaultbrix.api_keys.key_hint IS 'Last 4 characters of the key for user identification (e.g., "...3a7c")';
COMMENT ON COLUMN _vaultbrix.api_keys.scopes IS 'Permission scopes: read (query), write (modify), admin (full access)';
COMMENT ON COLUMN _vaultbrix.api_keys.environment IS 'live = production access, test = sandbox only';

-- =============================================================================
-- INDEXES
-- =============================================================================

-- Primary lookup by hash (for authentication)
CREATE INDEX IF NOT EXISTS idx_api_keys_key_hash ON _vaultbrix.api_keys(key_hash);

-- Tenant-scoped queries
CREATE INDEX IF NOT EXISTS idx_api_keys_tenant_id ON _vaultbrix.api_keys(tenant_id);

-- Active keys lookup
CREATE INDEX IF NOT EXISTS idx_api_keys_status ON _vaultbrix.api_keys(status) WHERE status = 'active';

-- Expiration checks
CREATE INDEX IF NOT EXISTS idx_api_keys_expires_at ON _vaultbrix.api_keys(expires_at)
    WHERE expires_at IS NOT NULL AND status = 'active';

-- Unique name per tenant
CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_tenant_name ON _vaultbrix.api_keys(tenant_id, name);

-- Prefix-based queries (for key type filtering)
CREATE INDEX IF NOT EXISTS idx_api_keys_key_prefix ON _vaultbrix.api_keys(key_prefix);

-- =============================================================================
-- API KEY AUDIT TABLE (SOC 2 CC7.2)
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.api_key_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Key and tenant reference
    api_key_id UUID REFERENCES _vaultbrix.api_keys(id) ON DELETE SET NULL,
    tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

    -- Event details
    event_type VARCHAR(50) NOT NULL
        CHECK (event_type IN ('created', 'used', 'revoked', 'rotated', 'expired', 'failed_auth', 'updated')),
    tool_name VARCHAR(100),  -- MCP tool called (if event_type = 'used')
    success BOOLEAN DEFAULT true,
    error_message TEXT,

    -- Request context
    ip_address INET,
    user_agent TEXT,
    request_path TEXT,

    -- Rate limit tracking
    usage_count_at_event BIGINT,

    -- Metadata
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE _vaultbrix.api_key_audit IS 'Audit trail for API key operations. Retained for 90 days per SOC 2 CC7.2.';

-- =============================================================================
-- AUDIT INDEXES
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_api_key_audit_key_id ON _vaultbrix.api_key_audit(api_key_id);
CREATE INDEX IF NOT EXISTS idx_api_key_audit_tenant_id ON _vaultbrix.api_key_audit(tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_key_audit_created_at ON _vaultbrix.api_key_audit(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_key_audit_event_type ON _vaultbrix.api_key_audit(event_type);

-- Composite index for tenant + time queries
CREATE INDEX IF NOT EXISTS idx_api_key_audit_tenant_time
    ON _vaultbrix.api_key_audit(tenant_id, created_at DESC);

-- Failed auth attempts monitoring
CREATE INDEX IF NOT EXISTS idx_api_key_audit_failed_auth
    ON _vaultbrix.api_key_audit(ip_address, created_at DESC)
    WHERE event_type = 'failed_auth';

-- =============================================================================
-- HELPER FUNCTIONS
-- =============================================================================

-- Generate API key with cryptographically secure random part
-- Format: vbx_{env}_{32_random_chars}_{4_checksum}
CREATE OR REPLACE FUNCTION _vaultbrix.generate_api_key(
    key_environment TEXT DEFAULT 'live'  -- 'live' or 'test'
) RETURNS TEXT AS $$
DECLARE
    prefix TEXT;
    random_part TEXT;
    checksum TEXT;
    full_key TEXT;
BEGIN
    -- Validate environment
    IF key_environment NOT IN ('live', 'test') THEN
        RAISE EXCEPTION 'Invalid environment: %. Must be "live" or "test".', key_environment;
    END IF;

    -- Key format: vbx_{env}_{32_random_chars}_{4_checksum}
    prefix := 'vbx_' || key_environment || '_';

    -- Generate 32 character random part using base64, then clean up
    -- Use gen_random_bytes for cryptographic randomness
    random_part := encode(gen_random_bytes(24), 'base64');
    -- Remove non-alphanumeric characters and take first 32
    random_part := regexp_replace(random_part, '[^a-zA-Z0-9]', '', 'g');
    random_part := substring(random_part, 1, 32);

    -- Generate 4 char checksum for quick validation
    checksum := substring(md5(random_part), 1, 4);

    full_key := prefix || random_part || '_' || checksum;

    RETURN full_key;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION _vaultbrix.generate_api_key IS 'Generates a cryptographically secure API key. Format: vbx_{live|test}_{32chars}_{checksum}';

-- Hash API key for secure storage (SHA-256)
CREATE OR REPLACE FUNCTION _vaultbrix.hash_api_key(api_key TEXT)
RETURNS TEXT AS $$
BEGIN
    IF api_key IS NULL OR api_key = '' THEN
        RAISE EXCEPTION 'API key cannot be null or empty';
    END IF;

    RETURN encode(digest(api_key, 'sha256'), 'hex');
END;
$$ LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER;

COMMENT ON FUNCTION _vaultbrix.hash_api_key IS 'Hashes an API key using SHA-256 for secure storage.';

-- Extract key prefix (vbx_live_ or vbx_test_)
CREATE OR REPLACE FUNCTION _vaultbrix.extract_key_prefix(api_key TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN substring(api_key from '^(vbx_[a-z]+_)');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Extract key hint (last 4 characters)
CREATE OR REPLACE FUNCTION _vaultbrix.extract_key_hint(api_key TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN '...' || substring(api_key from '.{4}$');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Validate API key format
CREATE OR REPLACE FUNCTION _vaultbrix.validate_api_key_format(api_key TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    -- Format: vbx_{live|test}_{32chars}_{4checksum}
    -- Total length: 4 (vbx_) + 5 (live_/test_) + 32 (random) + 1 (_) + 4 (checksum) = 46 chars
    RETURN api_key ~ '^vbx_(live|test)_[a-zA-Z0-9]{32}_[a-f0-9]{4}$';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- =============================================================================
-- TRIGGERS
-- =============================================================================

-- Auto-update updated_at timestamp
CREATE TRIGGER api_keys_updated_at
    BEFORE UPDATE ON _vaultbrix.api_keys
    FOR EACH ROW
    EXECUTE FUNCTION _vaultbrix.update_updated_at_column();

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

-- Enable RLS
ALTER TABLE _vaultbrix.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.api_key_audit ENABLE ROW LEVEL SECURITY;

-- API Keys policies

-- Service role has full access (for backend operations)
DROP POLICY IF EXISTS api_keys_service_full_access ON _vaultbrix.api_keys;
CREATE POLICY api_keys_service_full_access ON _vaultbrix.api_keys
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Postgres superuser bypass (for migrations)
DROP POLICY IF EXISTS api_keys_postgres_bypass ON _vaultbrix.api_keys;
CREATE POLICY api_keys_postgres_bypass ON _vaultbrix.api_keys
    FOR ALL
    TO postgres
    USING (true)
    WITH CHECK (true);

-- Authenticated users can manage their tenant's keys
DROP POLICY IF EXISTS api_keys_tenant_access ON _vaultbrix.api_keys;
CREATE POLICY api_keys_tenant_access ON _vaultbrix.api_keys
    FOR ALL
    TO authenticated
    USING (
        tenant_id IN (
            SELECT id FROM _vaultbrix.tenants
            WHERE owner_email = COALESCE(
                current_setting('request.jwt.claims', true)::json->>'email',
                current_setting('vaultbrix.current_user_email', true)
            )
        )
    )
    WITH CHECK (
        tenant_id IN (
            SELECT id FROM _vaultbrix.tenants
            WHERE owner_email = COALESCE(
                current_setting('request.jwt.claims', true)::json->>'email',
                current_setting('vaultbrix.current_user_email', true)
            )
        )
    );

-- Audit log policies

-- Service role can read/write audit logs
DROP POLICY IF EXISTS api_key_audit_service_access ON _vaultbrix.api_key_audit;
CREATE POLICY api_key_audit_service_access ON _vaultbrix.api_key_audit
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Postgres bypass for migrations
DROP POLICY IF EXISTS api_key_audit_postgres_bypass ON _vaultbrix.api_key_audit;
CREATE POLICY api_key_audit_postgres_bypass ON _vaultbrix.api_key_audit
    FOR ALL
    TO postgres
    USING (true)
    WITH CHECK (true);

-- Authenticated users can read their tenant's audit logs
DROP POLICY IF EXISTS api_key_audit_tenant_read ON _vaultbrix.api_key_audit;
CREATE POLICY api_key_audit_tenant_read ON _vaultbrix.api_key_audit
    FOR SELECT
    TO authenticated
    USING (
        tenant_id IN (
            SELECT id FROM _vaultbrix.tenants
            WHERE owner_email = COALESCE(
                current_setting('request.jwt.claims', true)::json->>'email',
                current_setting('vaultbrix.current_user_email', true)
            )
        )
    );

-- =============================================================================
-- USAGE TRACKING FUNCTION
-- =============================================================================

-- Function to record API key usage (called on every MCP request)
CREATE OR REPLACE FUNCTION _vaultbrix.record_api_key_usage(
    p_api_key_id UUID,
    p_tool_name TEXT DEFAULT NULL,
    p_ip_address INET DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_request_path TEXT DEFAULT NULL,
    p_success BOOLEAN DEFAULT true,
    p_error_message TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
    v_tenant_id UUID;
    v_usage_count BIGINT;
BEGIN
    -- Get tenant_id and current usage count
    SELECT tenant_id, usage_count INTO v_tenant_id, v_usage_count
    FROM _vaultbrix.api_keys
    WHERE id = p_api_key_id;

    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'API key not found: %', p_api_key_id;
    END IF;

    -- Update key usage stats
    UPDATE _vaultbrix.api_keys
    SET
        last_used_at = now(),
        last_used_ip = p_ip_address,
        last_used_tool = p_tool_name,
        usage_count = usage_count + 1
    WHERE id = p_api_key_id;

    -- Insert audit log
    INSERT INTO _vaultbrix.api_key_audit (
        api_key_id,
        tenant_id,
        event_type,
        tool_name,
        success,
        error_message,
        ip_address,
        user_agent,
        request_path,
        usage_count_at_event
    ) VALUES (
        p_api_key_id,
        v_tenant_id,
        'used',
        p_tool_name,
        p_success,
        p_error_message,
        p_ip_address,
        p_user_agent,
        p_request_path,
        v_usage_count + 1
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- EXPIRATION CHECK FUNCTION
-- =============================================================================

-- Function to mark expired keys (run periodically or on-demand)
CREATE OR REPLACE FUNCTION _vaultbrix.expire_api_keys()
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER;
BEGIN
    WITH expired AS (
        UPDATE _vaultbrix.api_keys
        SET status = 'expired'
        WHERE status = 'active'
          AND expires_at IS NOT NULL
          AND expires_at < now()
        RETURNING id, tenant_id
    )
    INSERT INTO _vaultbrix.api_key_audit (api_key_id, tenant_id, event_type)
    SELECT id, tenant_id, 'expired' FROM expired;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION _vaultbrix.expire_api_keys IS 'Marks expired API keys and logs the event. Should be called periodically.';

-- =============================================================================
-- CLEANUP FUNCTION (SOC 2 DATA RETENTION)
-- =============================================================================

-- Delete audit logs older than 90 days (SOC 2 retention policy)
CREATE OR REPLACE FUNCTION _vaultbrix.cleanup_api_key_audit(
    retention_days INTEGER DEFAULT 90
) RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER;
BEGIN
    DELETE FROM _vaultbrix.api_key_audit
    WHERE created_at < now() - (retention_days || ' days')::interval;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION _vaultbrix.cleanup_api_key_audit IS 'Removes audit logs older than retention period. Default 90 days per SOC 2.';

-- =============================================================================
-- GRANTS
-- =============================================================================

-- Grant execute on functions to service_role
GRANT EXECUTE ON FUNCTION _vaultbrix.generate_api_key(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.hash_api_key(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.extract_key_prefix(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.extract_key_hint(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.validate_api_key_format(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.record_api_key_usage(UUID, TEXT, INET, TEXT, TEXT, BOOLEAN, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.expire_api_keys() TO service_role;
GRANT EXECUTE ON FUNCTION _vaultbrix.cleanup_api_key_audit(INTEGER) TO service_role;

-- Grant table access to service_role
GRANT ALL ON _vaultbrix.api_keys TO service_role;
GRANT ALL ON _vaultbrix.api_key_audit TO service_role;
