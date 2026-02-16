"use client";

import { useState, useCallback, useEffect } from 'react';

/**
 * License tier types
 */
export type LicenseTier = 'starter' | 'pro' | 'enterprise';
export type LicenseType = 'trial' | 'annual' | 'perpetual';
export type LicenseStatus = 'active' | 'expired' | 'pending' | 'revoked' | 'suspended';

/**
 * License features available per tier
 */
export interface LicenseFeatures {
  core_platform: boolean;
  postgres_pgvector: boolean;
  supabase_api: boolean;
  email_support: boolean;
  support_sla_hours: number;
  updates_included: boolean;
  mcp_server: boolean;
  snipara_engine: boolean;
  claude_code_integration: boolean;
  cursor_integration: boolean;
  audit_logs: boolean;
  soc2_docs: boolean;
  gdpr_docs: boolean;
  lpd_docs: boolean;
  dedicated_csm: boolean;
  sla_guarantee: boolean;
  architecture_reviews: boolean;
  is_trial?: boolean;
  trial_days_remaining?: number;
}

/**
 * License information
 */
export interface License {
  valid: boolean;
  tier?: LicenseTier;
  license_type?: LicenseType;
  expires_at?: string;
  maintenance_expires_at?: string;
  features?: LicenseFeatures;
  support?: {
    sla_hours: number;
    email: string;
  };
  grace_period?: boolean;
  grace_days_remaining?: number;
  error?: string;
  error_code?: string;
}

/**
 * Trial information
 */
export interface TrialInfo {
  is_trial: boolean;
  trial_started_at?: string;
  trial_expires_at?: string;
  days_remaining: number;
  features?: LicenseFeatures;
  status: 'active' | 'expired' | 'converted' | 'not_found';
  grace_period?: boolean;
  grace_days_remaining?: number;
}

/**
 * Pricing information
 */
export interface PricingInfo {
  currency: string;
  plans: {
    starter: PlanPricing;
    pro: PlanPricing;
    enterprise: PlanPricing;
  };
  trial: {
    days: number;
    features: string;
  };
}

interface PlanPricing {
  name: string;
  annual: { price: number; per_month: number };
  perpetual: { price: number; maintenance_yearly: number };
  features: LicenseFeatures;
}

// Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.vaultbrix.com';
const INSTANCE_ID_KEY = 'vaultbrix_instance_id';
const LICENSE_KEY_KEY = 'vaultbrix_license_key';
const LICENSE_CACHE_KEY = 'vaultbrix_license_cache';
const CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Generate a unique instance ID for this self-hosted installation
 */
function generateInstanceId(): string {
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const random = crypto.randomUUID();
  return `${hostname.replace(/\./g, '-')}-${random.substring(0, 8)}`;
}

/**
 * Get or create the instance ID
 */
function getOrCreateInstanceId(): string {
  if (typeof window === 'undefined') return '';

  let instanceId = localStorage.getItem(INSTANCE_ID_KEY);
  if (!instanceId) {
    instanceId = generateInstanceId();
    localStorage.setItem(INSTANCE_ID_KEY, instanceId);
  }
  return instanceId;
}

/**
 * Hook for managing self-hosted licenses.
 * Provides license validation, activation, trial management, and feature gating.
 */
