-- Migration: 005_competitive_features
-- Purpose: Add tables for competitive features (branching, PITR, backups, scale-to-zero, migrations)
-- Date: 2026-02-08

-- =============================================================================
-- Feature 1: Database Branching
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  parent_branch_id UUID REFERENCES _vaultbrix.branches(id) ON DELETE SET NULL,
  source_snapshot_at TIMESTAMPTZ,
  schema_name VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'creating'
    CHECK (status IN ('creating', 'ready', 'merging', 'resetting', 'deleted')),
  -- CI/CD integration
  git_ref VARCHAR(200),
  pr_number INTEGER,
  auto_delete BOOLEAN DEFAULT false,
  ttl_hours INTEGER,
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  -- Unique constraint per tenant
  UNIQUE(tenant_id, name)
);

CREATE INDEX idx_branches_tenant_id ON _vaultbrix.branches(tenant_id);
CREATE INDEX idx_branches_status ON _vaultbrix.branches(status);
CREATE INDEX idx_branches_pr_number ON _vaultbrix.branches(pr_number) WHERE pr_number IS NOT NULL;

-- =============================================================================
-- Feature 3: Scale-to-Zero (Activity Tracking)
-- =============================================================================

-- Add scale-to-zero columns to tenants
ALTER TABLE _vaultbrix.tenants
  ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS auto_pause_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS idle_timeout_minutes INTEGER DEFAULT 5,
  ADD COLUMN IF NOT EXISTS wake_up_count INTEGER DEFAULT 0;

-- Activity log for tracking query activity
CREATE TABLE IF NOT EXISTS _vaultbrix.activity_log (
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  period_start TIMESTAMPTZ NOT NULL,
  query_count INTEGER DEFAULT 0,
  last_query_at TIMESTAMPTZ,
  connection_count INTEGER DEFAULT 0,
  bytes_transferred BIGINT DEFAULT 0,
  PRIMARY KEY (tenant_id, period_start)
);

CREATE INDEX idx_activity_log_tenant_last ON _vaultbrix.activity_log(tenant_id, last_query_at DESC);

-- =============================================================================
-- Feature 5: Point-in-Time Recovery (PITR)
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.recovery_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  name VARCHAR(200),
  description TEXT,
  timestamp TIMESTAMPTZ NOT NULL,
  wal_position pg_lsn,
  type VARCHAR(20) NOT NULL DEFAULT 'auto'
    CHECK (type IN ('auto', 'manual', 'pre_migration', 'pre_merge')),
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_recovery_points_tenant ON _vaultbrix.recovery_points(tenant_id, timestamp DESC);
CREATE INDEX idx_recovery_points_expires ON _vaultbrix.recovery_points(expires_at) WHERE expires_at IS NOT NULL;

-- =============================================================================
-- Feature 7: Backup/Restore with Tiered Retention
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES _vaultbrix.branches(id) ON DELETE SET NULL,
  -- Backup type and storage
  backup_type VARCHAR(20) NOT NULL DEFAULT 'manual'
    CHECK (backup_type IN ('manual', 'scheduled', 'continuous', 'pre_migration')),
  storage_backend VARCHAR(20) NOT NULL DEFAULT 's3'
    CHECK (storage_backend IN ('s3', 'local', 'exoscale_sos')),
  storage_path VARCHAR(500) NOT NULL,
  -- Size and compression
  size_bytes BIGINT,
  compressed_size_bytes BIGINT,
  compression_ratio DECIMAL(5,2),
  -- Status tracking
  status VARCHAR(20) NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed', 'failed', 'expired', 'deleted')),
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  -- WAL info for PITR
  wal_start_position pg_lsn,
  wal_end_position pg_lsn,
  -- Retention
  retention_until TIMESTAMPTZ,
  -- Verification
  checksum VARCHAR(64),
  verified_at TIMESTAMPTZ,
  restore_tested BOOLEAN DEFAULT false,
  -- Encryption
  encrypted BOOLEAN DEFAULT true,
  encryption_key_id VARCHAR(100),
  -- Metadata
  error_message TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_backups_tenant ON _vaultbrix.backups(tenant_id, created_at DESC);
CREATE INDEX idx_backups_status ON _vaultbrix.backups(status);
CREATE INDEX idx_backups_retention ON _vaultbrix.backups(retention_until) WHERE retention_until IS NOT NULL;

-- Backup schedules
CREATE TABLE IF NOT EXISTS _vaultbrix.backup_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  -- Schedule configuration
  schedule_type VARCHAR(20) NOT NULL DEFAULT 'daily'
    CHECK (schedule_type IN ('hourly', 'daily', 'weekly', 'custom')),
  cron_expression VARCHAR(100),
  retention_hours INTEGER NOT NULL DEFAULT 168, -- 7 days default
  -- State
  enabled BOOLEAN DEFAULT true,
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  last_backup_id UUID REFERENCES _vaultbrix.backups(id) ON DELETE SET NULL,
  -- Error tracking
  consecutive_failures INTEGER DEFAULT 0,
  last_error TEXT,
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_backup_schedules_next_run ON _vaultbrix.backup_schedules(next_run_at) WHERE enabled = true;

