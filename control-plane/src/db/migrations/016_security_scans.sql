-- Migration: 016_security_scans.sql
-- Description: Add security scans table for SOC 2 compliance testing
-- SOC 2 Controls: CC6.6, CC6.7, CC7.1, CC7.2

-- =============================================================================
-- SECURITY SCANS TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.security_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_type VARCHAR(20) NOT NULL CHECK (scan_type IN ('quick', 'full', 'scheduled')),
    status VARCHAR(20) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
    environment VARCHAR(20) NOT NULL DEFAULT 'development' CHECK (environment IN ('development', 'staging', 'production')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    total_tests INTEGER DEFAULT 0,
    passed_tests INTEGER DEFAULT 0,
    failed_tests INTEGER DEFAULT 0,
    warnings INTEGER DEFAULT 0,
    skipped INTEGER DEFAULT 0,
    results JSONB DEFAULT '[]'::jsonb,
    soc2_criteria TEXT[] DEFAULT '{}',
    recommendations TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_security_scans_started_at
    ON _vaultbrix.security_scans(started_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_scans_status
    ON _vaultbrix.security_scans(status);

CREATE INDEX IF NOT EXISTS idx_security_scans_environment
    ON _vaultbrix.security_scans(environment);

-- =============================================================================
-- SECURITY SCAN SCHEDULE TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.security_scan_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    scan_type VARCHAR(20) NOT NULL DEFAULT 'full',
    environment VARCHAR(20) NOT NULL DEFAULT 'production',
    cron_expression VARCHAR(100) NOT NULL,
    enabled BOOLEAN DEFAULT true,
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Default SOC 2 schedules
INSERT INTO _vaultbrix.security_scan_schedules (name, scan_type, environment, cron_expression, enabled)
VALUES
    ('Daily Quick Scan', 'quick', 'production', '0 6 * * *', true),
    ('Weekly Full Scan', 'full', 'production', '0 2 * * 0', true),
    ('Monthly Compliance Scan', 'full', 'production', '0 3 1 * *', true)
ON CONFLICT (name) DO UPDATE SET
    scan_type = EXCLUDED.scan_type,
    cron_expression = EXCLUDED.cron_expression;

-- =============================================================================
-- RLS POLICIES
-- =============================================================================

ALTER TABLE _vaultbrix.security_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.security_scans FORCE ROW LEVEL SECURITY;

-- Service role can do everything
CREATE POLICY security_scans_service_all ON _vaultbrix.security_scans
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

-- Authenticated admins can read
CREATE POLICY security_scans_admin_read ON _vaultbrix.security_scans
    FOR SELECT TO authenticated
    USING (
        (current_setting('request.jwt.claims', true)::json->>'role') = 'admin'
    );

-- Same for schedules
ALTER TABLE _vaultbrix.security_scan_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.security_scan_schedules FORCE ROW LEVEL SECURITY;

CREATE POLICY security_scan_schedules_service_all ON _vaultbrix.security_scan_schedules
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY security_scan_schedules_admin_read ON _vaultbrix.security_scan_schedules
    FOR SELECT TO authenticated
    USING (
        (current_setting('request.jwt.claims', true)::json->>'role') = 'admin'
    );

-- =============================================================================
-- UPDATED_AT TRIGGER
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.update_security_scans_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_security_scans_updated_at
    BEFORE UPDATE ON _vaultbrix.security_scans
    FOR EACH ROW
    EXECUTE FUNCTION _vaultbrix.update_security_scans_updated_at();

CREATE TRIGGER trigger_security_scan_schedules_updated_at
    BEFORE UPDATE ON _vaultbrix.security_scan_schedules
    FOR EACH ROW
    EXECUTE FUNCTION _vaultbrix.update_security_scans_updated_at();

-- =============================================================================
-- COMMENTS
-- =============================================================================

COMMENT ON TABLE _vaultbrix.security_scans IS 'Stores security scan results for SOC 2 compliance (CC6.6, CC6.7, CC7.1, CC7.2)';
COMMENT ON TABLE _vaultbrix.security_scan_schedules IS 'Configures automated security scan schedules';

COMMENT ON COLUMN _vaultbrix.security_scans.scan_type IS 'Type of scan: quick (essential), full (comprehensive), scheduled (automated)';
COMMENT ON COLUMN _vaultbrix.security_scans.results IS 'JSON array of individual test results';
COMMENT ON COLUMN _vaultbrix.security_scans.soc2_criteria IS 'SOC 2 Trust Service Criteria covered by this scan';
COMMENT ON COLUMN _vaultbrix.security_scans.recommendations IS 'Generated recommendations based on scan results';
