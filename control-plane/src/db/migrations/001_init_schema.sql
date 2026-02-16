-- Migration: 001_init_schema
-- Purpose: Create base _vaultbrix schema with tenants table
-- Date: 2026-02-09

-- =============================================================================
-- Create Internal Schema
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS _vaultbrix;

-- Grant usage to service_role
GRANT USAGE ON SCHEMA _vaultbrix TO service_role;
GRANT USAGE ON SCHEMA _vaultbrix TO postgres;

-- =============================================================================
-- Tenants Table (Core Project Registry)
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('provisioning', 'active', 'paused', 'deleted')),
  plan VARCHAR(20) NOT NULL DEFAULT 'free'
    CHECK (plan IN ('free', 'pro', 'enterprise')),
  owner_email VARCHAR(255) NOT NULL,
  schema_name VARCHAR(100),
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  paused_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_tenants_owner_email ON _vaultbrix.tenants(owner_email);
CREATE INDEX idx_tenants_status ON _vaultbrix.tenants(status);
CREATE INDEX idx_tenants_slug ON _vaultbrix.tenants(slug);

-- =============================================================================
-- Usage Logs Table
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  event_type VARCHAR(100) NOT NULL,
  event_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_usage_logs_tenant_id ON _vaultbrix.usage_logs(tenant_id);
CREATE INDEX idx_usage_logs_event_type ON _vaultbrix.usage_logs(event_type);
CREATE INDEX idx_usage_logs_created_at ON _vaultbrix.usage_logs(created_at DESC);

-- =============================================================================
-- Schema Migrations Tracking
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.schema_migrations (
  version VARCHAR(50) PRIMARY KEY,
  applied_at TIMESTAMPTZ DEFAULT now()
);

-- Record this migration
INSERT INTO _vaultbrix.schema_migrations (version) VALUES ('001_init_schema')
ON CONFLICT (version) DO NOTHING;

-- =============================================================================
-- Update Trigger for updated_at
-- =============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_tenants_updated_at
  BEFORE UPDATE ON _vaultbrix.tenants
  FOR EACH ROW
  EXECUTE FUNCTION _vaultbrix.update_updated_at_column();

-- =============================================================================
-- Grant Permissions
-- =============================================================================

GRANT ALL ON ALL TABLES IN SCHEMA _vaultbrix TO postgres;
GRANT ALL ON ALL TABLES IN SCHEMA _vaultbrix TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA _vaultbrix TO postgres;
GRANT ALL ON ALL SEQUENCES IN SCHEMA _vaultbrix TO service_role;

-- Default privileges for future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA _vaultbrix
  GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES IN SCHEMA _vaultbrix
  GRANT ALL ON TABLES TO service_role;
