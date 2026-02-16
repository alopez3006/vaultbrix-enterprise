-- Migration: 018_dedicated_instances
-- Description: Add dedicated enterprise instances tracking for Enterprise+ tier
-- Author: Claude Code
-- Date: 2024-02-15

-- ============================================================================
-- DEDICATED ENTERPRISE INSTANCES TABLE
-- ============================================================================
-- Tracks dedicated VPS instances for Enterprise+ customers with full isolation.
-- Each record represents one isolated infrastructure deployment.

CREATE TABLE IF NOT EXISTS _vaultbrix.dedicated_instances (
    -- Primary key
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Customer identification
    customer_slug TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    tenant_id UUID REFERENCES _vaultbrix.tenants(id),  -- Link to main tenant record

    -- Infrastructure details
    vps_provider TEXT NOT NULL DEFAULT 'infomaniak',
    vps_region TEXT NOT NULL DEFAULT 'ch-gva-2',
    vps_ip INET NOT NULL,
    vps_tier TEXT NOT NULL CHECK (vps_tier IN ('enterprise_plus', 'enterprise_plus_pro', 'enterprise_plus_max')),
    vps_specs JSONB DEFAULT '{}'::jsonb,  -- CPU, RAM, storage details

    -- Domains
    primary_domain TEXT NOT NULL,
    custom_domains TEXT[] DEFAULT '{}',

    -- Billing
    plan_tier TEXT NOT NULL DEFAULT 'enterprise_plus',
    monthly_base_cost DECIMAL(10,2) NOT NULL,
    monthly_addons_cost DECIMAL(10,2) DEFAULT 0,
    billing_contact_email TEXT NOT NULL,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    contract_start_date DATE NOT NULL,
    contract_end_date DATE,  -- NULL for month-to-month
    billing_cycle TEXT DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),

    -- Status
    status TEXT NOT NULL DEFAULT 'provisioning' CHECK (status IN (
        'pending',           -- Contract signed, awaiting provisioning
        'provisioning',      -- VPS being set up
        'configuring',       -- Stack being deployed
        'validating',        -- Testing and validation
        'active',            -- Fully operational
        'suspended',         -- Temporarily suspended (billing, maintenance)
        'decommissioning',   -- Being torn down
        'decommissioned'     -- Fully removed
    )),
    status_reason TEXT,      -- Reason for current status

    -- Support
    support_tier TEXT NOT NULL DEFAULT 'priority' CHECK (support_tier IN ('standard', 'priority', 'dedicated')),
    account_manager_email TEXT,
    support_slack_channel TEXT,
    escalation_contacts JSONB DEFAULT '[]'::jsonb,

    -- Compliance
    data_residency TEXT NOT NULL DEFAULT 'CH',
    compliance_requirements TEXT[] DEFAULT '{}',  -- ['GDPR', 'LPD', 'SOC2', 'HIPAA']
    byok_enabled BOOLEAN DEFAULT false,
    byok_key_id TEXT,  -- Reference to customer's encryption key

    -- Backup configuration
    backup_s3_bucket TEXT,
    backup_s3_path TEXT,
    backup_schedule TEXT DEFAULT '0 2 * * *',  -- Cron expression (2 AM daily)
    backup_retention_days INTEGER DEFAULT 30,

    -- Monitoring
    monitoring_enabled BOOLEAN DEFAULT true,
    alerting_email TEXT,
    health_check_url TEXT,
    last_health_check TIMESTAMPTZ,
    last_health_status TEXT,

    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_by TEXT,
    notes TEXT,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Index for common queries
CREATE INDEX idx_dedicated_instances_status ON _vaultbrix.dedicated_instances(status);
CREATE INDEX idx_dedicated_instances_customer_slug ON _vaultbrix.dedicated_instances(customer_slug);
CREATE INDEX idx_dedicated_instances_vps_region ON _vaultbrix.dedicated_instances(vps_region);

-- ============================================================================
-- DEDICATED INSTANCE EVENTS TABLE
-- ============================================================================
-- Audit log for all changes to dedicated instances

