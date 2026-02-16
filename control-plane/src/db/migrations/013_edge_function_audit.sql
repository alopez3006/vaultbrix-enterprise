-- Migration: Add audit logging for Edge Functions (SOC 2 CC7.2)
-- Description: Comprehensive audit trail for function deployments and invocations

-- Create audit log table
CREATE TABLE IF NOT EXISTS _vaultbrix.edge_function_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_id UUID REFERENCES _vaultbrix.edge_functions(id) ON DELETE SET NULL,
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL CHECK (action IN ('deploy', 'invoke', 'rollback', 'delete', 'update', 'env_update')),
  actor_id VARCHAR(255) NOT NULL, -- user email or service account
  actor_ip INET, -- client IP address
  actor_user_agent TEXT, -- client user agent
  function_name VARCHAR(255), -- denormalized for deleted functions
  function_version INTEGER,
  details JSONB DEFAULT '{}', -- action-specific metadata
  status VARCHAR(20) DEFAULT 'success' CHECK (status IN ('success', 'failure', 'pending')),
  error_message TEXT, -- if status = 'failure'
  duration_ms INTEGER, -- for invocations
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_audit_function_id ON _vaultbrix.edge_function_audit_log(function_id);
CREATE INDEX IF NOT EXISTS idx_audit_tenant_id ON _vaultbrix.edge_function_audit_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON _vaultbrix.edge_function_audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON _vaultbrix.edge_function_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON _vaultbrix.edge_function_audit_log(actor_id);

-- Composite index for common SOC 2 queries
CREATE INDEX IF NOT EXISTS idx_audit_soc2_report ON _vaultbrix.edge_function_audit_log(tenant_id, action, created_at DESC);

-- Comments for documentation
COMMENT ON TABLE _vaultbrix.edge_function_audit_log IS 'SOC 2 CC7.2 compliant audit log for edge function operations';
COMMENT ON COLUMN _vaultbrix.edge_function_audit_log.action IS 'Operation type: deploy, invoke, rollback, delete, update, env_update';
COMMENT ON COLUMN _vaultbrix.edge_function_audit_log.actor_id IS 'User email or service account that performed the action';
COMMENT ON COLUMN _vaultbrix.edge_function_audit_log.details IS 'Action-specific metadata (deployment_id, request_path, etc.)';
COMMENT ON COLUMN _vaultbrix.edge_function_audit_log.duration_ms IS 'Execution duration for invoke actions';

-- Add retention policy (keep 90 days by default)
-- This can be adjusted based on compliance requirements
COMMENT ON TABLE _vaultbrix.edge_function_audit_log IS 'Retention: 90 days minimum per SOC 2 requirements';
