-- Migration: 007_custom_domains
-- Purpose: Add tables for custom domain management
-- Date: 2026-02-08

-- =============================================================================
-- Custom Domains Table
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.custom_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

  -- Domain configuration
  domain VARCHAR(253) NOT NULL,  -- RFC 1035 max domain length
  target_subdomain VARCHAR(100), -- The vaultbrix.io subdomain it replaces

  -- Verification
  verification_token VARCHAR(64) NOT NULL,
  verification_type VARCHAR(20) NOT NULL DEFAULT 'cname'
    CHECK (verification_type IN ('cname', 'txt', 'http')),

  -- Status tracking
  status VARCHAR(30) NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN (
      'pending_verification',
      'verification_in_progress',
      'verification_failed',
      'pending_ssl',
      'ssl_provisioning',
      'ssl_failed',
      'active',
      'suspended',
      'deleted'
    )),

  -- SSL/TLS info
  ssl_status VARCHAR(30) DEFAULT 'pending'
    CHECK (ssl_status IN ('pending', 'provisioning', 'active', 'expired', 'error')),
  ssl_expires_at TIMESTAMPTZ,
  ssl_issuer VARCHAR(100),

  -- Verification attempts
  verification_attempts INTEGER DEFAULT 0,
  last_verification_at TIMESTAMPTZ,
  verification_error TEXT,

  -- Activation
  activated_at TIMESTAMPTZ,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ,

  -- Constraints
  UNIQUE(domain),
  UNIQUE(tenant_id, domain)
);

-- Indexes for common queries
CREATE INDEX idx_custom_domains_tenant ON _vaultbrix.custom_domains(tenant_id);
CREATE INDEX idx_custom_domains_status ON _vaultbrix.custom_domains(status);
CREATE INDEX idx_custom_domains_domain ON _vaultbrix.custom_domains(domain);
CREATE INDEX idx_custom_domains_active ON _vaultbrix.custom_domains(domain)
  WHERE status = 'active';

-- =============================================================================
-- Domain Verification Log
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.domain_verification_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain_id UUID NOT NULL REFERENCES _vaultbrix.custom_domains(id) ON DELETE CASCADE,

  -- Verification details
  verification_type VARCHAR(20) NOT NULL,
  result VARCHAR(20) NOT NULL CHECK (result IN ('success', 'failure', 'pending')),

  -- DNS check results
  dns_records_found JSONB DEFAULT '[]'::jsonb,
  expected_record JSONB,

  -- Error info
  error_code VARCHAR(50),
  error_message TEXT,

  -- Timing
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER
);

CREATE INDEX idx_domain_verification_log_domain ON _vaultbrix.domain_verification_log(domain_id, started_at DESC);

-- =============================================================================
-- Add updated_at trigger
-- =============================================================================

DROP TRIGGER IF EXISTS custom_domains_updated_at ON _vaultbrix.custom_domains;
CREATE TRIGGER custom_domains_updated_at
  BEFORE UPDATE ON _vaultbrix.custom_domains
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.update_updated_at();

-- =============================================================================
-- Helper function to get active domain mapping
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.get_domain_target(p_domain VARCHAR)
RETURNS VARCHAR AS $$
DECLARE
  v_target VARCHAR;
BEGIN
  SELECT target_subdomain INTO v_target
  FROM _vaultbrix.custom_domains
  WHERE domain = p_domain
    AND status = 'active';

  RETURN v_target;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Comments
-- =============================================================================

COMMENT ON TABLE _vaultbrix.custom_domains IS 'Custom domain configurations for tenant projects';
COMMENT ON TABLE _vaultbrix.domain_verification_log IS 'DNS verification attempt history';
COMMENT ON COLUMN _vaultbrix.custom_domains.verification_token IS 'Token for DNS TXT record verification';
COMMENT ON COLUMN _vaultbrix.custom_domains.target_subdomain IS 'The *.vaultbrix.io subdomain being replaced';
COMMENT ON COLUMN _vaultbrix.custom_domains.status IS 'Domain lifecycle status from pending to active';
COMMENT ON COLUMN _vaultbrix.custom_domains.ssl_status IS 'SSL certificate provisioning status';
