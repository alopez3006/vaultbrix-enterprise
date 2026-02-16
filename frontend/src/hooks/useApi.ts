"use client";

import { useState, useCallback } from 'react';
import { api, APIError } from '@/lib/api';
import type {
  User,
  Bucket,
  EdgeFunction,
  Table,
  AuthProvider,
  SecuritySettings,
  DatabaseMigration,
  SourceAnalysis,
  MigrationLog,
  MigrationProvider,
  // SOC 2 Compliance Types
  SecurityAlert,
  AlertSeverity,
  AlertType,
  AlertStats,
  AuditLogEntry,
  SOC2SecurityEventType,
  SOC2EventCategory,
  RiskLevel,
  AuditLogStats,
  LoginAttempt,
  AccessReviewCampaign,
  AccessReviewItem,
  ReviewDecision,
  OrphanAccount,
  OverPrivilegedUser,
  RecoveryTest,
  RecoveryTargets,
  RecoverySchedule,
  RecoveryTestType,
  ComplianceReport,
} from '@/lib/api';

// Generic hook for API calls with loading/error state
export function useApiCall<T, Args extends unknown[]>(
  apiCall: (...args: Args) => Promise<T>
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(async (...args: Args): Promise<T | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiCall(...args);
      setData(result);
      return result;
    } catch (err) {
      const message = err instanceof APIError ? err.message : 'An error occurred';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [apiCall]);

  return { data, loading, error, execute };
}

