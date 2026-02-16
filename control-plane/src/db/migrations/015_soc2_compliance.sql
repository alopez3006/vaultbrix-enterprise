-- Migration: 015_soc2_compliance.sql
-- Description: SOC 2 Type II compliance tables for audit logging, security monitoring,
--              access reviews, and recovery testing
-- Date: 2026-02-13
-- Controls: CC4.1, CC6.3, CC7.2, A1.2

-- ============================================================================
-- CC4.1 - SECURITY AUDIT LOGGING
-- ============================================================================

CREATE TABLE IF NOT EXISTS _vaultbrix.security_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  user_id UUID,
  user_email VARCHAR(255),
  event_type VARCHAR(50) NOT NULL,
  event_category VARCHAR(30) NOT NULL CHECK (event_category IN ('auth', 'data', 'admin', 'security', 'system')),
  resource_type VARCHAR(50),
  resource_id VARCHAR(255),
  ip_address INET,
  user_agent TEXT,
  geo_location JSONB, -- {country, city, region, lat, lng}
  details JSONB DEFAULT '{}',
  risk_level VARCHAR(20) DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  session_id VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_security_audit_tenant_created
  ON _vaultbrix.security_audit_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_event_type
  ON _vaultbrix.security_audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_security_audit_user
  ON _vaultbrix.security_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_ip
  ON _vaultbrix.security_audit_logs(ip_address);
CREATE INDEX IF NOT EXISTS idx_security_audit_category
  ON _vaultbrix.security_audit_logs(event_category);
CREATE INDEX IF NOT EXISTS idx_security_audit_risk
  ON _vaultbrix.security_audit_logs(risk_level) WHERE risk_level IN ('high', 'critical');

-- Partitioning hint: Consider partitioning by created_at for high-volume deployments
COMMENT ON TABLE _vaultbrix.security_audit_logs IS 'SOC 2 CC4.1 - Security audit trail for all user and system actions';

-- ============================================================================
-- CC7.2 - SECURITY MONITORING & ALERTS
-- ============================================================================