CREATE TABLE IF NOT EXISTS _vaultbrix.dedicated_instance_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID NOT NULL REFERENCES _vaultbrix.dedicated_instances(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN (
        'created',
        'status_changed',
        'config_updated',
        'domain_added',
        'domain_removed',
        'backup_created',
        'backup_restored',
        'secret_rotated',
        'scaling_requested',
        'scaling_completed',
        'suspended',
        'resumed',
        'decommissioned'
    )),
    event_data JSONB DEFAULT '{}'::jsonb,
    performed_by TEXT,
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for querying events by instance
CREATE INDEX idx_dedicated_instance_events_instance ON _vaultbrix.dedicated_instance_events(instance_id);
CREATE INDEX idx_dedicated_instance_events_type ON _vaultbrix.dedicated_instance_events(event_type);
CREATE INDEX idx_dedicated_instance_events_created ON _vaultbrix.dedicated_instance_events(created_at);

-- ============================================================================
-- VPS TIER REFERENCE TABLE
-- ============================================================================
-- Defines available Enterprise+ tiers and their specifications
-- Simplified to 3 clear tiers with fixed pricing

CREATE TABLE IF NOT EXISTS _vaultbrix.vps_tiers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    vcpu INTEGER NOT NULL,
    ram_gb INTEGER NOT NULL,
    storage_gb INTEGER NOT NULL,
    monthly_price_eur DECIMAL(10,2) NOT NULL,
    annual_price_eur DECIMAL(10,2) NOT NULL,  -- 10% discount
    description TEXT,
    features JSONB DEFAULT '{}'::jsonb,
    available BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert Enterprise+ tier definitions (3 clear tiers)
INSERT INTO _vaultbrix.vps_tiers (id, name, vcpu, ram_gb, storage_gb, monthly_price_eur, annual_price_eur, description, features)
VALUES
    (
        'enterprise_plus',
        'Enterprise+',
        4, 16, 500,
        499.00, 5390.00,
        'Dedicated VPS for compliance-focused teams',
        '{"recommended_users": "10-100", "use_case": "Compliance, data residency, isolation"}'::jsonb
    ),
    (
        'enterprise_plus_pro',
        'Enterprise+ Pro',
        8, 32, 1000,
        799.00, 8630.00,
        'High-memory instance for demanding workloads',
        '{"recommended_users": "50-500", "use_case": "Large datasets, high concurrency, multiple replicas"}'::jsonb
    ),
    (
        'enterprise_plus_max',
        'Enterprise+ Max',
        16, 64, 2000,
        1299.00, 14030.00,
        'Maximum resources for enterprise workloads',
        '{"recommended_users": "500+", "use_case": "Multi-region HA, maximum performance, large teams"}'::jsonb
    )
ON CONFLICT (id) DO UPDATE SET
    monthly_price_eur = EXCLUDED.monthly_price_eur,
    annual_price_eur = EXCLUDED.annual_price_eur,
    features = EXCLUDED.features;

-- ============================================================================
-- ADDON PRICING TABLE
-- ============================================================================
-- Defines addon pricing for Enterprise+ tier

CREATE TABLE IF NOT EXISTS _vaultbrix.enterprise_addons (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    unit TEXT NOT NULL,  -- 'per_month', 'per_gb', 'per_region', etc.
    price_eur DECIMAL(10,2) NOT NULL,
    available BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert addon definitions
INSERT INTO _vaultbrix.enterprise_addons (id, name, unit, price_eur, description)
VALUES
    ('additional_region', 'Additional Region', 'per_month', 200.00, 'Cross-region replication and failover (e.g., de-fra-1)'),
    ('additional_storage', 'Additional Storage', 'per_gb_month', 0.15, 'NVMe storage above base tier allocation'),
    ('additional_replica', 'Read Replica', 'per_month', 99.00, 'Additional PostgreSQL read replica'),
    ('hipaa_baa', 'HIPAA BAA', 'per_month', 200.00, 'HIPAA Business Associate Agreement and compliance docs'),
    ('soc2_attestation', 'SOC 2 Attestation Letter', 'one_time', 500.00, 'Customer-specific SOC 2 attestation letter'),
    ('custom_domain_ssl', 'Custom Domain SSL', 'per_month', 0.00, 'Included - auto-provisioned TLS certificates'),
    ('dedicated_ip', 'Dedicated IP Address', 'per_month', 10.00, 'Static dedicated IPv4 address'),
    ('professional_services', 'Professional Services', 'per_hour', 175.00, 'Custom integrations, migrations, training')
ON CONFLICT (id) DO UPDATE SET
    price_eur = EXCLUDED.price_eur;

-- ============================================================================
-- INSTANCE ADDONS JUNCTION TABLE
-- ============================================================================
-- Tracks which addons are applied to which instances

CREATE TABLE IF NOT EXISTS _vaultbrix.dedicated_instance_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID NOT NULL REFERENCES _vaultbrix.dedicated_instances(id) ON DELETE CASCADE,
    addon_id TEXT NOT NULL REFERENCES _vaultbrix.enterprise_addons(id),
    quantity INTEGER DEFAULT 1,
    custom_price_eur DECIMAL(10,2),  -- Override default pricing if negotiated
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(instance_id, addon_id)
);

