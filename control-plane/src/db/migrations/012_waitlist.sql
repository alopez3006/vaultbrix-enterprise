-- Migration: Create waitlist table for feature signups
-- Description: Stores email signups for features like Discord community

-- Create waitlist table
CREATE TABLE IF NOT EXISTS _vaultbrix.waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  feature TEXT NOT NULL, -- 'discord', 'beta', 'enterprise', etc.
  source TEXT, -- 'docs', 'support', 'landing', etc.
  created_at TIMESTAMPTZ DEFAULT now(),
  notified_at TIMESTAMPTZ, -- When we sent the feature launch notification
  UNIQUE(email, feature)
);

-- Create index for querying by feature
CREATE INDEX IF NOT EXISTS idx_waitlist_feature ON _vaultbrix.waitlist(feature);
CREATE INDEX IF NOT EXISTS idx_waitlist_created ON _vaultbrix.waitlist(created_at DESC);

-- Add comments
COMMENT ON TABLE _vaultbrix.waitlist IS 'Email signups for feature waitlists';
COMMENT ON COLUMN _vaultbrix.waitlist.feature IS 'Feature identifier: discord, beta, enterprise, etc.';
COMMENT ON COLUMN _vaultbrix.waitlist.source IS 'Page where user signed up from';
COMMENT ON COLUMN _vaultbrix.waitlist.notified_at IS 'When feature launch notification was sent';