-- =============================================================================
-- Feature 8: Migration Automation
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.migrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  -- Source info
  source_provider VARCHAR(50) NOT NULL
    CHECK (source_provider IN ('neon', 'supabase', 'planetscale', 'aws_rds', 'railway', 'render', 'heroku', 'generic_postgres', 'generic_mysql')),
  source_connection_encrypted TEXT, -- Encrypted connection string
  source_version VARCHAR(50),
  -- Migration options
  include_schema BOOLEAN DEFAULT true,
  include_data BOOLEAN DEFAULT true,
  include_auth BOOLEAN DEFAULT false,  -- Supabase/Neon auth users
  include_storage BOOLEAN DEFAULT false, -- Supabase storage
  include_rls BOOLEAN DEFAULT true,
  -- Progress
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'analyzing', 'migrating', 'verifying', 'completed', 'failed', 'cancelled')),
  progress_percent INTEGER DEFAULT 0,
  tables_total INTEGER,
  tables_migrated INTEGER DEFAULT 0,
  rows_total BIGINT,
  rows_migrated BIGINT DEFAULT 0,
  -- Timing
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  -- Error info
  errors JSONB DEFAULT '[]'::jsonb,
  warnings JSONB DEFAULT '[]'::jsonb,
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_migrations_tenant ON _vaultbrix.migrations(tenant_id);
CREATE INDEX idx_migrations_status ON _vaultbrix.migrations(status);

-- Migration logs for detailed tracking
CREATE TABLE IF NOT EXISTS _vaultbrix.migration_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  migration_id UUID NOT NULL REFERENCES _vaultbrix.migrations(id) ON DELETE CASCADE,
  level VARCHAR(10) NOT NULL DEFAULT 'info'
    CHECK (level IN ('debug', 'info', 'warn', 'error')),
  message TEXT NOT NULL,
  table_name VARCHAR(200),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_migration_logs_migration ON _vaultbrix.migration_logs(migration_id, created_at);

-- =============================================================================
-- Feature 6: Declarative Schema Management
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.schema_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES _vaultbrix.branches(id) ON DELETE SET NULL,
  -- Schema definition
  version VARCHAR(50) NOT NULL,
  yaml_content TEXT NOT NULL,
  yaml_hash VARCHAR(64) NOT NULL,
  -- Validation
  is_valid BOOLEAN DEFAULT true,
  validation_errors JSONB DEFAULT '[]'::jsonb,
  -- Applied state
  applied_at TIMESTAMPTZ,
  applied_by VARCHAR(100),
  -- History
  previous_version_id UUID REFERENCES _vaultbrix.schema_definitions(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id, branch_id, version)
);

CREATE INDEX idx_schema_definitions_tenant ON _vaultbrix.schema_definitions(tenant_id, created_at DESC);

-- =============================================================================
-- Feature 4: Schema Diff
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.schema_diffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_branch_id UUID REFERENCES _vaultbrix.branches(id) ON DELETE SET NULL,
  target_branch_id UUID REFERENCES _vaultbrix.branches(id) ON DELETE SET NULL,
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  -- Diff content
  diff_json JSONB NOT NULL, -- Structured diff
  diff_markdown TEXT, -- Human-readable markdown
  -- Summary stats
  tables_added INTEGER DEFAULT 0,
  tables_removed INTEGER DEFAULT 0,
  tables_modified INTEGER DEFAULT 0,
  columns_added INTEGER DEFAULT 0,
  columns_removed INTEGER DEFAULT 0,
  columns_modified INTEGER DEFAULT 0,
  indexes_changed INTEGER DEFAULT 0,
  -- Warnings
  breaking_changes JSONB DEFAULT '[]'::jsonb,
  warnings JSONB DEFAULT '[]'::jsonb,
  -- GitHub integration
  pr_number INTEGER,
  pr_comment_id BIGINT,
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_schema_diffs_tenant ON _vaultbrix.schema_diffs(tenant_id);
CREATE INDEX idx_schema_diffs_pr ON _vaultbrix.schema_diffs(pr_number) WHERE pr_number IS NOT NULL;

-- =============================================================================
-- Feature 2: GitHub/Vercel Integrations
-- =============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  -- Integration type
  provider VARCHAR(30) NOT NULL
    CHECK (provider IN ('github', 'vercel', 'cloudflare', 'gitlab', 'fly')),
  -- OAuth tokens (encrypted)
  access_token_encrypted TEXT,
  refresh_token_encrypted TEXT,
  token_expires_at TIMESTAMPTZ,
  -- Provider-specific IDs
  external_id VARCHAR(200), -- e.g., GitHub installation ID
  external_account VARCHAR(200), -- e.g., GitHub org/user
  -- Configuration
  config JSONB DEFAULT '{}'::jsonb,
  -- State
  status VARCHAR(20) DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'error', 'pending')),
  last_sync_at TIMESTAMPTZ,
  error_message TEXT,
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id, provider)
);

