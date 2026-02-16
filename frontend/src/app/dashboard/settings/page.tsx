"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CustomDomainCard } from "@/components/domains/CustomDomainCard";
import { ApiKeyManager } from "@/components/api-keys/ApiKeyManager";
import { useProject as useApiProject } from "@/hooks/useApi";
import { useProject as useProjectContext } from "@/contexts/ProjectContext";
import { api } from "@/lib/api";

// Icons
const CheckIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <polyline points="20,6 9,17 4,12" />
  </svg>
);

const EyeIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

const LoaderIcon = () => (
  <svg className="h-4 w-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" strokeWidth="4" strokeDasharray="32" strokeDashoffset="12" />
  </svg>
);

const AlertTriangleIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";

// Supabase API keys from environment (instance-wide keys)
const ANON_KEY = process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

interface ApiKey {
  name: string;
  key: string;
  description: string;
  created: string;
  secret?: boolean;
}

interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  passwordAvailable?: boolean; // true if password was revealed, false if not stored
  poolerEnabled: boolean;
  poolerPort?: number;
  projectSlug?: string;
  schemaName?: string;
  connectionString?: string;
  poolerString?: string;
  connectionStringTemplate?: string;
  poolerStringTemplate?: string;
}

interface EmailPreferences {
  project_created: boolean;
  project_deleted: boolean;
  backup_completed: boolean;
  plan_upgraded: boolean;
  usage_alerts: boolean;
}

interface ConnectionInfo {
  supabase: {
    url: string;
    anonKey: string;
    restUrl: string;
    realtimeUrl: string;
    authUrl: string;
    storageUrl: string;
    functionsUrl: string;
  };
  database: {
    host: string;
    port: number;
    database: string;
    user: string;
    schema: string;
    connectionString: string;
  };
  envTemplate: {
    NEXT_PUBLIC_SUPABASE_URL: string;
    NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
    DATABASE_URL: string;
    DIRECT_URL: string;
  };
}

const DEFAULT_EMAIL_PREFS: EmailPreferences = {
  project_created: true,
  project_deleted: true,
  backup_completed: true,
  plan_upgraded: true,
  usage_alerts: true,
};