CREATE INDEX idx_dedicated_instance_addons_instance ON _vaultbrix.dedicated_instance_addons(instance_id);

-- ============================================================================
-- UPDATED_AT TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION _vaultbrix.update_dedicated_instance_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_dedicated_instances_updated_at
    BEFORE UPDATE ON _vaultbrix.dedicated_instances
    FOR EACH ROW
    EXECUTE FUNCTION _vaultbrix.update_dedicated_instance_timestamp();

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Calculate total monthly cost for an instance
CREATE OR REPLACE FUNCTION _vaultbrix.calculate_instance_monthly_cost(instance_id UUID)
RETURNS DECIMAL(10,2) AS $$
DECLARE
    base_cost DECIMAL(10,2);
    addons_cost DECIMAL(10,2);
BEGIN
    -- Get base cost from instance
    SELECT monthly_base_cost INTO base_cost
    FROM _vaultbrix.dedicated_instances
    WHERE id = instance_id;

    -- Calculate addons cost
    SELECT COALESCE(SUM(
        CASE
            WHEN dia.custom_price_eur IS NOT NULL THEN dia.custom_price_eur * dia.quantity
            ELSE ea.price_eur * dia.quantity
        END
    ), 0) INTO addons_cost
    FROM _vaultbrix.dedicated_instance_addons dia
    JOIN _vaultbrix.enterprise_addons ea ON dia.addon_id = ea.id
    WHERE dia.instance_id = instance_id;

    RETURN base_cost + addons_cost;
END;
$$ LANGUAGE plpgsql;

-- Log instance event
CREATE OR REPLACE FUNCTION _vaultbrix.log_instance_event(
    p_instance_id UUID,
    p_event_type TEXT,
    p_event_data JSONB DEFAULT '{}'::jsonb,
    p_performed_by TEXT DEFAULT NULL,
    p_ip_address INET DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    event_id UUID;
BEGIN
    INSERT INTO _vaultbrix.dedicated_instance_events (
        instance_id, event_type, event_data, performed_by, ip_address
    ) VALUES (
        p_instance_id, p_event_type, p_event_data, p_performed_by, p_ip_address
    ) RETURNING id INTO event_id;

    RETURN event_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE _vaultbrix.dedicated_instances IS 'Enterprise+ dedicated VPS instances with full isolation';
COMMENT ON TABLE _vaultbrix.dedicated_instance_events IS 'Audit log for dedicated instance lifecycle events';
COMMENT ON TABLE _vaultbrix.vps_tiers IS 'Available VPS tier specifications and pricing';
COMMENT ON TABLE _vaultbrix.enterprise_addons IS 'Available addons for Enterprise+ tier';
COMMENT ON TABLE _vaultbrix.dedicated_instance_addons IS 'Addons applied to dedicated instances';

COMMENT ON COLUMN _vaultbrix.dedicated_instances.vps_tier IS 'VPS tier: starter, standard, performance, high_memory, enterprise';
COMMENT ON COLUMN _vaultbrix.dedicated_instances.status IS 'Instance lifecycle status';
COMMENT ON COLUMN _vaultbrix.dedicated_instances.byok_enabled IS 'Bring Your Own Key encryption enabled';
COMMENT ON COLUMN _vaultbrix.dedicated_instances.compliance_requirements IS 'Array of compliance standards: GDPR, LPD, SOC2, HIPAA';