-- Login attempts tracking for brute force detection
CREATE TABLE IF NOT EXISTS _vaultbrix.login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  user_id UUID,
  email VARCHAR(255) NOT NULL,
  ip_address INET NOT NULL,
  user_agent TEXT,
  success BOOLEAN NOT NULL,
  failure_reason VARCHAR(100),
  geo_location JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_created
  ON _vaultbrix.login_attempts(ip_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_attempts_email_created
  ON _vaultbrix.login_attempts(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_attempts_user_created
  ON _vaultbrix.login_attempts(user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_login_attempts_failed
  ON _vaultbrix.login_attempts(email, ip_address, created_at DESC) WHERE success = false;

COMMENT ON TABLE _vaultbrix.login_attempts IS 'SOC 2 CC7.2 - Track all authentication attempts for threat detection';

-- Security alerts
CREATE TABLE IF NOT EXISTS _vaultbrix.security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE,
  alert_type VARCHAR(50) NOT NULL, -- 'brute_force', 'geo_anomaly', 'api_abuse', 'suspicious_activity', etc.
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  source_ip INET,
  user_id UUID,
  user_email VARCHAR(255),
  affected_resources JSONB DEFAULT '[]', -- [{type, id, name}]
  recommended_actions JSONB DEFAULT '[]', -- [string]
  status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'investigating', 'resolved', 'false_positive')),
  acknowledged_by UUID,
  acknowledged_at TIMESTAMPTZ,
  resolved_by UUID,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_alerts_tenant_status
  ON _vaultbrix.security_alerts(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_security_alerts_severity_open
  ON _vaultbrix.security_alerts(severity) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_security_alerts_type
  ON _vaultbrix.security_alerts(alert_type);
CREATE INDEX IF NOT EXISTS idx_security_alerts_created
  ON _vaultbrix.security_alerts(created_at DESC);

COMMENT ON TABLE _vaultbrix.security_alerts IS 'SOC 2 CC7.2 - Security alerts and incident tracking';

-- Suspicious activity patterns configuration
CREATE TABLE IF NOT EXISTS _vaultbrix.suspicious_activity_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern_type VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  threshold_count INT NOT NULL,
  time_window_minutes INT NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  alert_title_template VARCHAR(255),
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Default patterns for threat detection
INSERT INTO _vaultbrix.suspicious_activity_patterns
  (pattern_type, description, threshold_count, time_window_minutes, severity, alert_title_template)
VALUES
  ('brute_force', 'Multiple failed login attempts from same IP or email', 5, 15, 'high', 'Brute Force Attack Detected'),
  ('api_abuse', 'Excessive API requests indicating potential abuse', 1000, 60, 'medium', 'Unusual API Activity Detected'),
  ('failed_mfa', 'Multiple failed MFA attempts', 3, 10, 'high', 'MFA Brute Force Attempt'),
  ('password_reset_spam', 'Excessive password reset requests', 5, 60, 'medium', 'Password Reset Spam Detected'),
  ('data_exfiltration', 'Large volume data exports in short period', 10, 60, 'critical', 'Potential Data Exfiltration'),
  ('privilege_escalation', 'Unusual role or permission changes', 3, 30, 'high', 'Privilege Escalation Attempt'),
  ('off_hours_access', 'Access during unusual hours for user', 5, 60, 'low', 'Off-Hours Access Detected')
ON CONFLICT (pattern_type) DO NOTHING;

COMMENT ON TABLE _vaultbrix.suspicious_activity_patterns IS 'SOC 2 CC7.2 - Configurable threat detection patterns';

-- Known devices for anomaly detection
CREATE TABLE IF NOT EXISTS _vaultbrix.known_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  device_fingerprint VARCHAR(255) NOT NULL,
  device_name VARCHAR(255),
  browser VARCHAR(100),
  os VARCHAR(100),
  last_ip INET,
  last_location JSONB,
  first_seen_at TIMESTAMPTZ DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  is_trusted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, device_fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_known_devices_user
  ON _vaultbrix.known_devices(user_id);

COMMENT ON TABLE _vaultbrix.known_devices IS 'SOC 2 CC7.2 - Track known devices for anomaly detection';

-- ============================================================================
-- CC6.3 - ACCESS REVIEWS
-- ============================================================================

-- Access review campaigns
CREATE TABLE IF NOT EXISTS _vaultbrix.access_review_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  review_type VARCHAR(30) DEFAULT 'quarterly' CHECK (review_type IN ('quarterly', 'annual', 'monthly', 'ad_hoc')),
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'completed', 'cancelled')),
  reviewer_id UUID NOT NULL,
  reviewer_email VARCHAR(255),
  started_at TIMESTAMPTZ,
  due_date TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  total_items INT DEFAULT 0,
  reviewed_items INT DEFAULT 0,
  approved_items INT DEFAULT 0,
  revoked_items INT DEFAULT 0,
  modified_items INT DEFAULT 0,
  deferred_items INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_review_campaigns_tenant_status
  ON _vaultbrix.access_review_campaigns(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_access_review_campaigns_due
  ON _vaultbrix.access_review_campaigns(due_date) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_access_review_campaigns_reviewer
  ON _vaultbrix.access_review_campaigns(reviewer_id);

COMMENT ON TABLE _vaultbrix.access_review_campaigns IS 'SOC 2 CC6.3 - Periodic access review campaigns';

-- Access review items (individual users to review)
CREATE TABLE IF NOT EXISTS _vaultbrix.access_review_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES _vaultbrix.access_review_campaigns(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  user_email VARCHAR(255) NOT NULL,
  user_name VARCHAR(255),
  "current_role" VARCHAR(50) NOT NULL,
  current_permissions JSONB DEFAULT '[]',
  last_active_at TIMESTAMPTZ,
  days_inactive INT,
  is_orphan BOOLEAN DEFAULT false, -- No activity in 90+ days
  is_over_privileged BOOLEAN DEFAULT false,
  recommended_action VARCHAR(20) CHECK (recommended_action IN ('approve', 'revoke', 'downgrade', NULL)),
  recommendation_reason TEXT,
  reviewer_decision VARCHAR(20) CHECK (reviewer_decision IN ('approve', 'revoke', 'modify', 'defer', NULL)),
  new_role VARCHAR(50), -- If modified
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  action_taken_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_review_items_campaign
  ON _vaultbrix.access_review_items(campaign_id);
CREATE INDEX IF NOT EXISTS idx_access_review_items_pending
  ON _vaultbrix.access_review_items(campaign_id) WHERE reviewer_decision IS NULL;
CREATE INDEX IF NOT EXISTS idx_access_review_items_user
  ON _vaultbrix.access_review_items(user_id);

COMMENT ON TABLE _vaultbrix.access_review_items IS 'SOC 2 CC6.3 - Individual access review decisions';

-- ============================================================================
-- A1.2 - RECOVERY TESTING
-- ============================================================================

-- Recovery test results
CREATE TABLE IF NOT EXISTS _vaultbrix.recovery_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE NOT NULL,
  test_type VARCHAR(30) NOT NULL CHECK (test_type IN ('full', 'partial', 'pitr', 'schema_only')),
  backup_id UUID,
  backup_timestamp TIMESTAMPTZ,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'passed', 'failed', 'cancelled')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,

  -- RTO (Recovery Time Objective) measurement
  rto_target_seconds INT NOT NULL,
  rto_actual_seconds INT,
  rto_passed BOOLEAN,

  -- RPO (Recovery Point Objective) measurement
  rpo_target_seconds INT NOT NULL,
  rpo_actual_seconds INT,
  rpo_passed BOOLEAN,

  -- Test verification results
  test_results JSONB DEFAULT '{}', -- {tables_restored, rows_verified, checksums_matched, data_integrity}
  tables_tested INT DEFAULT 0,
  tables_passed INT DEFAULT 0,
  rows_sampled INT DEFAULT 0,
  rows_verified INT DEFAULT 0,

  -- Error tracking
  error_message TEXT,
  error_details JSONB,

  -- Metadata
  triggered_by VARCHAR(30) DEFAULT 'scheduled' CHECK (triggered_by IN ('scheduled', 'manual', 'incident')),
  triggered_by_user UUID,
  environment VARCHAR(50) DEFAULT 'isolated', -- Where test was run
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recovery_tests_tenant_created
  ON _vaultbrix.recovery_tests(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recovery_tests_status
  ON _vaultbrix.recovery_tests(status);
CREATE INDEX IF NOT EXISTS idx_recovery_tests_compliance
  ON _vaultbrix.recovery_tests(tenant_id, rto_passed, rpo_passed) WHERE status = 'passed';

COMMENT ON TABLE _vaultbrix.recovery_tests IS 'SOC 2 A1.2 - Disaster recovery test results and RTO/RPO measurements';

-- Recovery test schedule
CREATE TABLE IF NOT EXISTS _vaultbrix.recovery_test_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES _vaultbrix.tenants(id) ON DELETE CASCADE NOT NULL UNIQUE,
  frequency VARCHAR(20) DEFAULT 'monthly' CHECK (frequency IN ('weekly', 'monthly', 'quarterly')),
  test_type VARCHAR(30) DEFAULT 'full' CHECK (test_type IN ('full', 'partial', 'pitr')),
  preferred_day_of_week INT CHECK (preferred_day_of_week BETWEEN 0 AND 6), -- 0 = Sunday
  preferred_hour INT DEFAULT 2 CHECK (preferred_hour BETWEEN 0 AND 23), -- 2 AM default
  last_run TIMESTAMPTZ,
  last_run_status VARCHAR(20),
  next_run TIMESTAMPTZ,
  consecutive_failures INT DEFAULT 0,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recovery_test_schedule_next
  ON _vaultbrix.recovery_test_schedule(next_run) WHERE enabled = true;

COMMENT ON TABLE _vaultbrix.recovery_test_schedule IS 'SOC 2 A1.2 - Automated recovery test scheduling';

-- ============================================================================
-- AUDIT LOG RETENTION SETTINGS
-- ============================================================================

-- Add retention settings to tenants if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = '_vaultbrix'
    AND table_name = 'tenants'
    AND column_name = 'audit_retention_days'
  ) THEN
    ALTER TABLE _vaultbrix.tenants
    ADD COLUMN audit_retention_days INT DEFAULT 30;
  END IF;
END $$;

-- Update retention based on plan
UPDATE _vaultbrix.tenants t
SET audit_retention_days = CASE
  WHEN p.name = 'free' THEN 7
  WHEN p.name = 'starter' THEN 30
  WHEN p.name = 'pro' THEN 90
  WHEN p.name = 'enterprise' THEN 365
  ELSE 30
END
FROM _vaultbrix.plans p
WHERE t.plan_id = p.id AND t.audit_retention_days IS NULL;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to get failed login count for brute force detection
CREATE OR REPLACE FUNCTION _vaultbrix.get_failed_login_count(
  p_email VARCHAR(255),
  p_ip INET,
  p_window_minutes INT DEFAULT 15
) RETURNS INT AS $$
  SELECT COUNT(*)::INT
  FROM _vaultbrix.login_attempts
  WHERE (email = p_email OR ip_address = p_ip)
    AND success = false
    AND created_at > NOW() - (p_window_minutes || ' minutes')::INTERVAL;
$$ LANGUAGE SQL STABLE;

-- Function to check if account should be locked
CREATE OR REPLACE FUNCTION _vaultbrix.is_account_locked(
  p_email VARCHAR(255),
  p_ip INET,
  p_threshold INT DEFAULT 5,
  p_window_minutes INT DEFAULT 15
) RETURNS BOOLEAN AS $$
  SELECT _vaultbrix.get_failed_login_count(p_email, p_ip, p_window_minutes) >= p_threshold;
$$ LANGUAGE SQL STABLE;

-- Function to cleanup expired audit logs
CREATE OR REPLACE FUNCTION _vaultbrix.cleanup_expired_audit_logs() RETURNS INT AS $$
DECLARE
  deleted_count INT := 0;
  tenant_record RECORD;
BEGIN
  FOR tenant_record IN
    SELECT id, COALESCE(audit_retention_days, 30) as retention_days
    FROM _vaultbrix.tenants
  LOOP
    DELETE FROM _vaultbrix.security_audit_logs
    WHERE tenant_id = tenant_record.id
      AND created_at < NOW() - (tenant_record.retention_days || ' days')::INTERVAL;
    deleted_count := deleted_count + (SELECT COUNT(*) FROM _vaultbrix.security_audit_logs WHERE false);
  END LOOP;

  -- Also cleanup old login attempts (keep 90 days max)
  DELETE FROM _vaultbrix.login_attempts
  WHERE created_at < NOW() - INTERVAL '90 days';

  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate days since last activity
CREATE OR REPLACE FUNCTION _vaultbrix.days_since_last_activity(p_user_id UUID) RETURNS INT AS $$
  SELECT COALESCE(
    EXTRACT(DAY FROM NOW() - MAX(created_at))::INT,
    999
  )
  FROM _vaultbrix.security_audit_logs
  WHERE user_id = p_user_id
    AND event_category = 'auth'
    AND event_type = 'login_success';
$$ LANGUAGE SQL STABLE;

-- ============================================================================
-- RLS POLICIES (Enterprise multi-tenant security)
-- ============================================================================

-- Enable RLS on new tables
ALTER TABLE _vaultbrix.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.security_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.access_review_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.access_review_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.recovery_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE _vaultbrix.recovery_test_schedule ENABLE ROW LEVEL SECURITY;

-- Policies for security_audit_logs
CREATE POLICY tenant_isolation_security_audit_logs ON _vaultbrix.security_audit_logs
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- Policies for login_attempts
CREATE POLICY tenant_isolation_login_attempts ON _vaultbrix.login_attempts
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- Policies for security_alerts
CREATE POLICY tenant_isolation_security_alerts ON _vaultbrix.security_alerts
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- Policies for access_review_campaigns
CREATE POLICY tenant_isolation_access_review_campaigns ON _vaultbrix.access_review_campaigns
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- Policies for access_review_items (through campaign)
CREATE POLICY tenant_isolation_access_review_items ON _vaultbrix.access_review_items
  FOR ALL USING (
    campaign_id IN (
      SELECT id FROM _vaultbrix.access_review_campaigns
      WHERE tenant_id = current_setting('app.current_tenant_id', true)::UUID
    )
  );

-- Policies for recovery_tests
CREATE POLICY tenant_isolation_recovery_tests ON _vaultbrix.recovery_tests
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- Policies for recovery_test_schedule
CREATE POLICY tenant_isolation_recovery_test_schedule ON _vaultbrix.recovery_test_schedule
  FOR ALL USING (tenant_id = current_setting('app.current_tenant_id', true)::UUID);

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Log migration
INSERT INTO _vaultbrix.security_audit_logs (event_type, event_category, details, risk_level)
VALUES ('migration_applied', 'system', '{"migration": "015_soc2_compliance", "tables_created": 8, "functions_created": 4}', 'low');

COMMENT ON SCHEMA _vaultbrix IS 'Vaultbrix internal schema - SOC 2 compliant with audit logging, security monitoring, access reviews, and recovery testing';
