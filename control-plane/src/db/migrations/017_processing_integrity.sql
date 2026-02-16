-- Migration: 017_processing_integrity.sql
-- Purpose: SOC 2 Processing Integrity (PI1.2, PI1.3) + Brute Force Detection (CC7.2)
-- Created: 2026-02-13
--
-- SOC 2 Controls:
-- - PI1.2: Processing Completeness - Track all operations with status
-- - PI1.3: Processing Timeliness - SLA metrics and latency tracking
-- - CC7.2: Security Monitoring - Brute force detection and lockout
-- - CC6.4: Access Review - Automated quarterly campaign scheduling

-- =============================================================================
-- OPERATION LOGS (PI1.2 - Processing Completeness)
-- =============================================================================
-- Tracks all significant tenant operations for completeness verification

CREATE TABLE IF NOT EXISTS _vaultbrix.operation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

  -- Operation identification
  operation_type VARCHAR(50) NOT NULL,  -- 'api_request', 'database_query', 'backup', 'migration', etc.
  operation_name VARCHAR(100) NOT NULL, -- Specific operation name
  resource_type VARCHAR(50),            -- 'table', 'function', 'storage', etc.
  resource_id VARCHAR(255),             -- Identifier of affected resource

  -- Status tracking
  status VARCHAR(20) NOT NULL DEFAULT 'started',  -- 'started', 'completed', 'failed', 'rolled_back', 'timeout'

  -- Timing
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  -- Data integrity
  input_hash VARCHAR(64),   -- SHA-256 hash of input data
  output_hash VARCHAR(64),  -- SHA-256 hash of output data
  rows_affected INTEGER,

  -- Error handling
  error_code VARCHAR(50),
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,

  -- Context
  user_id VARCHAR(255),
  request_id VARCHAR(255),
  correlation_id VARCHAR(255),  -- For tracking related operations

  -- Additional metadata
  metadata JSONB,

  -- Indexes
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_operation_logs_tenant_id ON _vaultbrix.operation_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_operation_logs_status ON _vaultbrix.operation_logs(status);
CREATE INDEX IF NOT EXISTS idx_operation_logs_created_at ON _vaultbrix.operation_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_operation_logs_operation_type ON _vaultbrix.operation_logs(operation_type);
CREATE INDEX IF NOT EXISTS idx_operation_logs_correlation ON _vaultbrix.operation_logs(correlation_id) WHERE correlation_id IS NOT NULL;

-- RLS for tenant isolation
ALTER TABLE _vaultbrix.operation_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY operation_logs_tenant_isolation ON _vaultbrix.operation_logs
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid OR tenant_id IS NULL);

-- =============================================================================
-- SLA METRICS (PI1.3 - Processing Timeliness)
-- =============================================================================
-- Aggregated metrics for SLA compliance tracking

CREATE TABLE IF NOT EXISTS _vaultbrix.sla_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

  -- Time bucket (hourly aggregation)
  bucket_start TIMESTAMPTZ NOT NULL,
  bucket_end TIMESTAMPTZ NOT NULL,

  -- Metric identification
  metric_type VARCHAR(50) NOT NULL,  -- 'api_latency', 'db_query', 'availability', etc.
  endpoint VARCHAR(255),              -- API endpoint or operation name

  -- Latency metrics (milliseconds)
  request_count INTEGER NOT NULL DEFAULT 0,
  total_duration_ms BIGINT NOT NULL DEFAULT 0,
  min_duration_ms INTEGER,
  max_duration_ms INTEGER,
  avg_duration_ms DECIMAL(10,2),
  p50_duration_ms INTEGER,
  p95_duration_ms INTEGER,
  p99_duration_ms INTEGER,

  -- Status counts
  success_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  timeout_count INTEGER NOT NULL DEFAULT 0,

  -- SLA thresholds (configurable per tenant/plan)
  sla_target_ms INTEGER,
  sla_breaches INTEGER NOT NULL DEFAULT 0,

  -- Availability
  uptime_seconds INTEGER,
  downtime_seconds INTEGER,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique constraint for upsert operations
CREATE UNIQUE INDEX IF NOT EXISTS idx_sla_metrics_unique
  ON _vaultbrix.sla_metrics(tenant_id, bucket_start, metric_type, COALESCE(endpoint, ''));

-- Indexes for reporting
CREATE INDEX IF NOT EXISTS idx_sla_metrics_tenant_bucket ON _vaultbrix.sla_metrics(tenant_id, bucket_start DESC);
CREATE INDEX IF NOT EXISTS idx_sla_metrics_type ON _vaultbrix.sla_metrics(metric_type);

-- RLS
ALTER TABLE _vaultbrix.sla_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY sla_metrics_tenant_isolation ON _vaultbrix.sla_metrics
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid OR tenant_id IS NULL);

-- =============================================================================
-- LOGIN ATTEMPTS ENHANCEMENTS (CC7.2 - Brute Force Detection)
-- =============================================================================
-- NOTE: login_attempts table already exists in migration 015_soc2_compliance.sql
-- This migration adds additional indexes for performance

