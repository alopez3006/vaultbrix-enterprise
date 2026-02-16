-- =============================================================================
-- Migration: Scheduled Tasks for SOC 2 Compliance Automation
-- =============================================================================
-- Purpose: Create tables for automated compliance task scheduling
-- SOC 2 Controls: CC7.2 (System Operations), CC6.2 (Access Reviews)
-- =============================================================================

-- Scheduled task configurations
CREATE TABLE IF NOT EXISTS _vaultbrix.scheduled_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    schedule VARCHAR(100) NOT NULL, -- cron expression
    enabled BOOLEAN DEFAULT true,
    last_run TIMESTAMPTZ,
    next_run TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Scheduled task execution logs
CREATE TABLE IF NOT EXISTS _vaultbrix.scheduled_task_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_name VARCHAR(100) NOT NULL,
    success BOOLEAN NOT NULL,
    message TEXT,
    details JSONB,
    executed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for efficient log queries
CREATE INDEX IF NOT EXISTS idx_scheduled_task_logs_task_name
ON _vaultbrix.scheduled_task_logs(task_name, executed_at DESC);

-- Notifications table for compliance reminders
CREATE TABLE IF NOT EXISTS _vaultbrix.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'normal', -- low, normal, high, critical
    target_role VARCHAR(50), -- null = all, or specific role
    target_user_id UUID,
    read_at TIMESTAMPTZ,
    dismissed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ
);

-- Index for fetching active notifications (partial index without NOW() for immutability)
CREATE INDEX IF NOT EXISTS idx_notifications_active
ON _vaultbrix.notifications(target_role, created_at DESC)
WHERE dismissed_at IS NULL;

-- Index for expiry lookups
CREATE INDEX IF NOT EXISTS idx_notifications_expires
ON _vaultbrix.notifications(expires_at)
WHERE dismissed_at IS NULL AND expires_at IS NOT NULL;

-- Compliance metrics storage
CREATE TABLE IF NOT EXISTS _vaultbrix.compliance_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    metrics JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(month, year)
);

-- Insert default scheduled tasks
INSERT INTO _vaultbrix.scheduled_tasks (task_name, description, schedule, enabled) VALUES
    ('quarterly_access_review', 'Create quarterly access review campaign', '0 0 1 1,4,7,10 *', true),
    ('quarterly_ir_drill_reminder', 'Remind to schedule quarterly IR drill', '0 0 7 1,4,7,10 *', true),
    ('daily_overdue_check', 'Check for overdue compliance items', '0 8 * * *', true),
    ('daily_ssl_check', 'Check SSL certificate expiry', '0 6 * * *', true),
    ('monthly_metrics', 'Generate monthly compliance metrics', '0 0 1 * *', true)
ON CONFLICT (task_name) DO UPDATE SET
    description = EXCLUDED.description,
    schedule = EXCLUDED.schedule,
    updated_at = NOW();

-- Function to update next_run based on schedule (simplified)
-- In production, integrate with pg_cron or external scheduler
CREATE OR REPLACE FUNCTION _vaultbrix.update_next_run()
RETURNS TRIGGER AS $$
BEGIN
    -- Simple logic: set next_run based on schedule pattern
    -- For quarterly tasks (months 1,4,7,10)
    IF NEW.schedule LIKE '%1,4,7,10%' THEN
        NEW.next_run := (
            SELECT date_trunc('month', NOW()) +
            CASE
                WHEN EXTRACT(MONTH FROM NOW()) < 4 THEN INTERVAL '4 months' - (EXTRACT(MONTH FROM NOW()) || ' months')::INTERVAL
                WHEN EXTRACT(MONTH FROM NOW()) < 7 THEN INTERVAL '7 months' - (EXTRACT(MONTH FROM NOW()) || ' months')::INTERVAL
                WHEN EXTRACT(MONTH FROM NOW()) < 10 THEN INTERVAL '10 months' - (EXTRACT(MONTH FROM NOW()) || ' months')::INTERVAL
                ELSE INTERVAL '13 months' - (EXTRACT(MONTH FROM NOW()) || ' months')::INTERVAL
            END
        );
    -- For daily tasks
    ELSIF NEW.schedule LIKE '0 % * * *' THEN
        NEW.next_run := date_trunc('day', NOW()) + INTERVAL '1 day';
    -- For monthly tasks
    ELSIF NEW.schedule LIKE '0 0 1 * *' THEN
        NEW.next_run := date_trunc('month', NOW()) + INTERVAL '1 month';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update next_run
DROP TRIGGER IF EXISTS trg_update_next_run ON _vaultbrix.scheduled_tasks;
CREATE TRIGGER trg_update_next_run
    BEFORE INSERT OR UPDATE OF last_run ON _vaultbrix.scheduled_tasks
    FOR EACH ROW
    EXECUTE FUNCTION _vaultbrix.update_next_run();

-- Grant permissions
GRANT SELECT, INSERT, UPDATE ON _vaultbrix.scheduled_tasks TO service_role;
GRANT SELECT, INSERT ON _vaultbrix.scheduled_task_logs TO service_role;
GRANT SELECT, INSERT, UPDATE ON _vaultbrix.notifications TO service_role;
GRANT SELECT, INSERT, UPDATE ON _vaultbrix.compliance_metrics TO service_role;

-- Add comment for documentation
COMMENT ON TABLE _vaultbrix.scheduled_tasks IS 'SOC 2 compliance task scheduling configuration';
COMMENT ON TABLE _vaultbrix.scheduled_task_logs IS 'Execution history for scheduled compliance tasks';
COMMENT ON TABLE _vaultbrix.notifications IS 'System notifications including compliance reminders';
COMMENT ON TABLE _vaultbrix.compliance_metrics IS 'Monthly compliance metrics for reporting';
