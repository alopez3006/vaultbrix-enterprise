-- Migration: 024_system_settings
-- Description: Add system-wide settings table for admin configuration
-- Author: Claude Code
-- Date: 2026-02-15

-- ============================================================================
-- SYSTEM SETTINGS TABLE
-- ============================================================================
-- Stores system-wide configuration settings for the Vaultbrix platform.
-- Key-value store with JSON support for complex values.

CREATE TABLE IF NOT EXISTS _vaultbrix.system_settings (
    -- Primary key is the setting key
    key TEXT PRIMARY KEY,

    -- Value can be simple text or JSON
    value TEXT NOT NULL,
    value_type TEXT NOT NULL DEFAULT 'string' CHECK (value_type IN ('string', 'number', 'boolean', 'json')),

    -- Metadata
    description TEXT,
    category TEXT DEFAULT 'general',
    is_sensitive BOOLEAN DEFAULT false,  -- If true, value is masked in API responses

    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by TEXT
);

-- Index for category lookups
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON _vaultbrix.system_settings(category);

-- ============================================================================
-- ALERT STATE TRACKING TABLE
-- ============================================================================
-- Tracks the current alert state to prevent duplicate alerts

CREATE TABLE IF NOT EXISTS _vaultbrix.alert_state (
    id TEXT PRIMARY KEY DEFAULT 'health_alerts',

    -- Current state
    last_check_at TIMESTAMPTZ,
    last_alert_at TIMESTAMPTZ,
    currently_unhealthy TEXT[] DEFAULT '{}',  -- Array of service keys currently down

    -- Stats
    total_alerts_sent INTEGER DEFAULT 0,
    total_recoveries_sent INTEGER DEFAULT 0,

    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Initialize alert state
INSERT INTO _vaultbrix.alert_state (id) VALUES ('health_alerts')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- DEFAULT SETTINGS
-- ============================================================================

-- Alert email (can be overridden via environment variable ADMIN_ALERT_EMAIL)
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'admin_alert_email',
    '',
    'string',
    'Email address to receive system health alerts. Leave empty to use ADMIN_ALERT_EMAIL env var.',
    'alerting'
) ON CONFLICT (key) DO NOTHING;

-- Alert cooldown (minutes) - prevent alert spam
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'alert_cooldown_minutes',
    '15',
    'number',
    'Minimum minutes between alert emails for the same issue',
    'alerting'
) ON CONFLICT (key) DO NOTHING;

-- Alert on recovery
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'alert_on_recovery',
    'true',
    'boolean',
    'Send email when services recover after being down',
    'alerting'
) ON CONFLICT (key) DO NOTHING;

-- Health check interval (seconds)
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'health_check_interval_seconds',
    '300',
    'number',
    'How often to check service health (in seconds). Default: 5 minutes',
    'alerting'
) ON CONFLICT (key) DO NOTHING;

-- Only alert for required services
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'alert_required_services_only',
    'true',
    'boolean',
    'Only send alerts for required services (postgres, kong, auth, supavisor)',
    'alerting'
) ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- SECRET ROTATION SETTINGS (SOC 2 CC6.1)
-- ============================================================================

-- Secret rotation interval in days
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'secrets_rotation_interval_days',
    '90',
    'number',
    'SOC 2 recommended interval for rotating internal secrets (days)',
    'security'
) ON CONFLICT (key) DO NOTHING;

-- Last rotation timestamp
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'secrets_last_rotated_at',
    '',
    'string',
    'ISO timestamp of last secret rotation',
    'security'
) ON CONFLICT (key) DO NOTHING;

-- Last rotation performed by
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'secrets_last_rotated_by',
    '',
    'string',
    'Email of admin who performed last rotation',
    'security'
) ON CONFLICT (key) DO NOTHING;

-- Total rotation count
INSERT INTO _vaultbrix.system_settings (key, value, value_type, description, category)
VALUES (
    'secrets_rotation_count',
    '0',
    'number',
    'Total number of secret rotations performed',
    'security'
) ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Get a setting value with default fallback
CREATE OR REPLACE FUNCTION _vaultbrix.get_setting(
    setting_key TEXT,
    default_value TEXT DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
    result TEXT;
BEGIN
    SELECT value INTO result
    FROM _vaultbrix.system_settings
    WHERE key = setting_key;

    RETURN COALESCE(result, default_value);
END;
$$ LANGUAGE plpgsql;

-- Set a setting value
CREATE OR REPLACE FUNCTION _vaultbrix.set_setting(
    setting_key TEXT,
    setting_value TEXT,
    updated_by_user TEXT DEFAULT 'system'
) RETURNS VOID AS $$
BEGIN
    UPDATE _vaultbrix.system_settings
    SET value = setting_value,
        updated_at = NOW(),
        updated_by = updated_by_user
    WHERE key = setting_key;

    IF NOT FOUND THEN
        INSERT INTO _vaultbrix.system_settings (key, value, updated_by)
        VALUES (setting_key, setting_value, updated_by_user);
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION _vaultbrix.update_system_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS system_settings_updated_at ON _vaultbrix.system_settings;
CREATE TRIGGER system_settings_updated_at
    BEFORE UPDATE ON _vaultbrix.system_settings
    FOR EACH ROW
    EXECUTE FUNCTION _vaultbrix.update_system_settings_timestamp();

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE _vaultbrix.system_settings IS 'System-wide configuration settings for Vaultbrix platform';
COMMENT ON TABLE _vaultbrix.alert_state IS 'Tracks current health alert state to prevent duplicate notifications';
COMMENT ON FUNCTION _vaultbrix.get_setting IS 'Get a system setting value with optional default';
COMMENT ON FUNCTION _vaultbrix.set_setting IS 'Set or update a system setting value';