-- Additional indexes (if not already created)
CREATE INDEX IF NOT EXISTS idx_login_attempts_created ON _vaultbrix.login_attempts(created_at DESC);

-- =============================================================================
-- ACCOUNT LOCKOUTS (CC7.2 - Brute Force Protection)
-- =============================================================================
-- Track locked accounts and IPs

CREATE TABLE IF NOT EXISTS _vaultbrix.account_lockouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What's locked
  lockout_type VARCHAR(20) NOT NULL,  -- 'email', 'ip', 'both'
  email VARCHAR(255),
  ip_address INET,

  -- Lockout details
  reason VARCHAR(100) NOT NULL,  -- 'brute_force', 'suspicious_activity', 'admin_action'
  failed_attempts INTEGER NOT NULL DEFAULT 0,

  -- Timing
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ NOT NULL,
  unlocked_at TIMESTAMPTZ,
  unlocked_by VARCHAR(255),  -- Admin who unlocked, or 'auto' for automatic unlock

  -- Context
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE SET NULL,
  metadata JSONB,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_lockouts_email ON _vaultbrix.account_lockouts(email, locked_until) WHERE email IS NOT NULL AND unlocked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_lockouts_ip ON _vaultbrix.account_lockouts(ip_address, locked_until) WHERE unlocked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_lockouts_active ON _vaultbrix.account_lockouts(locked_until) WHERE unlocked_at IS NULL;

-- =============================================================================
-- ACCESS REVIEW SCHEDULES (CC6.4 - Quarterly Reviews)
-- =============================================================================
-- Automated scheduling for access review campaigns

CREATE TABLE IF NOT EXISTS _vaultbrix.access_review_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,

  -- Schedule configuration
  schedule_name VARCHAR(100) NOT NULL,
  frequency VARCHAR(20) NOT NULL DEFAULT 'quarterly',  -- 'monthly', 'quarterly', 'annually'

  -- Next run
  next_run_at TIMESTAMPTZ NOT NULL,
  last_run_at TIMESTAMPTZ,
  last_campaign_id UUID,

  -- Configuration
  auto_create_campaign BOOLEAN NOT NULL DEFAULT TRUE,
  notify_reviewers BOOLEAN NOT NULL DEFAULT TRUE,
  reviewer_emails JSONB,  -- List of emails to notify

  -- Settings
  review_scope VARCHAR(50) DEFAULT 'all_users',  -- 'all_users', 'privileged_only', 'inactive_only'
  due_days INTEGER DEFAULT 14,  -- Days until campaign is due

  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_access_review_schedules_tenant
  ON _vaultbrix.access_review_schedules(tenant_id, schedule_name);

-- =============================================================================
-- INCIDENT RESPONSE DRILLS (CC7.4)
-- =============================================================================
-- Track incident response drill execution and results

CREATE TABLE IF NOT EXISTS _vaultbrix.incident_response_drills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Drill identification
  drill_name VARCHAR(200) NOT NULL,
  drill_type VARCHAR(50) NOT NULL,  -- 'tabletop', 'simulation', 'full_exercise'
  scenario VARCHAR(100) NOT NULL,   -- 'data_breach', 'ransomware', 'ddos', 'insider_threat'

  -- Timing
  scheduled_at TIMESTAMPTZ NOT NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,

  -- Participants
  facilitator VARCHAR(255) NOT NULL,
  participants JSONB NOT NULL DEFAULT '[]',  -- List of participant names/roles

  -- Results
  status VARCHAR(20) NOT NULL DEFAULT 'scheduled',  -- 'scheduled', 'in_progress', 'completed', 'cancelled'

  -- Metrics (for completed drills)
  detection_time_minutes INTEGER,   -- Time to detect the incident
  response_time_minutes INTEGER,    -- Time to begin response
  containment_time_minutes INTEGER, -- Time to contain
  recovery_time_minutes INTEGER,    -- Time to recover

  -- Findings
  findings JSONB,          -- What was learned
  action_items JSONB,      -- Follow-up actions
  improvements JSONB,      -- Process improvements identified

  -- Evidence
  notes TEXT,
  attachments JSONB,       -- Links to drill materials

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ir_drills_scheduled ON _vaultbrix.incident_response_drills(scheduled_at DESC);
CREATE INDEX IF NOT EXISTS idx_ir_drills_status ON _vaultbrix.incident_response_drills(status);

-- =============================================================================
-- HELPER FUNCTIONS
-- =============================================================================

