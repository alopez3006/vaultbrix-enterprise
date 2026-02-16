-- Migration: 008_fix_missing_plans
-- Description: Ensure all existing tenants have a plan set (defaults to 'free')
-- This fixes any tenants that might have been created before the plan column was properly enforced

-- Update any tenants with NULL plan to 'free'
UPDATE _vaultbrix.tenants
SET plan = 'free'
WHERE plan IS NULL;

-- Update any tenants with empty string plan to 'free'
UPDATE _vaultbrix.tenants
SET plan = 'free'
WHERE plan = '';

-- Ensure subscription_status defaults to 'active' for free plans without Stripe
UPDATE _vaultbrix.tenants
SET subscription_status = 'active'
WHERE plan = 'free'
  AND stripe_subscription_id IS NULL
  AND subscription_status IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN _vaultbrix.tenants.plan IS 'Pricing plan: free (default), starter, pro, business. All new accounts start on free.';