// Users hooks
export function useUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      setUsers([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.users.list();
      // Defensive null check - ensure users is always an array
      setUsers(result.users || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load users');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const inviteUser = useCallback(async (email: string, role: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.users.invite({ email, role });
      setUsers((prev) => [...prev, result.user]);
      return result.user;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to invite user');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateUser = useCallback(async (id: string, data: { role?: string; status?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.users.update(id, data);
      setUsers((prev) => prev.map((u) => (u.id === id ? result.user : u)));
      return result.user;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update user');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const removeUser = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.users.remove(id);
      setUsers((prev) => prev.filter((u) => u.id !== id));
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to remove user');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { users, loading, error, fetchUsers, inviteUser, updateUser, removeUser };
}

// Storage hooks
export function useStorage() {
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBuckets = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      setBuckets([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.storage.listBuckets();
      // Defensive null check - ensure buckets is always an array
      setBuckets(result.buckets || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load buckets');
      setBuckets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const createBucket = useCallback(async (data: {
    name: string;
    public?: boolean;
    fileSizeLimit?: number;
    allowedMimeTypes?: string[];
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.storage.createBucket(data);
      setBuckets((prev) => [...prev, result.bucket]);
      return result.bucket;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to create bucket');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateBucket = useCallback(async (id: string, data: {
    public?: boolean;
    fileSizeLimit?: number;
    allowedMimeTypes?: string[];
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.storage.updateBucket(id, data);
      setBuckets((prev) => prev.map((b) => (b.id === id ? result.bucket : b)));
      return result.bucket;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update bucket');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteBucket = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.storage.deleteBucket(id);
      setBuckets((prev) => prev.filter((b) => b.id !== id));
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete bucket');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { buckets, loading, error, fetchBuckets, createBucket, updateBucket, deleteBucket };
}

// Functions hooks
export function useFunctions() {
  const [functions, setFunctions] = useState<EdgeFunction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFunctions = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      setFunctions([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.functions.list();
      // Defensive null check - ensure functions is always an array
      setFunctions(result.functions || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load functions');
      setFunctions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const deployFunction = useCallback(async (data: {
    name: string;
    entrypoint?: string;
    verifyJwt?: boolean;
    files: { name: string; content: string }[];
    envVars?: Record<string, string>;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.functions.deploy(data);
      setFunctions((prev) => {
        const existing = prev.findIndex((f) => f.slug === result.function.slug);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = result.function;
          return updated;
        }
        return [...prev, result.function];
      });
      return result.function;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to deploy function');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateFunction = useCallback(async (id: string, data: { verifyJwt?: boolean; status?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.functions.update(id, data);
      setFunctions((prev) => prev.map((f) => (f.id === id ? result.function : f)));
      return result.function;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update function');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteFunction = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.functions.delete(id);
      setFunctions((prev) => prev.filter((f) => f.id !== id));
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete function');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const getLogs = useCallback(async (id: string, limit?: number) => {
    try {
      const result = await api.functions.getLogs(id, limit);
      return result.logs;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load logs');
      return [];
    }
  }, []);

  return { functions, loading, error, fetchFunctions, deployFunction, updateFunction, deleteFunction, getLogs };
}

// Database hooks
export function useDatabase() {
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTables = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      setTables([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.database.listTables();
      // Defensive null check - ensure tables is always an array
      setTables(result.tables || []);
    } catch (err) {
      // Set empty array on error to prevent undefined
      setTables([]);
      if (err instanceof APIError) {
        // Handle paused/inactive project specifically
        if (err.status === 403) {
          setError('Project is paused or inactive. Resume the project to access database.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Failed to load tables');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const createTable = useCallback(async (data: {
    name: string;
    columns: { name: string; type: string; nullable?: boolean; default?: string; primaryKey?: boolean }[];
    enableRls?: boolean;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.database.createTable(data);
      setTables((prev) => [...prev, result.table]);
      return result.table;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to create table');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteTable = useCallback(async (name: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.database.deleteTable(name);
      setTables((prev) => prev.filter((t) => t.name !== name));
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete table');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const getData = useCallback(async (tableName: string, options?: {
    limit?: number;
    offset?: number;
    orderBy?: string;
    orderDir?: string;
  }) => {
    try {
      const result = await api.database.getData(tableName, options);
      return result.data;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load data');
      return null;
    }
  }, []);

  const insertRow = useCallback(async (tableName: string, data: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.database.insertRow(tableName, data);
      return result.row;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to insert row');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateRow = useCallback(async (tableName: string, id: string, data: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.database.updateRow(tableName, id, data);
      return result.row;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update row');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteRow = useCallback(async (tableName: string, id: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.database.deleteRow(tableName, id);
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete row');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const executeQuery = useCallback(async (sql: string, params?: unknown[]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.database.query(sql, params);
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Query execution failed');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSchema = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      return false;
    }
    setLoading(true);
    setError(null);
    try {
      await api.database.refreshSchema();
      await fetchTables();
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to refresh schema');
      return false;
    } finally {
      setLoading(false);
    }
  }, [fetchTables]);

  return {
    tables,
    loading,
    error,
    fetchTables,
    createTable,
    deleteTable,
    getData,
    insertRow,
    updateRow,
    deleteRow,
    executeQuery,
    refreshSchema,
  };
}

// Project hooks
export function useProject(projectId: string) {
  const [project, setProject] = useState<{
    id: string;
    slug: string;
    name: string;
    status: 'active' | 'paused' | 'deleted';
    plan: string;
    region?: string;
    createdAt: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProject = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.projects.get(projectId);
      setProject(result.project);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load project');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const updateProject = useCallback(async (data: { name?: string; displayName?: string }) => {
    if (!projectId) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await api.projects.update(projectId, data);
      setProject(result.project);
      return result.project;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update project');
      return null;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const pauseProject = useCallback(async () => {
    if (!projectId) return false;
    setLoading(true);
    setError(null);
    try {
      const result = await api.projects.pause(projectId);
      setProject(result.project);
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to pause project');
      return false;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const resumeProject = useCallback(async () => {
    if (!projectId) return false;
    setLoading(true);
    setError(null);
    try {
      const result = await api.projects.resume(projectId);
      setProject(result.project);
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to resume project');
      return false;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const deleteProject = useCallback(async () => {
    if (!projectId) return false;
    setLoading(true);
    setError(null);
    try {
      await api.projects.delete(projectId);
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to delete project');
      return false;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  return {
    project,
    loading,
    error,
    fetchProject,
    updateProject,
    pauseProject,
    resumeProject,
    deleteProject,
  };
}

// Custom domains hooks
export interface CustomDomain {
  domain: string;
  status: 'pending' | 'verifying' | 'active' | 'failed';
  sslStatus?: 'pending' | 'active' | 'failed';
  dnsRecords?: { type: string; name: string; value: string }[];
  createdAt: string;
  verifiedAt?: string;
}

export function useDomains(projectId: string) {
  const [domains, setDomains] = useState<CustomDomain[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDomains = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.domains.list(projectId);
      // Defensive null check - ensure domains is always an array
      setDomains(result.domains || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load domains');
      // Set empty array on error to prevent undefined
      setDomains([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const addDomain = useCallback(async (domain: string) => {
    if (!projectId) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await api.domains.add(projectId, domain);
      setDomains((prev) => [...prev, result.domain]);
      return result.domain;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to add domain');
      return null;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const removeDomain = useCallback(async (domain: string) => {
    if (!projectId) return false;
    setLoading(true);
    setError(null);
    try {
      await api.domains.remove(projectId, domain);
      setDomains((prev) => prev.filter((d) => d.domain !== domain));
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to remove domain');
      return false;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const verifyDomain = useCallback(async (domain: string) => {
    if (!projectId) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await api.domains.verify(projectId, domain);
      if (result.verified) {
        setDomains((prev) =>
          prev.map((d) =>
            d.domain === domain ? { ...d, status: 'active' as const, verifiedAt: new Date().toISOString() } : d
          )
        );
      }
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to verify domain');
      return null;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  return {
    domains,
    loading,
    error,
    fetchDomains,
    addDomain,
    removeDomain,
    verifyDomain,
  };
}

// Auth settings hooks
export function useAuthSettings() {
  const [providers, setProviders] = useState<AuthProvider[]>([]);
  const [security, setSecurity] = useState<SecuritySettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    // Skip API call if no project is selected
    if (!api.hasTenant()) {
      setProviders([]);
      setSecurity(null);
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.auth.getSettings();
      // Defensive null check - ensure providers is always an array
      setProviders(result.providers || []);
      setSecurity(result.security || null);
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load auth settings');
      setProviders([]);
      setSecurity(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleProvider = useCallback(async (provider: string, enabled: boolean) => {
    setLoading(true);
    setError(null);
    try {
      await api.auth.toggleProvider(provider, enabled);
      setProviders((prev) =>
        prev.map((p) => (p.provider === provider ? { ...p, enabled } : p))
      );
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to toggle provider');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateProvider = useCallback(async (provider: string, config: Partial<AuthProvider>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.auth.updateProvider(provider, config);
      setProviders((prev) =>
        prev.map((p) => (p.provider === provider ? { ...p, ...result } : p))
      );
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update provider');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateSecurity = useCallback(async (settings: Partial<SecuritySettings>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.auth.updateSecurity(settings);
      setSecurity(result);
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update security settings');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    providers,
    security,
    loading,
    error,
    fetchSettings,
    toggleProvider,
    updateProvider,
    updateSecurity,
  };
}

// Billing hook
export function useBilling(tenantSlug: string | undefined) {
  const [plans, setPlans] = useState<Array<{ id: string; name: string; price: number; limits: Record<string, number | boolean> }>>([]);
  const [subscription, setSubscription] = useState<{ plan: string; status: string; currentPeriodEnd?: string } | null>(null);
  const [usage, setUsage] = useState<{ usage: Record<string, number>; limits: Record<string, number>; withinLimits: boolean; exceeded: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.billing.getPlans();
      setPlans(result.plans);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSubscription = useCallback(async () => {
    if (!tenantSlug) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.billing.getSubscription(tenantSlug);
      setSubscription(result.subscription);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load subscription');
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  const fetchUsage = useCallback(async () => {
    if (!tenantSlug) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.billing.getUsage(tenantSlug);
      setUsage(result);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load usage');
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  const upgradeToCheckout = useCallback(async (plan: string) => {
    if (!tenantSlug) return null;
    setLoading(true);
    setError(null);
    try {
      const successUrl = `${window.location.origin}/dashboard/billing?success=true`;
      const cancelUrl = `${window.location.origin}/dashboard/billing?canceled=true`;
      const result = await api.billing.createCheckout(tenantSlug, plan, successUrl, cancelUrl);
      // Redirect to Stripe checkout
      window.location.href = result.checkoutUrl;
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to create checkout');
      return null;
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  const openBillingPortal = useCallback(async () => {
    if (!tenantSlug) return;
    setLoading(true);
    setError(null);
    try {
      const returnUrl = `${window.location.origin}/dashboard/billing`;
      const result = await api.billing.createPortal(tenantSlug, returnUrl);
      // Redirect to Stripe portal
      window.location.href = result.portalUrl;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to open billing portal');
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  return {
    plans,
    subscription,
    usage,
    loading,
    error,
    fetchPlans,
    fetchSubscription,
    fetchUsage,
    upgradeToCheckout,
    openBillingPortal,
  };
}

// Enhanced error type for migrations with guidance
export interface MigrationError {
  message: string;
  details?: string;
  solution?: string;
  hint?: string;
  cause?: string;
  example?: string;
  docs?: string;
  vaultbrixIp?: string;
}

// Database Migrations hook (import from other providers)
export function useMigrations(projectId: string | undefined) {
  const [migrations, setMigrations] = useState<DatabaseMigration[]>([]);
  const [currentMigration, setCurrentMigration] = useState<DatabaseMigration | null>(null);
  const [analysis, setAnalysis] = useState<SourceAnalysis | null>(null);
  const [logs, setLogs] = useState<MigrationLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<MigrationError | null>(null);

  const fetchMigrations = useCallback(async () => {
    if (!projectId || !api.hasTenant()) {
      setMigrations([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.migrations.list(projectId);
      // Defensive null check - ensure migrations is always an array
      setMigrations(result.migrations || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load migrations');
      // Set empty array on error to prevent undefined
      setMigrations([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const analyzeSource = useCallback(async (provider: MigrationProvider, connectionString: string) => {
    if (!projectId) return null;
    setAnalyzing(true);
    setError(null);
    setErrorDetails(null);
    setAnalysis(null);
    try {
      const result = await api.migrations.analyze(projectId, {
        provider,
        connection_string: connectionString,
      });
      setAnalysis(result.analysis);
      return result;
    } catch (err) {
      if (err instanceof APIError) {
        setError(err.message);
        setErrorDetails({
          message: err.message,
          details: err.details,
          solution: err.solution,
          hint: err.hint,
          cause: err.cause,
          example: err.example,
          docs: err.docs,
          vaultbrixIp: err.vaultbrixIp,
        });
      } else {
        setError('Failed to analyze source database');
        setErrorDetails(null);
      }
      return null;
    } finally {
      setAnalyzing(false);
    }
  }, [projectId]);

  const startMigration = useCallback(async (
    provider: MigrationProvider,
    connectionString: string,
    options?: {
      include_auth?: boolean;
      include_storage?: boolean;
      include_rls?: boolean;
      tables?: string[];
      exclude_tables?: string[];
    }
  ) => {
    if (!projectId) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await api.migrations.start(projectId, {
        provider,
        connection_string: connectionString,
        options,
      });
      setCurrentMigration(result.migration);
      setMigrations((prev) => [result.migration, ...prev]);
      return result.migration;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to start migration');
      return null;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const getMigration = useCallback(async (migrationId: string) => {
    if (!projectId) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await api.migrations.get(projectId, migrationId);
      setCurrentMigration(result.migration);
      return result.migration;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load migration');
      return null;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const getMigrationLogs = useCallback(async (migrationId: string, limit?: number) => {
    if (!projectId) return [];
    try {
      const result = await api.migrations.getLogs(projectId, migrationId, limit);
      setLogs(result.logs);
      return result.logs;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load migration logs');
      return [];
    }
  }, [projectId]);

  const cancelMigration = useCallback(async (migrationId: string) => {
    if (!projectId) return false;
    setLoading(true);
    setError(null);
    try {
      await api.migrations.cancel(projectId, migrationId);
      // Update local state
      setMigrations((prev) =>
        prev.map((m) => (m.id === migrationId ? { ...m, status: 'cancelled' as const } : m))
      );
      if (currentMigration?.id === migrationId) {
        setCurrentMigration((prev) => prev ? { ...prev, status: 'cancelled' } : null);
      }
      return true;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to cancel migration');
      return false;
    } finally {
      setLoading(false);
    }
  }, [projectId, currentMigration?.id]);

  const clearAnalysis = useCallback(() => {
    setAnalysis(null);
    setError(null);
    setErrorDetails(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setErrorDetails(null);
  }, []);

  return {
    migrations,
    currentMigration,
    analysis,
    logs,
    loading,
    analyzing,
    error,
    errorDetails,
    fetchMigrations,
    analyzeSource,
    startMigration,
    getMigration,
    getMigrationLogs,
    cancelMigration,
    clearAnalysis,
    clearError,
  };
}

// =============================================================================
// SOC 2 COMPLIANCE HOOKS
// =============================================================================

// Security Monitoring Hook (CC7.2)
export interface SecurityOverview {
  alerts: {
    open: number;
    acknowledged: number;
    bySeverity: Record<AlertSeverity, number>;
    averageResolutionHours: number;
  };
  auditLogs: {
    last24Hours: number;
    byCategory: Record<SOC2EventCategory, number>;
    byRiskLevel: Record<RiskLevel, number>;
  };
  criticalAlerts: SecurityAlert[];
  criticalEvents: AuditLogEntry[];
}

export function useSecurity() {
  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [alertStats, setAlertStats] = useState<AlertStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditStats, setAuditStats] = useState<AuditLogStats | null>(null);
  const [loginHistory, setLoginHistory] = useState<LoginAttempt[]>([]);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    if (!api.hasTenant()) {
      setOverview(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.security.getOverview();
      setOverview(result.overview);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load security overview');
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAlerts = useCallback(async (filters?: { severity?: AlertSeverity; type?: AlertType }) => {
    if (!api.hasTenant()) {
      setAlerts([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.security.getAlerts(filters);
      setAlerts(result.alerts || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load alerts');
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAlertStats = useCallback(async (days = 30) => {
    if (!api.hasTenant()) {
      setAlertStats(null);
      return;
    }
    try {
      const result = await api.security.getAlertStats(days);
      setAlertStats(result.stats);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load alert stats');
    }
  }, []);

  const acknowledgeAlert = useCallback(async (alertId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.security.acknowledgeAlert(alertId);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? result.alert : a)));
      return result.alert;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to acknowledge alert');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const resolveAlert = useCallback(async (
    alertId: string,
    data: { status: 'resolved' | 'false_positive'; notes?: string }
  ) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.security.resolveAlert(alertId, data);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? result.alert : a)));
      return result.alert;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to resolve alert');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async (filters?: {
    eventType?: SOC2SecurityEventType;
    category?: SOC2EventCategory;
    riskLevel?: RiskLevel;
    userId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) => {
    if (!api.hasTenant()) {
      setAuditLogs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.security.getAuditLogs(filters);
      setAuditLogs(result.entries || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load audit logs');
      setAuditLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAuditStats = useCallback(async (hours = 24) => {
    if (!api.hasTenant()) {
      setAuditStats(null);
      return;
    }
    try {
      const result = await api.security.getAuditLogStats(hours);
      setAuditStats(result.stats);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load audit stats');
    }
  }, []);

  const fetchLoginHistory = useCallback(async (limit = 50) => {
    if (!api.hasTenant()) {
      setLoginHistory([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.security.getLoginHistory(limit);
      setLoginHistory(result.history || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load login history');
      setLoginHistory([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchFeatureFlags = useCallback(async () => {
    if (!api.hasTenant()) {
      setFeatureFlags({});
      return;
    }
    try {
      const result = await api.security.getFeatureFlags();
      setFeatureFlags(result.features || {});
    } catch (err) {
      // Non-critical, don't show error
      setFeatureFlags({});
    }
  }, []);

  // Helper to check if a feature is available
  const hasFeature = useCallback((feature: string) => {
    return featureFlags[feature] === true;
  }, [featureFlags]);

  return {
    overview,
    alerts,
    alertStats,
    auditLogs,
    auditStats,
    loginHistory,
    featureFlags,
    loading,
    error,
    fetchOverview,
    fetchAlerts,
    fetchAlertStats,
    acknowledgeAlert,
    resolveAlert,
    fetchAuditLogs,
    fetchAuditStats,
    fetchLoginHistory,
    fetchFeatureFlags,
    hasFeature,
  };
}

// Access Reviews Hook (CC6.3)
export function useAccessReviews() {
  const [campaigns, setCampaigns] = useState<AccessReviewCampaign[]>([]);
  const [currentCampaign, setCurrentCampaign] = useState<AccessReviewCampaign | null>(null);
  const [reviewItems, setReviewItems] = useState<AccessReviewItem[]>([]);
  const [orphanAccounts, setOrphanAccounts] = useState<OrphanAccount[]>([]);
  const [overPrivileged, setOverPrivileged] = useState<OverPrivilegedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCampaigns = useCallback(async () => {
    if (!api.hasTenant()) {
      setCampaigns([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.getCampaigns();
      setCampaigns(result.campaigns || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load campaigns');
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const getCampaign = useCallback(async (campaignId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.getCampaign(campaignId);
      setCurrentCampaign(result.campaign);
      return result.campaign;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load campaign');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const createCampaign = useCallback(async (data: {
    name: string;
    description?: string;
    dueDate: string;
    autoPopulate?: boolean;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.createCampaign(data);
      setCampaigns((prev) => [result.campaign, ...prev]);
      return result.campaign;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to create campaign');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const startCampaign = useCallback(async (campaignId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.startCampaign(campaignId);
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? result.campaign : c))
      );
      if (currentCampaign?.id === campaignId) {
        setCurrentCampaign(result.campaign);
      }
      return result.campaign;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to start campaign');
      return null;
    } finally {
      setLoading(false);
    }
  }, [currentCampaign?.id]);

  const completeCampaign = useCallback(async (campaignId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.completeCampaign(campaignId);
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? result.campaign : c))
      );
      if (currentCampaign?.id === campaignId) {
        setCurrentCampaign(result.campaign);
      }
      return result;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to complete campaign');
      return null;
    } finally {
      setLoading(false);
    }
  }, [currentCampaign?.id]);

  const fetchCampaignItems = useCallback(async (campaignId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.getCampaignItems(campaignId);
      setReviewItems(result.items || []);
      return result.items;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load review items');
      setReviewItems([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const submitDecision = useCallback(async (
    itemId: string,
    data: { decision: ReviewDecision; notes?: string }
  ) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.submitDecision(itemId, data);
      setReviewItems((prev) =>
        prev.map((item) => (item.id === itemId ? result.item : item))
      );
      return result.item;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to submit decision');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchOrphanAccounts = useCallback(async () => {
    if (!api.hasTenant()) {
      setOrphanAccounts([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.getOrphanAccounts();
      setOrphanAccounts(result.accounts || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load orphan accounts');
      setOrphanAccounts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchOverPrivileged = useCallback(async () => {
    if (!api.hasTenant()) {
      setOverPrivileged([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.accessReviews.getOverPrivilegedUsers();
      setOverPrivileged(result.users || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load over-privileged users');
      setOverPrivileged([]);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    campaigns,
    currentCampaign,
    reviewItems,
    orphanAccounts,
    overPrivileged,
    loading,
    error,
    fetchCampaigns,
    getCampaign,
    createCampaign,
    startCampaign,
    completeCampaign,
    fetchCampaignItems,
    submitDecision,
    fetchOrphanAccounts,
    fetchOverPrivileged,
  };
}

// Recovery Testing Hook (A1.2)
export function useRecoveryTesting() {
  const [targets, setTargets] = useState<RecoveryTargets | null>(null);
  const [tests, setTests] = useState<RecoveryTest[]>([]);
  const [latestTest, setLatestTest] = useState<RecoveryTest | null>(null);
  const [schedule, setSchedule] = useState<RecoverySchedule | null>(null);
  const [complianceReport, setComplianceReport] = useState<ComplianceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTargets = useCallback(async () => {
    if (!api.hasTenant()) {
      setTargets(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.recoveryTesting.getTargets();
      setTargets(result.targets);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load recovery targets');
      setTargets(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLatestTest = useCallback(async () => {
    if (!api.hasTenant()) {
      setLatestTest(null);
      return;
    }
    try {
      const result = await api.recoveryTesting.getLatestTest();
      setLatestTest(result.test);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load latest test');
    }
  }, []);

  const fetchTests = useCallback(async (limit = 10) => {
    if (!api.hasTenant()) {
      setTests([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.recoveryTesting.getTests(limit);
      setTests(result.tests || []);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load tests');
      setTests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const startTest = useCallback(async (data: { testType: RecoveryTestType; backupId?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.recoveryTesting.startTest(data);
      setTests((prev) => [result.test, ...prev]);
      setLatestTest(result.test);
      return result.test;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to start test');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSchedule = useCallback(async () => {
    if (!api.hasTenant()) {
      setSchedule(null);
      return;
    }
    try {
      const result = await api.recoveryTesting.getSchedule();
      setSchedule(result.schedule);
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load schedule');
    }
  }, []);

  const updateSchedule = useCallback(async (data: {
    frequency: 'weekly' | 'monthly' | 'quarterly';
    enabled: boolean;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.recoveryTesting.updateSchedule(data);
      setSchedule(result.schedule);
      return result.schedule;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to update schedule');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchComplianceReport = useCallback(async (startDate?: string, endDate?: string) => {
    if (!api.hasTenant()) {
      setComplianceReport(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.recoveryTesting.getComplianceReport(startDate, endDate);
      setComplianceReport(result.report);
      return result.report;
    } catch (err) {
      setError(err instanceof APIError ? err.message : 'Failed to load compliance report');
      setComplianceReport(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    targets,
    tests,
    latestTest,
    schedule,
    complianceReport,
    loading,
    error,
    fetchTargets,
    fetchLatestTest,
    fetchTests,
    startTest,
    fetchSchedule,
    updateSchedule,
    fetchComplianceReport,
  };
}