export function useLicense() {
  const [license, setLicense] = useState<License | null>(null);
  const [trial, setTrial] = useState<TrialInfo | null>(null);
  const [pricing, setPricing] = useState<PricingInfo | null>(null);
  const [licenseKey, setLicenseKey] = useState<string>('');
  const [instanceId, setInstanceId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize instance ID on mount
  useEffect(() => {
    const id = getOrCreateInstanceId();
    setInstanceId(id);

    // Load stored license key
    const storedKey = localStorage.getItem(LICENSE_KEY_KEY);
    if (storedKey) {
      setLicenseKey(storedKey);
    }
  }, []);

  /**
   * Validate a license key
   */
  const validateLicense = useCallback(async (key?: string): Promise<License | null> => {
    const keyToValidate = key || licenseKey;
    if (!keyToValidate || !instanceId) {
      setError('License key and instance ID are required');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/licenses/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          license_key: keyToValidate,
          instance_id: instanceId,
        }),
      });

      const data = await response.json();

      if (data.valid) {
        setLicense(data);
        // Cache the result
        localStorage.setItem(LICENSE_CACHE_KEY, JSON.stringify({
          license: data,
          timestamp: Date.now(),
        }));
        return data;
      } else {
        setError(data.error || 'License validation failed');
        setLicense({ valid: false, error: data.error, error_code: data.error_code });
        return null;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to validate license';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [licenseKey, instanceId]);

  /**
   * Activate a license key on this instance
   */
  const activateLicense = useCallback(async (key: string): Promise<boolean> => {
    if (!instanceId) {
      setError('Instance ID is required');
      return false;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/licenses/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          license_key: key,
          instance_id: instanceId,
          hostname: typeof window !== 'undefined' ? window.location.hostname : undefined,
        }),
      });

      const data = await response.json();

      if (data.valid && data.activated) {
        setLicense(data);
        setLicenseKey(key);
        localStorage.setItem(LICENSE_KEY_KEY, key);
        localStorage.setItem(LICENSE_CACHE_KEY, JSON.stringify({
          license: data,
          timestamp: Date.now(),
        }));
        return true;
      } else {
        setError(data.error || 'License activation failed');
        return false;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to activate license';
      setError(message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [instanceId]);

  /**
   * Check or start trial for this instance
   */
  const checkTrial = useCallback(async (): Promise<TrialInfo | null> => {
    if (!instanceId) {
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/licenses/trial/${instanceId}`);
      const data = await response.json();

      setTrial(data);
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to check trial status';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [instanceId]);

  /**
   * Start a new trial
   */
  const startTrial = useCallback(async (contactEmail?: string, companyName?: string): Promise<TrialInfo | null> => {
    if (!instanceId) {
      setError('Instance ID is required');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/licenses/trial/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instance_id: instanceId,
          hostname: typeof window !== 'undefined' ? window.location.hostname : undefined,
          contact_email: contactEmail,
          company_name: companyName,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setTrial(data.trial);
        return data.trial;
      } else {
        setError(data.error || 'Failed to start trial');
        return null;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start trial';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [instanceId]);

  /**
   * Get pricing information
   */
  const fetchPricing = useCallback(async (): Promise<PricingInfo | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/licenses/pricing`);
      const data = await response.json();

      if (data.success) {
        setPricing(data);
        return data;
      }
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch pricing';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Load cached license if available and valid
   */
  const loadCachedLicense = useCallback(() => {
    if (typeof window === 'undefined') return null;

    const cached = localStorage.getItem(LICENSE_CACHE_KEY);
    if (!cached) return null;

    try {
      const { license: cachedLicense, timestamp } = JSON.parse(cached);
      // Check if cache is still valid (24 hours)
      if (Date.now() - timestamp < CACHE_DURATION_MS && cachedLicense?.valid) {
        setLicense(cachedLicense);
        return cachedLicense;
      }
    } catch {
      // Invalid cache, ignore
    }
    return null;
  }, []);

  /**
   * Check if a specific feature is enabled
   */
  const hasFeature = useCallback((feature: keyof LicenseFeatures): boolean => {
    if (trial?.is_trial && trial.status === 'active' && trial.features) {
      return !!trial.features[feature];
    }
    if (license?.valid && license.features) {
      return !!license.features[feature];
    }
    return false;
  }, [license, trial]);

  /**
   * Get current license status
   */
  const getStatus = useCallback((): LicenseStatus | 'trial' | 'none' => {
    if (trial?.is_trial && trial.status === 'active') {
      return 'trial';
    }
    if (license?.valid) {
      return 'active';
    }
    if (license?.error_code === 'EXPIRED') {
      return 'expired';
    }
    if (license?.error_code === 'REVOKED') {
      return 'revoked';
    }
    return 'none';
  }, [license, trial]);

  /**
   * Clear stored license
   */
  const clearLicense = useCallback(() => {
    setLicense(null);
    setLicenseKey('');
    localStorage.removeItem(LICENSE_KEY_KEY);
    localStorage.removeItem(LICENSE_CACHE_KEY);
  }, []);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    // State
    license,
    trial,
    pricing,
    licenseKey,
    instanceId,
    loading,
    error,
    // Status helpers
    hasFeature,
    getStatus,
    // Actions
    validateLicense,
    activateLicense,
    checkTrial,
    startTrial,
    fetchPricing,
    loadCachedLicense,
    setLicenseKey,
    clearLicense,
    clearError,
  };
}

// Export types
export type { License as LicenseInfo };