export default function SettingsPage() {
  // Get current project from context
  const { currentProject } = useProjectContext();
  const projectId = currentProject?.id || "";
  // X-Tenant-ID must be the slug, not UUID
  const tenantSlug = currentProject?.slug || currentProject?.name || "";

  // Project state
  const { project, loading: projectLoading, error: projectError, fetchProject, updateProject, pauseProject, resumeProject, deleteProject } = useApiProject(projectId);

  // Local state for form
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // API keys state
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [keysLoading, setKeysLoading] = useState(true);

  // Database config state
  const [dbConfig, setDbConfig] = useState<DatabaseConfig | null>(null);
  const [showConnectionString, setShowConnectionString] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordNotAvailable, setPasswordNotAvailable] = useState(false);
  const [rotateDialogOpen, setRotateDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);

  // Danger zone dialogs
  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Copy state
  const [copied, setCopied] = useState<string | null>(null);

  // Email preferences state
  const [emailPrefs, setEmailPrefs] = useState<EmailPreferences>(DEFAULT_EMAIL_PREFS);
  const [emailPrefsLoading, setEmailPrefsLoading] = useState(true);
  const [emailPrefsSaving, setEmailPrefsSaving] = useState(false);

  // Connection info state (tenant-specific Supabase URLs)
  const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo | null>(null);
  const [connectionLoading, setConnectionLoading] = useState(true);

  // Memoized fetch functions
  const fetchApiKeys = useCallback(async () => {
    if (!projectId) return;
    setKeysLoading(true);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/projects/${projectId}/keys`, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setApiKeys(data.keys || []);
      } else {
        // Fallback to environment keys if endpoint not available
        setApiKeys([
          {
            name: "anon (public)",
            key: ANON_KEY || "Key not configured - check environment variables",
            description: "Safe to use in browsers. RLS policies apply.",
            created: new Date().toISOString(),
          },
          {
            name: "service_role (secret)",
            key: "Available in server environment only",
            description: "Never expose in client code. Bypasses RLS.",
            created: new Date().toISOString(),
            secret: true,
          },
        ]);
      }
    } catch {
      // Fallback when API unavailable
      setApiKeys([
        {
          name: "anon (public)",
          key: ANON_KEY || "API unavailable - check project status",
          description: "Safe to use in browsers. RLS policies apply.",
          created: new Date().toISOString(),
        },
        {
          name: "service_role (secret)",
          key: "Available in server environment only",
          description: "Never expose in client code. Bypasses RLS.",
          created: new Date().toISOString(),
          secret: true,
        },
      ]);
    } finally {
      setKeysLoading(false);
    }
  }, [projectId]);

  // Fetch tenant-specific connection info (SOC 2 CC6.1 isolated URLs)
  const fetchConnectionInfo = useCallback(async () => {
    if (!projectId) return;
    setConnectionLoading(true);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/projects/${projectId}/connection`, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setConnectionInfo(data);
      }
    } catch {
      // Connection info not critical - fail silently
    } finally {
      setConnectionLoading(false);
    }
  }, [projectId]);

  const fetchDatabaseConfig = useCallback(async (reveal: boolean = false) => {
    if (!projectId) return;
    try {
      const token = api.getToken();
      const url = reveal
        ? `${API_BASE_URL}/api/v1/projects/${projectId}/database/config?reveal=true`
        : `${API_BASE_URL}/api/v1/projects/${projectId}/database/config`;
      const res = await fetch(url, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setDbConfig(data);
      } else {
        // Default config for local development
        setDbConfig({
          host: "localhost",
          port: 54322,
          database: "postgres",
          user: "postgres",
          password: "postgres",
          poolerEnabled: true,
          poolerPort: 5432,
        });
      }
    } catch {
      // Default config
      setDbConfig({
        host: "localhost",
        port: 54322,
        database: "postgres",
        user: "postgres",
        password: "postgres",
        poolerEnabled: true,
        poolerPort: 5432,
      });
    }
  }, [projectId]);

  const handleRevealPassword = async () => {
    if (showPassword) {
      // Hide password - refresh config without reveal
      setShowPassword(false);
      setPasswordNotAvailable(false);
      await fetchDatabaseConfig(false);
    } else {
      // Reveal password
      setPasswordLoading(true);
      setPasswordNotAvailable(false);
      try {
        const token = api.getToken();
        const res = await fetch(`${API_BASE_URL}/api/v1/projects/${projectId}/database/config?reveal=true`, {
          headers: {
            ...(token && { Authorization: `Bearer ${token}` }),
          },
        });
        if (res.ok) {
          const data = await res.json();
          setDbConfig(data);
          // Only show password if it was successfully revealed
          if (data.passwordAvailable) {
            setShowPassword(true);
          } else {
            // Password not stored - show warning message
            setPasswordNotAvailable(true);
          }
        }
      } finally {
        setPasswordLoading(false);
      }
    }
  };

  const handleRotatePassword = async () => {
    setPasswordLoading(true);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/projects/${projectId}/database/password/rotate`, {
        method: "POST",
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setNewPassword(data.password);
        setRotateDialogOpen(false);
        // Update the config with the new password
        if (dbConfig) {
          setDbConfig({
            ...dbConfig,
            password: data.password,
            passwordAvailable: true,
            connectionString: data.connectionString,
            poolerString: data.poolerString,
          });
        }
        setShowPassword(true);
        setPasswordNotAvailable(false); // Clear the warning after successful rotation
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  const fetchEmailPreferences = useCallback(async () => {
    if (!tenantSlug) return;
    setEmailPrefsLoading(true);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/settings/email`, {
        headers: {
          "X-Tenant-ID": tenantSlug,
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setEmailPrefs(data.emailPreferences || DEFAULT_EMAIL_PREFS);
      }
    } catch {
      // Keep defaults on error
    } finally {
      setEmailPrefsLoading(false);
    }
  }, [tenantSlug]);

  // Fetch project on mount (only if projectId is available)
  useEffect(() => {
    if (projectId) {
      fetchProject();
      fetchApiKeys();
      fetchDatabaseConfig();
      fetchEmailPreferences();
      fetchConnectionInfo();
    }
  }, [fetchProject, projectId, fetchApiKeys, fetchDatabaseConfig, fetchEmailPreferences]);

  // Update display name when project loads
  useEffect(() => {
    if (project) {
      setDisplayName(project.name || "");
    }
  }, [project]);

  const updateEmailPreference = async (key: keyof EmailPreferences, value: boolean) => {
    setEmailPrefs(prev => ({ ...prev, [key]: value }));
    setEmailPrefsSaving(true);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/settings/email`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Tenant-ID": tenantSlug,
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({ [key]: value }),
      });
      if (!res.ok) {
        // Revert on error
        setEmailPrefs(prev => ({ ...prev, [key]: !value }));
      }
    } catch {
      // Revert on error
      setEmailPrefs(prev => ({ ...prev, [key]: !value }));
    } finally {
      setEmailPrefsSaving(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleSaveChanges = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      const success = await updateProject({ displayName });
      if (success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePauseProject = async () => {
    setActionLoading(true);
    try {
      const success = await pauseProject();
      if (success) {
        setPauseDialogOpen(false);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleResumeProject = async () => {
    setActionLoading(true);
    try {
      await resumeProject();
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetDatabase = async () => {
    setActionLoading(true);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/projects/${projectId}/database/reset`, {
        method: "POST",
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (res.ok) {
        setResetDialogOpen(false);
        // Optionally show success message or refresh
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteProject = async () => {
    if (deleteConfirmation !== project?.slug) return;

    setActionLoading(true);
    try {
      const success = await deleteProject();
      if (success) {
        // Redirect to projects list
        window.location.href = "/dashboard";
      }
    } finally {
      setActionLoading(false);
    }
  };

  const getConnectionString = (masked: boolean = true) => {
    if (!dbConfig) return "";
    // Use template from API if available (shows [YOUR-PASSWORD] placeholder)
    if (dbConfig.connectionStringTemplate && masked) {
      return dbConfig.connectionStringTemplate;
    }
    const password = masked ? "[YOUR-PASSWORD]" : dbConfig.password;
    return `postgresql://${dbConfig.user}:${password}@${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`;
  };

  const getPoolerConnectionString = (masked: boolean = true) => {
    if (!dbConfig || !dbConfig.poolerPort) return "";
    // Use template from API if available
    if (dbConfig.poolerStringTemplate && masked) {
      return dbConfig.poolerStringTemplate;
    }
    const password = masked ? "[YOUR-PASSWORD]" : dbConfig.password;
    return `postgresql://${dbConfig.user}:${password}@${dbConfig.host}:${dbConfig.poolerPort}/${dbConfig.database}`;
  };

  const projectSlug = project?.slug || currentProject?.slug || currentProject?.name || "your-project";
  // Use tenant-specific Supabase URL if available (SOC 2 CC6.1 isolated)
  const projectUrl = connectionInfo?.supabase?.url || `https://${projectSlug}.api.vaultbrix.com`;
  const mcpEndpoint = `${API_BASE_URL}/mcp/${projectSlug}`;

  // Show message if no project selected
  if (!projectId) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <div className="text-muted-foreground mb-4">No project selected</div>
        <p className="text-sm text-muted-foreground/70">
          Select a project from the dropdown menu to view settings.
        </p>
      </div>
    );
  }

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderIcon />
        <span className="ml-2 text-muted-foreground">Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage your project configuration</p>
      </div>

      {projectError && (
        <div className="p-4 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300">
          {projectError}
        </div>
      )}

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="general">
            General
          </TabsTrigger>
          <TabsTrigger value="api">
            API
          </TabsTrigger>
          <TabsTrigger value="database">
            Database
          </TabsTrigger>
          <TabsTrigger value="notifications">
            Notifications
          </TabsTrigger>
          <TabsTrigger value="danger">
            Danger
          </TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-6 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Project Details</CardTitle>
              <CardDescription>
                Basic information about your project
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Project Slug</Label>
                  <Input
                    value={project?.slug || ""}
                    readOnly
                  />
                </div>
                <div className="space-y-2">
                  <Label>Display Name</Label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter display name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Region</Label>
                  <Input
                    value={project?.region || "ch-gva-2 (Switzerland)"}
                    readOnly
                  />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <div className="flex items-center gap-2 h-10">
                    <Badge className={project?.status === "active" ? "bg-emerald-600" : project?.status === "paused" ? "bg-yellow-600" : "bg-slate-600"}>
                      {project?.status || "loading"}
                    </Badge>
                    {project?.status === "paused" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-emerald-600 text-emerald-400 hover:bg-emerald-600/10"
                        onClick={handleResumeProject}
                        disabled={actionLoading}
                      >
                        {actionLoading ? <LoaderIcon /> : "Resume"}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Plan</Label>
                  <div className="flex items-center gap-2 h-10">
                    <Badge className="bg-purple-600 capitalize">{project?.plan || "free"}</Badge>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Created</Label>
                  <div className="text-foreground text-sm h-10 flex items-center">
                    {project?.createdAt ? new Date(project.createdAt).toLocaleDateString() : "-"}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {saveSuccess && (
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckIcon />
                    <span>Saved</span>
                  </div>
                )}
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={handleSaveChanges}
                  disabled={saving}
                >
                  {saving ? <LoaderIcon /> : "Save Changes"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <CustomDomainCard
            projectId={projectId}
            projectSlug={projectSlug}
            planAllowsDomains={project?.plan !== "free"}
          />
        </TabsContent>

        {/* API Keys */}
        <TabsContent value="api" className="space-y-6 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Project API Keys</CardTitle>
              <CardDescription>
                Use these keys to access your project via the API
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {keysLoading ? (
                <div className="flex items-center justify-center py-8">
                  <LoaderIcon />
                  <span className="ml-2 text-muted-foreground">Loading API keys...</span>
                </div>
              ) : (
                apiKeys.map((key) => (
                  <div
                    key={key.name}
                    className="p-4 bg-muted/50 rounded-lg border"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-foreground">{key.name}</span>
                        {key.secret && (
                          <Badge className="bg-red-600/20 text-red-400 border-0">Secret</Badge>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => copyToClipboard(key.key, `key-${key.name}`)}
                      >
                        {copied === `key-${key.name}` ? <CheckIcon /> : "Copy"}
                      </Button>
                    </div>
                    <div className="font-mono text-sm text-muted-foreground truncate mb-2">
                      {key.key}
                    </div>
                    <div className="text-sm text-muted-foreground">{key.description}</div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* MCP API Keys - for LLM/AI tool access */}
          <ApiKeyManager />

          <Card>
            <CardHeader>
              <CardTitle>Project URL</CardTitle>
              <CardDescription>
                Your project&apos;s API endpoint
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 bg-background rounded text-emerald-600 dark:text-emerald-400 text-sm font-mono">
                  {projectUrl}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(projectUrl, "project-url")}
                >
                  {copied === "project-url" ? <CheckIcon /> : "Copy"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>MCP Endpoint</CardTitle>
              <CardDescription>
                Connect AI tools to your project
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 bg-background rounded text-emerald-600 dark:text-emerald-400 text-sm font-mono">
                  {mcpEndpoint}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(mcpEndpoint, "mcp-endpoint")}
                >
                  {copied === "mcp-endpoint" ? <CheckIcon /> : "Copy"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Database Settings */}
        <TabsContent value="database" className="space-y-6 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Database Credentials</CardTitle>
              <CardDescription>
                Connection details for your PostgreSQL database
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Host</Label>
                  <div className="text-foreground text-sm">{dbConfig?.host || "-"}</div>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Port</Label>
                  <div className="text-foreground text-sm">{dbConfig?.port || "-"}</div>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">Database</Label>
                  <div className="text-foreground text-sm">{dbConfig?.database || "-"}</div>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">User</Label>
                  <div className="text-foreground text-sm font-mono">{dbConfig?.user || "-"}</div>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Database Password</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 bg-background rounded text-foreground text-sm font-mono">
                    {showPassword && dbConfig?.password && dbConfig.password !== "••••••••"
                      ? dbConfig.password
                      : "••••••••••••••••••••••••"}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleRevealPassword}
                    disabled={passwordLoading}
                  >
                    {passwordLoading ? <LoaderIcon /> : showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </Button>
                  {showPassword && dbConfig?.password && dbConfig.password !== "••••••••" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyToClipboard(dbConfig.password, "db-password")}
                    >
                      {copied === "db-password" ? <CheckIcon /> : "Copy"}
                    </Button>
                  )}
                </div>
                {passwordNotAvailable && (
                  <div className="flex items-center gap-2 p-2 mt-2 bg-amber-500/10 border border-amber-500/30 rounded-md">
                    <span className="text-xs text-amber-400">
                      Password not stored for this project. Click &quot;Rotate Password&quot; to generate a new one.
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    This password is used to connect to your tenant database
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-amber-400 hover:text-amber-300 hover:bg-amber-400/10"
                    onClick={() => setRotateDialogOpen(true)}
                  >
                    Rotate Password
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Connection String</CardTitle>
              <CardDescription>
                Direct connection to your PostgreSQL database
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>URI</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 bg-background rounded text-muted-foreground text-sm font-mono truncate">
                    {showPassword && dbConfig?.connectionString
                      ? dbConfig.connectionString
                      : getConnectionString(true)}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard(
                      showPassword && dbConfig?.connectionString
                        ? dbConfig.connectionString
                        : getConnectionString(true),
                      "connection-string"
                    )}
                  >
                    {copied === "connection-string" ? <CheckIcon /> : "Copy"}
                  </Button>
                </div>
                {!showPassword && (
                  <p className="text-xs text-muted-foreground">
                    Click the eye icon above to reveal password, then copy the full connection string
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Connection Pooler</CardTitle>
              <CardDescription>
                Use pooled connections for serverless environments
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="flex-1">
                  <div className="text-foreground mb-1">PgBouncer</div>
                  <div className="text-sm text-muted-foreground">
                    Recommended for edge functions and serverless
                  </div>
                </div>
                <Badge className={dbConfig?.poolerEnabled ? "bg-emerald-600" : "bg-slate-600"}>
                  {dbConfig?.poolerEnabled ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              {dbConfig?.poolerEnabled && dbConfig.poolerPort && (
                <div className="mt-4 space-y-2">
                  <Label>Pooler Connection</Label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-3 py-2 bg-background rounded text-muted-foreground text-sm font-mono truncate">
                      {showPassword && dbConfig?.poolerString
                        ? dbConfig.poolerString
                        : getPoolerConnectionString(true)}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyToClipboard(
                        showPassword && dbConfig?.poolerString
                          ? dbConfig.poolerString
                          : getPoolerConnectionString(true),
                        "pooler-string"
                      )}
                    >
                      {copied === "pooler-string" ? <CheckIcon /> : "Copy"}
                    </Button>
                  </div>
                  {!showPassword && (
                    <p className="text-xs text-muted-foreground">
                      Reveal password above to see full connection string
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Settings */}
        <TabsContent value="notifications" className="space-y-6 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Email Notifications</CardTitle>
              <CardDescription>
                Choose which emails you want to receive about your project
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {emailPrefsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <LoaderIcon />
                  <span className="ml-2 text-muted-foreground">Loading preferences...</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                    <div>
                      <div className="text-foreground font-medium">Project Created</div>
                      <div className="text-sm text-muted-foreground">
                        Get notified when a new project is created
                      </div>
                    </div>
                    <Switch
                      checked={emailPrefs.project_created}
                      onCheckedChange={(checked) => updateEmailPreference("project_created", checked)}
                      disabled={emailPrefsSaving}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                    <div>
                      <div className="text-foreground font-medium">Project Deleted</div>
                      <div className="text-sm text-muted-foreground">
                        Get notified when a project is deleted
                      </div>
                    </div>
                    <Switch
                      checked={emailPrefs.project_deleted}
                      onCheckedChange={(checked) => updateEmailPreference("project_deleted", checked)}
                      disabled={emailPrefsSaving}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                    <div>
                      <div className="text-foreground font-medium">Backup Completed</div>
                      <div className="text-sm text-muted-foreground">
                        Get notified when database backups complete successfully
                      </div>
                    </div>
                    <Switch
                      checked={emailPrefs.backup_completed}
                      onCheckedChange={(checked) => updateEmailPreference("backup_completed", checked)}
                      disabled={emailPrefsSaving}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                    <div>
                      <div className="text-foreground font-medium">Plan Upgraded</div>
                      <div className="text-sm text-muted-foreground">
                        Get notified when your subscription plan changes
                      </div>
                    </div>
                    <Switch
                      checked={emailPrefs.plan_upgraded}
                      onCheckedChange={(checked) => updateEmailPreference("plan_upgraded", checked)}
                      disabled={emailPrefsSaving}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                    <div>
                      <div className="text-foreground font-medium">Usage Alerts</div>
                      <div className="text-sm text-muted-foreground">
                        Get notified when you&apos;re approaching plan limits (80%)
                      </div>
                    </div>
                    <Switch
                      checked={emailPrefs.usage_alerts}
                      onCheckedChange={(checked) => updateEmailPreference("usage_alerts", checked)}
                      disabled={emailPrefsSaving}
                    />
                  </div>

                  <Separator className="my-4" />

                  <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                    <div>
                      <div className="text-foreground font-medium flex items-center gap-2">
                        API Key Generated
                        <Badge className="bg-amber-600/20 text-amber-400 border-0 text-xs">Always On</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Security notifications for API key generation cannot be disabled (SOC 2 requirement)
                      </div>
                    </div>
                    <div className="relative group">
                      <Switch checked={true} disabled className="cursor-not-allowed" />
                      <div className="absolute bottom-full right-0 mb-2 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-muted-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        Required for SOC 2 compliance (CC7.2)
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger Zone */}
        <TabsContent value="danger" className="space-y-6 min-w-0">
          <Card className="border-red-900/50">
            <CardHeader>
              <CardTitle className="text-red-400">Danger Zone</CardTitle>
              <CardDescription>
                Irreversible and destructive actions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-red-900/30">
                <div>
                  <div className="text-foreground font-medium">Pause Project</div>
                  <div className="text-sm text-muted-foreground">
                    Temporarily disable all services. Data is preserved.
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                  onClick={() => setPauseDialogOpen(true)}
                  disabled={project?.status === "paused"}
                >
                  {project?.status === "paused" ? "Paused" : "Pause"}
                </Button>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-red-900/30">
                <div>
                  <div className="text-foreground font-medium">Reset Database</div>
                  <div className="text-sm text-muted-foreground">
                    Delete all tables and data. Schema will be preserved.
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                  onClick={() => setResetDialogOpen(true)}
                >
                  Reset
                </Button>
              </div>

              <Separator className="bg-red-900/30" />

              <div className="flex items-center justify-between p-4 bg-red-950/30 rounded-lg border border-red-900/50">
                <div>
                  <div className="text-red-400 font-medium">Delete Project</div>
                  <div className="text-sm text-muted-foreground">
                    Permanently delete this project and all its data. This cannot be undone.
                  </div>
                </div>
                <Button
                  className="bg-red-600 hover:bg-red-700"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  Delete Project
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Pause Project Dialog */}
      <Dialog open={pauseDialogOpen} onOpenChange={setPauseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangleIcon />
              Pause Project
            </DialogTitle>
            <DialogDescription>
              This will temporarily disable all services for this project. Your data will be preserved
              and you can resume the project at any time.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-yellow-900/20 border border-yellow-900/50 rounded-lg text-yellow-300 text-sm">
              <strong>What happens when you pause:</strong>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>API endpoints will return 503 errors</li>
                <li>Database connections will be closed</li>
                <li>Edge functions will not run</li>
                <li>Storage files remain accessible (read-only)</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPauseDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-yellow-600 hover:bg-yellow-700"
              onClick={handlePauseProject}
              disabled={actionLoading}
            >
              {actionLoading ? <LoaderIcon /> : "Pause Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Database Dialog */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangleIcon />
              Reset Database
            </DialogTitle>
            <DialogDescription>
              This will delete all tables and data in your database. The base schema and extensions
              will be preserved.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300 text-sm">
              <strong>Warning:</strong> This action cannot be undone. All data in your database will be
              permanently deleted.
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setResetDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              onClick={handleResetDatabase}
              disabled={actionLoading}
            >
              {actionLoading ? <LoaderIcon /> : "Reset Database"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Project Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-400 flex items-center gap-2">
              <AlertTriangleIcon />
              Delete Project
            </DialogTitle>
            <DialogDescription>
              This action is permanent and cannot be undone. All data, including databases, storage files,
              edge functions, and configurations will be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="p-4 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300 text-sm">
              <strong>This will permanently delete:</strong>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>All database tables and data</li>
                <li>All storage buckets and files</li>
                <li>All edge functions</li>
                <li>All API keys and configurations</li>
                <li>All custom domains</li>
              </ul>
            </div>
            <div className="space-y-2">
              <Label>
                Type <span className="font-mono text-red-400">{project?.slug}</span> to confirm
              </Label>
              <Input
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder={project?.slug}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeleteConfirmation("");
              }}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              onClick={handleDeleteProject}
              disabled={actionLoading || deleteConfirmation !== project?.slug}
            >
              {actionLoading ? <LoaderIcon /> : "Delete Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rotate Password Dialog */}
      <Dialog open={rotateDialogOpen} onOpenChange={setRotateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangleIcon />
              Rotate Database Password
            </DialogTitle>
            <DialogDescription>
              This will generate a new database password and immediately invalidate the old one.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-amber-900/20 border border-amber-900/50 rounded-lg text-amber-300 text-sm">
              <strong>Warning:</strong>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>All existing database connections will be disconnected</li>
                <li>Applications using the old password will stop working</li>
                <li>You will need to update connection strings in all clients</li>
                <li>The new password will be shown <strong>once</strong> - save it immediately</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRotateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={handleRotatePassword}
              disabled={passwordLoading}
            >
              {passwordLoading ? <LoaderIcon /> : "Rotate Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Password Display Dialog */}
      <Dialog open={!!newPassword} onOpenChange={() => setNewPassword(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-emerald-400">New Password Generated</DialogTitle>
            <DialogDescription>
              Your database password has been rotated. Save this password now - it will not be shown again.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="p-4 bg-emerald-900/20 border border-emerald-900/50 rounded-lg">
              <Label className="text-emerald-400 text-xs mb-2 block">New Password</Label>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 bg-background rounded text-foreground text-sm font-mono">
                  {newPassword}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => newPassword && copyToClipboard(newPassword, "new-password")}
                >
                  {copied === "new-password" ? <CheckIcon /> : "Copy"}
                </Button>
              </div>
            </div>
            <div className="p-4 bg-slate-800/50 rounded-lg text-sm text-muted-foreground">
              <strong>Next steps:</strong>
              <ol className="list-decimal list-inside mt-2 space-y-1">
                <li>Copy the password above</li>
                <li>Update your application&apos;s environment variables</li>
                <li>Restart your application to use the new credentials</li>
              </ol>
            </div>
          </div>
          <DialogFooter>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => setNewPassword(null)}
            >
              I&apos;ve Saved the Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
