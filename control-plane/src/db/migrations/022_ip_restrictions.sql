-- Migration: 022_ip_restrictions.sql
-- Description: IP whitelist/blacklist system for platform and per-tenant restrictions
-- Date: 2026-02-15
-- SOC 2 Controls: CC6.1 (Logical Access), CC7.2 (Security Monitoring)

-- ============================================================================
-- PLATFORM-WIDE BLACKLIST (Super Admin Managed)
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.ip_blacklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- IP/CIDR specification
  cidr CIDR NOT NULL,

  -- Metadata
  reason VARCHAR(500) NOT NULL,
  source VARCHAR(50) DEFAULT 'manual' CHECK (source IN ('manual', 'automated', 'threat_intel', 'abuse_report')),
  threat_type VARCHAR(50), -- 'brute_force', 'scraping', 'ddos', 'spam', etc.

  -- Status
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'expired')),
  expires_at TIMESTAMPTZ, -- NULL = permanent

  -- Audit
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  disabled_by UUID,
  disabled_at TIMESTAMPTZ,
  disabled_reason VARCHAR(500),

  -- Prevent duplicate entries
  UNIQUE(cidr)
);

-- Indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_ip_blacklist_cidr ON _vaultbrix.ip_blacklist USING GIST (cidr inet_ops);
CREATE INDEX IF NOT EXISTS idx_ip_blacklist_active ON _vaultbrix.ip_blacklist(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_ip_blacklist_expires ON _vaultbrix.ip_blacklist(expires_at) WHERE expires_at IS NOT NULL;

COMMENT ON TABLE _vaultbrix.ip_blacklist IS 'Platform-wide IP blacklist (SOC 2 CC6.1) - blocks IPs from all services';

-- ============================================================================
-- PER-TENANT IP WHITELIST (Business+ Feature)
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.ip_whitelist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

  -- IP/CIDR specification
  cidr CIDR NOT NULL,

  -- Metadata
  label VARCHAR(255), -- e.g., "Office Network", "CI/CD Pipeline", "Home IP"
  description TEXT,

  -- Status
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'disabled')),

  -- Audit
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(255),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  disabled_by VARCHAR(255),
  disabled_at TIMESTAMPTZ,

  -- Constraints
  UNIQUE(tenant_id, cidr)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ip_whitelist_tenant ON _vaultbrix.ip_whitelist(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ip_whitelist_cidr ON _vaultbrix.ip_whitelist USING GIST (cidr inet_ops);
CREATE INDEX IF NOT EXISTS idx_ip_whitelist_active ON _vaultbrix.ip_whitelist(tenant_id, status) WHERE status = 'active';

COMMENT ON TABLE _vaultbrix.ip_whitelist IS 'Per-tenant IP whitelist (SOC 2 CC6.1) - restricts database access to approved IPs';

-- ============================================================================
-- IP ACCESS LOG (Audit Trail for Blocked Attempts)
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.ip_access_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Context
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE SET NULL,
  ip_address INET NOT NULL,

  -- Action
  action VARCHAR(30) NOT NULL CHECK (action IN ('allowed', 'blocked_blacklist', 'blocked_whitelist', 'blocked_no_whitelist')),
  rule_id UUID, -- Reference to the rule that matched (blacklist or whitelist)

  -- Request details
  request_path VARCHAR(500),
  request_method VARCHAR(10),
  user_agent TEXT,

  -- Connection details
  connection_type VARCHAR(20) DEFAULT 'api' CHECK (connection_type IN ('api', 'database', 'realtime', 'storage')),

  -- Timestamp
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for analysis
CREATE INDEX IF NOT EXISTS idx_ip_access_log_ip ON _vaultbrix.ip_access_log(ip_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ip_access_log_tenant ON _vaultbrix.ip_access_log(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ip_access_log_blocked ON _vaultbrix.ip_access_log(action, created_at DESC)
  WHERE action LIKE 'blocked%';
CREATE INDEX IF NOT EXISTS idx_ip_access_log_cleanup ON _vaultbrix.ip_access_log(created_at);

COMMENT ON TABLE _vaultbrix.ip_access_log IS 'Audit log for IP-based access control (SOC 2 CC7.2)';

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Check if an IP is blacklisted
CREATE OR REPLACE FUNCTION _vaultbrix.is_ip_blacklisted(p_ip INET)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM _vaultbrix.ip_blacklist
    WHERE status = 'active'
      AND (expires_at IS NULL OR expires_at > NOW())
      AND p_ip <<= cidr
  );
$$ LANGUAGE SQL STABLE;

-- Check if an IP is whitelisted for a tenant
CREATE OR REPLACE FUNCTION _vaultbrix.is_ip_whitelisted(p_tenant_id UUID, p_ip INET)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM _vaultbrix.ip_whitelist
    WHERE tenant_id = p_tenant_id
      AND status = 'active'
      AND p_ip <<= cidr
  );
$$ LANGUAGE SQL STABLE;

-- Get all active whitelist rules for a tenant (for sync)
CREATE OR REPLACE FUNCTION _vaultbrix.get_tenant_whitelist(p_tenant_id UUID)
RETURNS TABLE (cidr CIDR, label VARCHAR) AS $$
  SELECT cidr, label
  FROM _vaultbrix.ip_whitelist
  WHERE tenant_id = p_tenant_id
    AND status = 'active'
  ORDER BY created_at;
$$ LANGUAGE SQL STABLE;

-- Get platform blacklist (for sync)
CREATE OR REPLACE FUNCTION _vaultbrix.get_active_blacklist()
RETURNS TABLE (cidr CIDR, reason VARCHAR, threat_type VARCHAR) AS $$
  SELECT cidr, reason, threat_type
  FROM _vaultbrix.ip_blacklist
  WHERE status = 'active'
    AND (expires_at IS NULL OR expires_at > NOW())
  ORDER BY created_at;
$$ LANGUAGE SQL STABLE;

-- Cleanup expired blacklist entries
CREATE OR REPLACE FUNCTION _vaultbrix.cleanup_expired_blacklist()
RETURNS INT AS $$
DECLARE
  updated_count INT;
BEGIN
  UPDATE _vaultbrix.ip_blacklist
  SET status = 'expired',
      updated_at = NOW()
  WHERE status = 'active'
    AND expires_at IS NOT NULL
    AND expires_at <= NOW();

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

-- Cleanup old access logs (retention: 30 days by default)
CREATE OR REPLACE FUNCTION _vaultbrix.cleanup_old_ip_access_logs(p_retention_days INT DEFAULT 30)
RETURNS INT AS $$
DECLARE
  deleted_count INT;
BEGIN
  DELETE FROM _vaultbrix.ip_access_log
  WHERE created_at < NOW() - (p_retention_days || ' days')::INTERVAL;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Enable RLS
ALTER TABLE _vaultbrix.ip_blacklist ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.ip_whitelist ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.ip_access_log ENABLE ROW LEVEL SECURITY;

-- Blacklist: Service role only (super admin managed)
DROP POLICY IF EXISTS service_role_blacklist ON _vaultbrix.ip_blacklist;
CREATE POLICY service_role_blacklist ON _vaultbrix.ip_blacklist
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Whitelist: Tenant isolation via app.current_tenant_id setting
DROP POLICY IF EXISTS tenant_isolation_whitelist ON _vaultbrix.ip_whitelist;
CREATE POLICY tenant_isolation_whitelist ON _vaultbrix.ip_whitelist
  FOR ALL USING (
    tenant_id::text = current_setting('app.current_tenant_id', true)
    OR current_setting('app.is_service_role', true) = 'true'
  );

-- Access logs: Tenant isolation + service role
DROP POLICY IF EXISTS tenant_isolation_access_log ON _vaultbrix.ip_access_log;
CREATE POLICY tenant_isolation_access_log ON _vaultbrix.ip_access_log
  FOR SELECT USING (
    tenant_id::text = current_setting('app.current_tenant_id', true)
    OR current_setting('app.is_service_role', true) = 'true'
  );

DROP POLICY IF EXISTS service_insert_access_log ON _vaultbrix.ip_access_log;
CREATE POLICY service_insert_access_log ON _vaultbrix.ip_access_log
  FOR INSERT WITH CHECK (true); -- Allow inserts from control plane

-- ============================================================================
-- RECORD MIGRATION
-- ============================================================================

INSERT INTO _vaultbrix.usage_logs (tenant_id, event_type, event_data)
VALUES (
  NULL,
  'migration_applied',
  jsonb_build_object(
    'migration', '022_ip_restrictions',
    'tables_created', ARRAY['ip_blacklist', 'ip_whitelist', 'ip_access_log'],
    'functions_created', ARRAY['is_ip_blacklisted', 'is_ip_whitelisted', 'get_tenant_whitelist', 'get_active_blacklist', 'cleanup_expired_blacklist', 'cleanup_old_ip_access_logs'],
    'applied_at', NOW()
  )
);
