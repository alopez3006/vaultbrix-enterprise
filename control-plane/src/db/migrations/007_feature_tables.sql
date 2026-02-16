-- Migration: Feature Tables
-- Description: Add tables for edge functions, storage, users, auth settings, and audit logs
-- Created: 2025-02-08

-- ============================================================================
-- EDGE FUNCTIONS TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.edge_functions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(63) NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'deploying', 'active', 'failed', 'disabled')),
  entrypoint VARCHAR(255) NOT NULL DEFAULT 'index.ts',
  import_map_path VARCHAR(255),
  verify_jwt BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deployed_at TIMESTAMPTZ,
  last_invoked_at TIMESTAMPTZ,
  invocation_count BIGINT DEFAULT 0,
  UNIQUE(tenant_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_edge_functions_tenant ON _vaultbrix.edge_functions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_edge_functions_status ON _vaultbrix.edge_functions(status);

CREATE TABLE IF NOT EXISTS _vaultbrix.edge_function_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_id UUID NOT NULL REFERENCES _vaultbrix.edge_functions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  entrypoint VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  deployed_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(function_id, version)
);

CREATE INDEX IF NOT EXISTS idx_edge_function_versions_function ON _vaultbrix.edge_function_versions(function_id);

CREATE TABLE IF NOT EXISTS _vaultbrix.edge_function_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_id UUID NOT NULL REFERENCES _vaultbrix.edge_functions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(function_id, version, file_name)
);

CREATE INDEX IF NOT EXISTS idx_edge_function_files_function ON _vaultbrix.edge_function_files(function_id, version);

CREATE TABLE IF NOT EXISTS _vaultbrix.edge_function_env (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_id UUID NOT NULL REFERENCES _vaultbrix.edge_functions(id) ON DELETE CASCADE,
  key VARCHAR(255) NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(function_id, key)
);

CREATE INDEX IF NOT EXISTS idx_edge_function_env_function ON _vaultbrix.edge_function_env(function_id);

CREATE TABLE IF NOT EXISTS _vaultbrix.edge_function_invocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_id UUID NOT NULL REFERENCES _vaultbrix.edge_functions(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'error', 'timeout')),
  duration_ms INTEGER NOT NULL,
  http_status INTEGER,
  error_message TEXT,
  invoked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_edge_function_invocations_function ON _vaultbrix.edge_function_invocations(function_id);
CREATE INDEX IF NOT EXISTS idx_edge_function_invocations_time ON _vaultbrix.edge_function_invocations(invoked_at DESC);

-- ============================================================================
-- STORAGE TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.storage_buckets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  name VARCHAR(63) NOT NULL,
  public BOOLEAN NOT NULL DEFAULT false,
  file_size_limit BIGINT,
  allowed_mime_types TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, name)
);

CREATE INDEX IF NOT EXISTS idx_storage_buckets_tenant ON _vaultbrix.storage_buckets(tenant_id);

CREATE TABLE IF NOT EXISTS _vaultbrix.storage_bucket_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id UUID NOT NULL REFERENCES _vaultbrix.storage_buckets(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  definition TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(bucket_id, name)
);

CREATE INDEX IF NOT EXISTS idx_storage_bucket_policies_bucket ON _vaultbrix.storage_bucket_policies(bucket_id);

CREATE TABLE IF NOT EXISTS _vaultbrix.storage_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id UUID NOT NULL REFERENCES _vaultbrix.storage_buckets(id) ON DELETE CASCADE,
  name VARCHAR(1024) NOT NULL,
  size BIGINT NOT NULL DEFAULT 0,
  mime_type VARCHAR(255),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(bucket_id, name)
);

CREATE INDEX IF NOT EXISTS idx_storage_objects_bucket ON _vaultbrix.storage_objects(bucket_id);
CREATE INDEX IF NOT EXISTS idx_storage_objects_name ON _vaultbrix.storage_objects(bucket_id, name);

-- ============================================================================
-- TENANT USERS TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.tenant_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'viewer' CHECK (role IN ('owner', 'admin', 'developer', 'viewer')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  invited_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at TIMESTAMPTZ,
  UNIQUE(tenant_id, email)
);

CREATE INDEX IF NOT EXISTS idx_tenant_users_tenant ON _vaultbrix.tenant_users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_users_email ON _vaultbrix.tenant_users(email);

CREATE TABLE IF NOT EXISTS _vaultbrix.tenant_user_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'viewer',
  invited_by UUID NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_user_invites_tenant ON _vaultbrix.tenant_user_invites(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_user_invites_token ON _vaultbrix.tenant_user_invites(token);

-- ============================================================================
-- AUTH SETTINGS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.auth_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE UNIQUE,
  site_url VARCHAR(512) NOT NULL,
  redirect_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  providers JSONB NOT NULL DEFAULT '[]'::jsonb,
  email_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  security_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_settings_tenant ON _vaultbrix.auth_settings(tenant_id);

-- ============================================================================
-- AUDIT LOGS TABLE (Enterprise)
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  user_id VARCHAR(255),
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100),
  resource_id VARCHAR(255),
  ip_address INET,
  user_agent TEXT,
  request_id VARCHAR(255),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant ON _vaultbrix.audit_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON _vaultbrix.audit_logs(tenant_id, user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON _vaultbrix.audit_logs(tenant_id, action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON _vaultbrix.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON _vaultbrix.audit_logs(tenant_id, resource_type, resource_id);

-- Partition audit logs by month for better performance (optional, requires PG 12+)
-- CREATE TABLE _vaultbrix.audit_logs_2025_01 PARTITION OF _vaultbrix.audit_logs
--   FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

-- ============================================================================
-- RLS POLICIES FOR NEW TABLES
-- ============================================================================

-- Edge Functions RLS
ALTER TABLE _vaultbrix.edge_functions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON _vaultbrix.edge_functions
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- Storage Buckets RLS
ALTER TABLE _vaultbrix.storage_buckets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON _vaultbrix.storage_buckets
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- Tenant Users RLS
ALTER TABLE _vaultbrix.tenant_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON _vaultbrix.tenant_users
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- Auth Settings RLS
ALTER TABLE _vaultbrix.auth_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON _vaultbrix.auth_settings
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- Audit Logs RLS
ALTER TABLE _vaultbrix.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON _vaultbrix.audit_logs
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE _vaultbrix.edge_functions IS 'Edge functions deployed by tenants';
COMMENT ON TABLE _vaultbrix.edge_function_versions IS 'Version history for edge functions';
COMMENT ON TABLE _vaultbrix.edge_function_files IS 'Source files for edge function versions';
COMMENT ON TABLE _vaultbrix.edge_function_env IS 'Environment variables for edge functions';
COMMENT ON TABLE _vaultbrix.edge_function_invocations IS 'Invocation logs for edge functions';

COMMENT ON TABLE _vaultbrix.storage_buckets IS 'Storage buckets for tenant file storage';
COMMENT ON TABLE _vaultbrix.storage_bucket_policies IS 'Access policies for storage buckets';
COMMENT ON TABLE _vaultbrix.storage_objects IS 'Objects/files stored in buckets';

COMMENT ON TABLE _vaultbrix.tenant_users IS 'Users with access to a tenant project';
COMMENT ON TABLE _vaultbrix.tenant_user_invites IS 'Pending user invitations';

COMMENT ON TABLE _vaultbrix.auth_settings IS 'Authentication configuration per tenant';
COMMENT ON TABLE _vaultbrix.audit_logs IS 'Enterprise audit trail for compliance';
