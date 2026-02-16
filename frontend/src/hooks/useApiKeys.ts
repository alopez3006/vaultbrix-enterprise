"use client";

import { useState, useCallback } from 'react';
import { api, APIError } from '@/lib/api';
import type {
  ApiKey,
  ApiKeyWithSecret,
  ApiKeyScope,
  ApiKeyRole,
  ApiKeyEnvironment,
  ApiKeyAuditEntry,
  ApiKeyUsageStats,
} from '@/lib/api';

export interface CreateApiKeyInput {
  name: string;
  scopes?: ApiKeyScope[];
  role?: ApiKeyRole;
  environment?: ApiKeyEnvironment;
  expiresAt?: string;
  description?: string;
  projectAccess?: string[];
}

export interface UpdateApiKeyInput {
  name?: string;
  scopes?: ApiKeyScope[];
  description?: string;
  expiresAt?: string | null;
  projectAccess?: string[];
}

/**
 * Hook for managing MCP API keys.
 * Provides CRUD operations, rotation, and audit log access.
 */
export function useApiKeys() {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [selectedKey, setSelectedKey] = useState<ApiKey | null>(null);
  const [newKey, setNewKey] = useState<ApiKeyWithSecret | null>(null);
  const [auditLog, setAuditLog] = useState<ApiKeyAuditEntry[]>([]);
  const [usageStats, setUsageStats] = useState<ApiKeyUsageStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetch all API keys for the current tenant.
   */
  const fetchApiKeys = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      setApiKeys([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.apiKeys.list();
      setApiKeys(result.apiKeys || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load API keys');
      setApiKeys([]);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Get a single API key by ID.
   */
  const getApiKey = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.apiKeys.get(id);
      setSelectedKey(result.apiKey);
      return result.apiKey;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load API key');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Create a new API key.
   * IMPORTANT: The full key is only returned once on creation.
   * Store or display it immediately as it cannot be retrieved later.
   */
  const createApiKey = useCallback(async (data: CreateApiKeyInput) => {
    setLoading(true);
    setError(null);
    setNewKey(null);
    try {
      const result = await api.apiKeys.create(data);
      // Add to local state (without the full key for security)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { key: _secretKey, ...keyWithoutSecret } = result.apiKey;
      setApiKeys((prev) => [keyWithoutSecret as ApiKey, ...prev]);
      // Store the full key separately for one-time display
      setNewKey(result.apiKey);
      return result.apiKey;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to create API key');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Update an existing API key.
   */
  const updateApiKey = useCallback(async (id: string, data: UpdateApiKeyInput) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.apiKeys.update(id, data);
      setApiKeys((prev) =>
        prev.map((k) => (k.id === id ? result.apiKey : k))
      );
      if (selectedKey?.id === id) {
        setSelectedKey(result.apiKey);
      }
      return result.apiKey;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update API key');
      return null;
    } finally {
      setLoading(false);
    }
  }, [selectedKey?.id]);

  /**
   * Revoke an API key.
   */
  const revokeApiKey = useCallback(async (id: string, reason?: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.apiKeys.revoke(id, reason);
      // Update local state to show revoked status
      setApiKeys((prev) =>
        prev.map((k) =>
          k.id === id
            ? { ...k, status: 'revoked' as const, revokedAt: new Date().toISOString() }
            : k
        )
      );
      if (selectedKey?.id === id) {
        setSelectedKey((prev) =>
          prev ? { ...prev, status: 'revoked' as const, revokedAt: new Date().toISOString() } : null
        );
      }
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to revoke API key');
      return false;
    } finally {
      setLoading(false);
    }
  }, [selectedKey?.id]);

  /**
   * Rotate an API key (revoke old, create new with same settings).
   * IMPORTANT: The new full key is only returned once.
   */
  const rotateApiKey = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    setNewKey(null);
    try {
      const result = await api.apiKeys.rotate(id);
      // Replace in local state (without the full key for security)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { key: _secretKey, ...keyWithoutSecret } = result.apiKey;
      setApiKeys((prev) =>
        prev.map((k) => (k.id === id ? (keyWithoutSecret as ApiKey) : k))
      );
      // Store the full key for one-time display
      setNewKey(result.apiKey);
      return result.apiKey;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to rotate API key');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Fetch audit log for a specific API key.
   */
  const fetchAuditLog = useCallback(async (id: string, limit = 50, offset = 0) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.apiKeys.getAudit(id, limit, offset);
      setAuditLog(result.audit || []);
      return result.audit;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load audit log');
      setAuditLog([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Fetch monthly usage statistics.
   */
  const fetchUsageStats = useCallback(async () => {
    if (!api.hasTenant()) {
      setUsageStats(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.apiKeys.getMonthlyUsage();
      setUsageStats(result.usage);
      return result.usage;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load usage stats');
      setUsageStats(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Clear the newly created key from state.
   * Call this after the user has copied/saved the key.
   */
  const clearNewKey = useCallback(() => {
    setNewKey(null);
  }, []);

  /**
   * Clear any error state.
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    // State
    apiKeys,
    selectedKey,
    newKey,
    auditLog,
    usageStats,
    loading,
    error,
    // Actions
    fetchApiKeys,
    getApiKey,
    createApiKey,
    updateApiKey,
    revokeApiKey,
    rotateApiKey,
    fetchAuditLog,
    fetchUsageStats,
    clearNewKey,
    clearError,
  };
}

// Re-export types for convenience
export type { ApiKey, ApiKeyWithSecret, ApiKeyScope, ApiKeyRole, ApiKeyEnvironment, ApiKeyAuditEntry, ApiKeyUsageStats };