-- Function to check if account/IP is locked
CREATE OR REPLACE FUNCTION _vaultbrix.is_locked(
  p_email VARCHAR DEFAULT NULL,
  p_ip INET DEFAULT NULL
) RETURNS TABLE (
  is_locked BOOLEAN,
  locked_until TIMESTAMPTZ,
  reason VARCHAR,
  failed_attempts INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    TRUE as is_locked,
    al.locked_until,
    al.reason,
    al.failed_attempts
  FROM _vaultbrix.account_lockouts al
  WHERE al.unlocked_at IS NULL
    AND al.locked_until > NOW()
    AND (
      (p_email IS NOT NULL AND al.email = p_email) OR
      (p_ip IS NOT NULL AND al.ip_address = p_ip)
    )
  ORDER BY al.locked_until DESC
  LIMIT 1;

  -- Return not locked if no active lockout found
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, NULL::TIMESTAMPTZ, NULL::VARCHAR, 0;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to count recent failed attempts
CREATE OR REPLACE FUNCTION _vaultbrix.count_recent_failed_attempts(
  p_email VARCHAR DEFAULT NULL,
  p_ip INET DEFAULT NULL,
  p_window_minutes INTEGER DEFAULT 15
) RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COUNT(*)::INTEGER INTO v_count
  FROM _vaultbrix.login_attempts
  WHERE success = FALSE
    AND created_at > NOW() - (p_window_minutes || ' minutes')::INTERVAL
    AND (
      (p_email IS NOT NULL AND email = p_email) OR
      (p_ip IS NOT NULL AND ip_address = p_ip)
    );

  RETURN COALESCE(v_count, 0);
END;
$$ LANGUAGE plpgsql;

-- Function to record SLA metric (upsert)
CREATE OR REPLACE FUNCTION _vaultbrix.record_sla_metric(
  p_tenant_id UUID,
  p_metric_type VARCHAR,
  p_endpoint VARCHAR,
  p_duration_ms INTEGER,
  p_success BOOLEAN,
  p_sla_target_ms INTEGER DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_bucket_start TIMESTAMPTZ;
  v_bucket_end TIMESTAMPTZ;
BEGIN
  -- Round to current hour
  v_bucket_start := DATE_TRUNC('hour', NOW());
  v_bucket_end := v_bucket_start + INTERVAL '1 hour';

  INSERT INTO _vaultbrix.sla_metrics (
    tenant_id, bucket_start, bucket_end, metric_type, endpoint,
    request_count, total_duration_ms, min_duration_ms, max_duration_ms,
    success_count, error_count, sla_target_ms, sla_breaches
  )
  VALUES (
    p_tenant_id, v_bucket_start, v_bucket_end, p_metric_type, p_endpoint,
    1, p_duration_ms, p_duration_ms, p_duration_ms,
    CASE WHEN p_success THEN 1 ELSE 0 END,
    CASE WHEN p_success THEN 0 ELSE 1 END,
    p_sla_target_ms,
    CASE WHEN p_sla_target_ms IS NOT NULL AND p_duration_ms > p_sla_target_ms THEN 1 ELSE 0 END
  )
  ON CONFLICT (tenant_id, bucket_start, metric_type, COALESCE(endpoint, ''))
  DO UPDATE SET
    request_count = _vaultbrix.sla_metrics.request_count + 1,
    total_duration_ms = _vaultbrix.sla_metrics.total_duration_ms + p_duration_ms,
    min_duration_ms = LEAST(_vaultbrix.sla_metrics.min_duration_ms, p_duration_ms),
    max_duration_ms = GREATEST(_vaultbrix.sla_metrics.max_duration_ms, p_duration_ms),
    avg_duration_ms = (_vaultbrix.sla_metrics.total_duration_ms + p_duration_ms)::DECIMAL / (_vaultbrix.sla_metrics.request_count + 1),
    success_count = _vaultbrix.sla_metrics.success_count + CASE WHEN p_success THEN 1 ELSE 0 END,
    error_count = _vaultbrix.sla_metrics.error_count + CASE WHEN p_success THEN 0 ELSE 1 END,
    sla_breaches = _vaultbrix.sla_metrics.sla_breaches +
      CASE WHEN p_sla_target_ms IS NOT NULL AND p_duration_ms > p_sla_target_ms THEN 1 ELSE 0 END;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- CLEANUP POLICIES (Auto-cleanup old data)
-- =============================================================================

-- Operation logs: Keep 90 days
-- Login attempts: Keep 30 days
-- SLA metrics: Keep 1 year

COMMENT ON TABLE _vaultbrix.operation_logs IS 'SOC 2 PI1.2: Processing completeness tracking. Retention: 90 days';
COMMENT ON TABLE _vaultbrix.sla_metrics IS 'SOC 2 PI1.3: Processing timeliness tracking. Retention: 1 year';
COMMENT ON TABLE _vaultbrix.login_attempts IS 'SOC 2 CC7.2: Brute force detection. Retention: 30 days';
COMMENT ON TABLE _vaultbrix.account_lockouts IS 'SOC 2 CC7.2: Account lockout tracking';
COMMENT ON TABLE _vaultbrix.access_review_schedules IS 'SOC 2 CC6.4: Quarterly access review automation';
COMMENT ON TABLE _vaultbrix.incident_response_drills IS 'SOC 2 CC7.4: IR drill tracking and evidence';