CREATE INDEX idx_integrations_tenant ON _vaultbrix.integrations(tenant_id);

-- =============================================================================
-- Helper Functions
-- =============================================================================

-- Function to update tenant last_activity_at
CREATE OR REPLACE FUNCTION _vaultbrix.update_tenant_activity(p_tenant_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE _vaultbrix.tenants
  SET last_activity_at = now()
  WHERE id = p_tenant_id;

  -- Upsert activity log for current hour
  INSERT INTO _vaultbrix.activity_log (tenant_id, period_start, query_count, last_query_at)
  VALUES (p_tenant_id, date_trunc('hour', now()), 1, now())
  ON CONFLICT (tenant_id, period_start)
  DO UPDATE SET
    query_count = _vaultbrix.activity_log.query_count + 1,
    last_query_at = now();
END;
$$ LANGUAGE plpgsql;

-- Function to check if tenant should be paused
CREATE OR REPLACE FUNCTION _vaultbrix.should_pause_tenant(p_tenant_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_tenant RECORD;
BEGIN
  SELECT auto_pause_enabled, idle_timeout_minutes, last_activity_at, status
  INTO v_tenant
  FROM _vaultbrix.tenants
  WHERE id = p_tenant_id;

  IF v_tenant IS NULL OR v_tenant.status != 'active' THEN
    RETURN false;
  END IF;

  IF NOT v_tenant.auto_pause_enabled THEN
    RETURN false;
  END IF;

  RETURN (now() - v_tenant.last_activity_at) > (v_tenant.idle_timeout_minutes || ' minutes')::interval;
END;
$$ LANGUAGE plpgsql;

-- Function to get branch connection info
CREATE OR REPLACE FUNCTION _vaultbrix.get_branch_schema(p_branch_id UUID)
RETURNS VARCHAR AS $$
DECLARE
  v_schema_name VARCHAR;
BEGIN
  SELECT schema_name INTO v_schema_name
  FROM _vaultbrix.branches
  WHERE id = p_branch_id AND status = 'ready';

  RETURN v_schema_name;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Triggers
-- =============================================================================

-- Auto-update updated_at on branches
CREATE OR REPLACE FUNCTION _vaultbrix.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS branches_updated_at ON _vaultbrix.branches;
CREATE TRIGGER branches_updated_at
  BEFORE UPDATE ON _vaultbrix.branches
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.update_updated_at();

DROP TRIGGER IF EXISTS migrations_updated_at ON _vaultbrix.migrations;
CREATE TRIGGER migrations_updated_at
  BEFORE UPDATE ON _vaultbrix.migrations
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.update_updated_at();

DROP TRIGGER IF EXISTS backup_schedules_updated_at ON _vaultbrix.backup_schedules;
CREATE TRIGGER backup_schedules_updated_at
  BEFORE UPDATE ON _vaultbrix.backup_schedules
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.update_updated_at();

DROP TRIGGER IF EXISTS integrations_updated_at ON _vaultbrix.integrations;
CREATE TRIGGER integrations_updated_at
  BEFORE UPDATE ON _vaultbrix.integrations
  FOR EACH ROW EXECUTE FUNCTION _vaultbrix.update_updated_at();

-- =============================================================================
-- Comments for documentation
-- =============================================================================

COMMENT ON TABLE _vaultbrix.branches IS 'Database branches for development/preview environments (Feature 1)';
COMMENT ON TABLE _vaultbrix.activity_log IS 'Query activity tracking for scale-to-zero (Feature 3)';
COMMENT ON TABLE _vaultbrix.recovery_points IS 'Named recovery points for PITR (Feature 5)';
COMMENT ON TABLE _vaultbrix.backups IS 'Backup records with tiered retention (Feature 7)';
COMMENT ON TABLE _vaultbrix.backup_schedules IS 'Automated backup schedules (Feature 7)';
COMMENT ON TABLE _vaultbrix.migrations IS 'Migration jobs from other providers (Feature 8)';
COMMENT ON TABLE _vaultbrix.migration_logs IS 'Detailed migration progress logs (Feature 8)';
COMMENT ON TABLE _vaultbrix.schema_definitions IS 'Declarative schema YAML storage (Feature 6)';
COMMENT ON TABLE _vaultbrix.schema_diffs IS 'Schema comparison results (Feature 4)';
COMMENT ON TABLE _vaultbrix.integrations IS 'GitHub/Vercel/etc integrations (Feature 2)';
