"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowRightLeft,
  Database,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Play,
  Clock,
  FileText,
  ChevronRight,
  Eye,
  EyeOff,
  RefreshCw,
  Zap,
  Shield,
  HardDrive,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { useMigrations, MigrationError } from "@/hooks/useApi";
import type { MigrationProvider, DatabaseMigration } from "@/lib/api";

// Provider configurations
const providers: {
  id: MigrationProvider;
  name: string;
  description: string;
  logo: string;
  color: string;
  connectionHint: string;
}[] = [
  {
    id: "supabase",
    name: "Supabase",
    description: "Migrate from another Supabase project",
    logo: "S",
    color: "bg-emerald-500",
    connectionHint: "postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres",
  },
  {
    id: "neon",
    name: "Neon",
    description: "Migrate from Neon serverless Postgres",
    logo: "N",
    color: "bg-green-500",
    connectionHint: "postgresql://[user]:[password]@[endpoint].neon.tech/[database]",
  },
  {
    id: "planetscale",
    name: "PlanetScale",
    description: "Migrate from PlanetScale MySQL",
    logo: "P",
    color: "bg-orange-500",
    connectionHint: "mysql://[user]:[password]@[host]/[database]?ssl={\"rejectUnauthorized\":true}",
  },
  {
    id: "aws_rds",
    name: "AWS RDS",
    description: "Migrate from Amazon RDS PostgreSQL",
    logo: "A",
    color: "bg-yellow-500",
    connectionHint: "postgresql://[user]:[password]@[endpoint].rds.amazonaws.com:5432/[database]",
  },
  {
    id: "railway",
    name: "Railway",
    description: "Migrate from Railway Postgres",
    logo: "R",
    color: "bg-purple-500",
    connectionHint: "postgresql://postgres:[password]@[host].railway.app:5432/railway",
  },
  {
    id: "render",
    name: "Render",
    description: "Migrate from Render Postgres",
    logo: "R",
    color: "bg-blue-500",
    connectionHint: "postgresql://[user]:[password]@[host].render.com/[database]",
  },
  {
    id: "heroku",
    name: "Heroku",
    description: "Migrate from Heroku Postgres",
    logo: "H",
    color: "bg-violet-500",
    connectionHint: "postgresql://[user]:[password]@[host].amazonaws.com:5432/[database]",
  },
  {
    id: "generic_postgres",
    name: "PostgreSQL",
    description: "Migrate from any PostgreSQL database",
    logo: "PG",
    color: "bg-blue-600",
    connectionHint: "postgresql://[user]:[password]@[host]:[port]/[database]",
  },
  {
    id: "generic_mysql",
    name: "MySQL",
    description: "Migrate from any MySQL database",
    logo: "M",
    color: "bg-cyan-500",
    connectionHint: "mysql://[user]:[password]@[host]:[port]/[database]",
  },
];

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function formatDuration(minutes: number): string {
  if (minutes < 1) return "< 1 minute";
  if (minutes < 60) return `~${Math.round(minutes)} minutes`;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `~${hours}h ${mins}m`;
}

function getStatusBadge(status: DatabaseMigration["status"], migration?: DatabaseMigration) {
  // Special case: "completed" but with 0 tables migrated and errors = actually failed
  if (status === "completed" && migration) {
    const hasErrors = Array.isArray(migration.errors) && migration.errors.length > 0;
    const noTablesMigrated = (migration.tables_migrated ?? 0) === 0 && (migration.tables_total ?? 0) > 0;

    if (hasErrors && noTablesMigrated) {
      return <Badge variant="outline" className="border-red-500 text-red-400">Failed</Badge>;
    }
    if (hasErrors) {
      return <Badge variant="outline" className="border-orange-500 text-orange-400">Completed with Errors</Badge>;
    }
  }

  switch (status) {
    case "pending":
      return <Badge variant="outline" className="border-slate-500 text-slate-400">Pending</Badge>;
    case "analyzing":
      return <Badge variant="outline" className="border-blue-500 text-blue-400">Analyzing</Badge>;
    case "migrating":
      return <Badge variant="outline" className="border-yellow-500 text-yellow-400">Migrating</Badge>;
    case "verifying":
      return <Badge variant="outline" className="border-purple-500 text-purple-400">Verifying</Badge>;
    case "completed":
      return <Badge variant="outline" className="border-emerald-500 text-emerald-400">Completed</Badge>;
    case "failed":
      return <Badge variant="outline" className="border-red-500 text-red-400">Failed</Badge>;
    case "cancelled":
      return <Badge variant="outline" className="border-gray-500 text-gray-400">Cancelled</Badge>;
  }
}

export default function MigrationsPage() {
  const { currentProject } = useProject();
  const {
    migrations,
    analysis,
    loading,
    analyzing,
    error,
    errorDetails,
    fetchMigrations,
    analyzeSource,
    startMigration,
    cancelMigration,
    clearAnalysis,
    clearError,
  } = useMigrations(currentProject?.id);

  // Wizard state
  const [step, setStep] = useState<"provider" | "connect" | "analyze" | "migrate">("provider");
  const [selectedProvider, setSelectedProvider] = useState<MigrationProvider | null>(null);
  const [connectionString, setConnectionString] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [options, setOptions] = useState({
    include_auth: false,
    include_storage: false,
    include_rls: true,
  });

  // Track active migration ID to prevent losing visibility
  // Use ref to persist across re-renders even when project context changes
  const activeMigrationIdRef = useRef<string | null>(null);
  const lastProjectIdRef = useRef<string | undefined>(currentProject?.id);

  // Restore step to "migrate" if we have an in-progress migration
  useEffect(() => {
    // Check if we're tracking a migration and it's still in-progress
    const activeMigration = migrations.find(
      (m) => m.id === activeMigrationIdRef.current ||
        m.status === "pending" || m.status === "analyzing" || m.status === "migrating" || m.status === "verifying"
    );

    if (activeMigration && step !== "migrate") {
      // Restore migration view
      activeMigrationIdRef.current = activeMigration.id;
      setStep("migrate");
    }
  }, [migrations, step]);

  // Track when we start a new migration
  const handleStartMigrationWrapper = useCallback(async () => {
    if (!selectedProvider || !connectionString) return;
    const migration = await startMigration(selectedProvider, connectionString, options);
    if (migration) {
      activeMigrationIdRef.current = migration.id;
      setStep("migrate");
    }
  }, [selectedProvider, connectionString, options, startMigration]);

  // Fetch migrations on mount and when project changes
  useEffect(() => {
    if (currentProject?.id) {
      // If project changed, reset wizard (but not if we have an active migration)
      if (lastProjectIdRef.current !== currentProject.id) {
        lastProjectIdRef.current = currentProject.id;
        // Don't reset if tracking an active migration
        if (!activeMigrationIdRef.current) {
          setStep("provider");
        }
      }
      fetchMigrations();
    }
  }, [currentProject?.id, fetchMigrations]);

  // Auto-refresh for in-progress migrations (poll every 3 seconds)
  useEffect(() => {
    const hasInProgress = migrations.some(
      (m) => m.status === "pending" || m.status === "analyzing" || m.status === "migrating" || m.status === "verifying"
    );

    if (!hasInProgress || !currentProject?.id) return;

    const interval = setInterval(() => {
      fetchMigrations();
    }, 3000);

    return () => clearInterval(interval);
  }, [migrations, currentProject?.id, fetchMigrations]);

  // Reset wizard
  const resetWizard = useCallback(() => {
    setStep("provider");
    setSelectedProvider(null);
    setConnectionString("");
    setOptions({ include_auth: false, include_storage: false, include_rls: true });
    activeMigrationIdRef.current = null; // Clear active migration tracking
    clearAnalysis();
  }, [clearAnalysis]);

  // Handle provider selection
  const handleProviderSelect = (provider: MigrationProvider) => {
    setSelectedProvider(provider);
    setStep("connect");
  };

  // Handle analyze
  const handleAnalyze = async () => {
    if (!selectedProvider || !connectionString) return;
    const result = await analyzeSource(selectedProvider, connectionString);
    if (result) {
      setStep("analyze");
    }
  };

  // Handle start migration - use the wrapper that tracks active migration
  const handleStartMigration = handleStartMigrationWrapper;

  const providerConfig = providers.find((p) => p.id === selectedProvider);

  // Get the active migration - prefer tracked one, fallback to most recent in-progress
  const activeMigration = migrations.find(m => m.id === activeMigrationIdRef.current) ||
    migrations.find(m => ["pending", "analyzing", "migrating", "verifying"].includes(m.status)) ||
    migrations[0];

  if (!currentProject) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Database Migrations</h1>
          <p className="text-muted-foreground">Import data from other database providers</p>
        </div>
        <Card>
          <CardContent className="py-16 text-center">
            <ArrowRightLeft className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No Project Selected</h2>
            <p className="text-muted-foreground">Select a project to import data from another provider.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Database Migrations</h1>
          <p className="text-muted-foreground">Import data from other database providers</p>
        </div>
        {step !== "provider" && (
          <Button variant="outline" onClick={resetWizard}>
            Start New Migration
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive" className="relative">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="flex items-center justify-between">
            <span>{error}</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={clearError}
            >
              Dismiss
            </Button>
          </AlertTitle>
          <AlertDescription className="space-y-2">
            {errorDetails?.details && (
              <p>{errorDetails.details}</p>
            )}
            {errorDetails?.cause && (
              <p className="text-sm opacity-90">
                <strong>Cause:</strong> {errorDetails.cause}
              </p>
            )}
            {errorDetails?.solution && (
              <p className="text-sm bg-background/50 p-2 rounded border border-border/50">
                <strong>Solution:</strong> {errorDetails.solution}
              </p>
            )}
            {errorDetails?.hint && (
              <p className="text-sm opacity-90">
                <strong>Hint:</strong> {errorDetails.hint}
              </p>
            )}
            {errorDetails?.vaultbrixIp && (
              <p className="text-sm font-mono bg-background/50 p-2 rounded">
                Vaultbrix IP to whitelist: <code className="bg-muted px-1 rounded">{errorDetails.vaultbrixIp}</code>
              </p>
            )}
            {errorDetails?.example && (
              <p className="text-xs font-mono opacity-75">
                Example: <code className="bg-muted px-1 rounded">{errorDetails.example}</code>
              </p>
            )}
            {errorDetails?.docs && (
              <a
                href={errorDetails.docs}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 underline"
              >
                View troubleshooting guide →
              </a>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="new" className="space-y-6">
        <TabsList>
          <TabsTrigger value="new">New Migration</TabsTrigger>
          <TabsTrigger value="history">Migration History ({migrations.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="new" className="space-y-6">
          {/* Progress indicator */}
          <div className="flex items-center gap-2 text-sm">
            <div className={`flex items-center gap-1 ${step === "provider" ? "text-emerald-500" : "text-muted-foreground"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === "provider" ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>1</div>
              <span>Provider</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <div className={`flex items-center gap-1 ${step === "connect" ? "text-emerald-500" : "text-muted-foreground"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === "connect" ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>2</div>
              <span>Connect</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <div className={`flex items-center gap-1 ${step === "analyze" ? "text-emerald-500" : "text-muted-foreground"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === "analyze" ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>3</div>
              <span>Analyze</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <div className={`flex items-center gap-1 ${step === "migrate" ? "text-emerald-500" : "text-muted-foreground"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === "migrate" ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>4</div>
              <span>Migrate</span>
            </div>
          </div>

          {/* Step 1: Provider Selection */}
          {step === "provider" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {providers.map((provider) => (
                <Card
                  key={provider.id}
                  className="cursor-pointer hover:border-emerald-500/50 transition-colors"
                  onClick={() => handleProviderSelect(provider.id)}
                >
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 rounded-lg ${provider.color} flex items-center justify-center text-white font-bold text-lg`}>
                        {provider.logo}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-foreground">{provider.name}</h3>
                        <p className="text-sm text-muted-foreground">{provider.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Step 2: Connection String */}
          {step === "connect" && providerConfig && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg ${providerConfig.color} flex items-center justify-center text-white font-bold`}>
                    {providerConfig.logo}
                  </div>
                  <div>
                    <CardTitle>Connect to {providerConfig.name}</CardTitle>
                    <CardDescription>Enter your database connection string</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="connection">Connection String</Label>
                  <div className="relative">
                    <Input
                      id="connection"
                      type={showPassword ? "text" : "password"}
                      placeholder={providerConfig.connectionHint}
                      value={connectionString}
                      onChange={(e) => setConnectionString(e.target.value)}
                      className="pr-10 font-mono text-sm"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Format: <code className="bg-muted px-1 rounded">{providerConfig.connectionHint}</code>
                  </p>
                </div>

                <Alert>
                  <Shield className="h-4 w-4" />
                  <AlertTitle>Security Notice</AlertTitle>
                  <AlertDescription>
                    Your connection string is encrypted before being stored and is never logged.
                    We recommend using a read-only database user for migrations.
                  </AlertDescription>
                </Alert>

                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep("provider")}>
                    Back
                  </Button>
                  <Button
                    onClick={handleAnalyze}
                    disabled={!connectionString || analyzing}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Zap className="mr-2 h-4 w-4" />
                        Analyze Database
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Analysis Results */}
          {step === "analyze" && analysis && providerConfig && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg ${providerConfig.color} flex items-center justify-center text-white font-bold`}>
                        {providerConfig.logo}
                      </div>
                      <div>
                        <CardTitle>Source Analysis Complete</CardTitle>
                        <CardDescription>{analysis.provider} - {analysis.version}</CardDescription>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-emerald-500 text-emerald-400">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Ready to Migrate
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Stats */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-muted/50 rounded-lg p-4">
                      <div className="text-sm text-muted-foreground">Tables</div>
                      <div className="text-2xl font-bold text-foreground">{analysis.tables?.length ?? 0}</div>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <div className="text-sm text-muted-foreground">Total Rows</div>
                      <div className="text-2xl font-bold text-foreground">
                        {(Array.isArray(analysis.tables) ? analysis.tables.reduce((acc, t) => acc + (t?.row_count ?? 0), 0) : 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <div className="text-sm text-muted-foreground">Database Size</div>
                      <div className="text-2xl font-bold text-foreground">{formatBytes(analysis.database_size_bytes)}</div>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <div className="text-sm text-muted-foreground">Est. Time</div>
                      <div className="text-2xl font-bold text-foreground">{formatDuration(analysis.estimated_time_minutes)}</div>
                    </div>
                  </div>

                  {/* Tables list */}
                  <div>
                    <h4 className="font-medium text-foreground mb-3">Tables to Migrate</h4>
                    <div className="bg-muted/30 rounded-lg max-h-48 overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b border-border sticky top-0 bg-muted/50">
                          <tr>
                            <th className="text-left px-4 py-2 text-muted-foreground font-medium">Table</th>
                            <th className="text-right px-4 py-2 text-muted-foreground font-medium">Rows</th>
                            <th className="text-right px-4 py-2 text-muted-foreground font-medium">Size</th>
                            <th className="text-right px-4 py-2 text-muted-foreground font-medium">Columns</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(Array.isArray(analysis.tables) ? analysis.tables : []).map((table) => (
                            <tr key={table.name} className="border-b border-border/50">
                              <td className="px-4 py-2 text-foreground font-mono">{table.name}</td>
                              <td className="px-4 py-2 text-right text-muted-foreground">{(table?.row_count ?? 0).toLocaleString()}</td>
                              <td className="px-4 py-2 text-right text-muted-foreground">{formatBytes(table?.size_bytes ?? 0)}</td>
                              <td className="px-4 py-2 text-right text-muted-foreground">{table?.columns ?? 0}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Warnings */}
                  {Array.isArray(analysis.warnings) && analysis.warnings.length > 0 && (
                    <Alert variant="default" className="border-yellow-500/50">
                      <AlertTriangle className="h-4 w-4 text-yellow-500" />
                      <AlertTitle>Warnings ({analysis.warnings.length})</AlertTitle>
                      <AlertDescription>
                        <ul className="mt-2 space-y-1">
                          {analysis.warnings.map((warning, i) => (
                            <li key={i} className="text-sm">
                              {warning?.table && <span className="font-mono text-yellow-500">{warning.table}: </span>}
                              {warning?.message}
                            </li>
                          ))}
                        </ul>
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Features detected */}
                  {analysis.features_detected.length > 0 && (
                    <div>
                      <h4 className="font-medium text-foreground mb-3">Features Detected</h4>
                      <div className="flex flex-wrap gap-2">
                        {analysis.features_detected.map((feature) => (
                          <Badge key={feature} variant="outline">
                            {feature}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Migration options */}
                  <div className="border-t border-border pt-6">
                    <h4 className="font-medium text-foreground mb-4">Migration Options</h4>
                    <div className="space-y-4">
                      <div className="flex items-center space-x-3">
                        <Checkbox
                          id="include_rls"
                          checked={options.include_rls}
                          onCheckedChange={(checked) => setOptions({ ...options, include_rls: !!checked })}
                        />
                        <Label htmlFor="include_rls" className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-blue-500" />
                          Include Row Level Security policies
                        </Label>
                      </div>
                      {selectedProvider === "supabase" && (
                        <>
                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="include_auth"
                              checked={options.include_auth}
                              onCheckedChange={(checked) => setOptions({ ...options, include_auth: !!checked })}
                            />
                            <Label htmlFor="include_auth" className="flex items-center gap-2">
                              <Database className="h-4 w-4 text-emerald-500" />
                              Migrate auth users (Supabase only)
                            </Label>
                          </div>
                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="include_storage"
                              checked={options.include_storage}
                              onCheckedChange={(checked) => setOptions({ ...options, include_storage: !!checked })}
                            />
                            <Label htmlFor="include_storage" className="flex items-center gap-2">
                              <HardDrive className="h-4 w-4 text-purple-500" />
                              Flag storage for manual migration
                            </Label>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between">
                    <Button variant="outline" onClick={() => setStep("connect")}>
                      Back
                    </Button>
                    <Button
                      onClick={handleStartMigration}
                      disabled={loading}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Starting...
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" />
                          Start Migration
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step 4: Migration Progress */}
          {step === "migrate" && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Migration in Progress</CardTitle>
                    <CardDescription>Your data is being migrated to Vaultbrix</CardDescription>
                  </div>
                  {getStatusBadge(activeMigration?.status || "pending", activeMigration)}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {activeMigration && (
                  <>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="text-foreground font-medium">{activeMigration.progress_percent}%</span>
                      </div>
                      <Progress value={activeMigration.progress_percent} className="h-2" />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-muted/50 rounded-lg p-4">
                        <div className="text-sm text-muted-foreground">Tables</div>
                        <div className="text-xl font-bold text-foreground">
                          {activeMigration.tables_migrated ?? 0} / {activeMigration.tables_total ?? "?"}
                        </div>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-4">
                        <div className="text-sm text-muted-foreground">Rows</div>
                        <div className="text-xl font-bold text-foreground">
                          {(activeMigration.rows_migrated ?? 0).toLocaleString()} / {activeMigration.rows_total?.toLocaleString() ?? "?"}
                        </div>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-4">
                        <div className="text-sm text-muted-foreground">Started</div>
                        <div className="text-xl font-bold text-foreground">
                          {activeMigration.started_at
                            ? new Date(activeMigration.started_at).toLocaleTimeString()
                            : "Pending"}
                        </div>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-4">
                        <div className="text-sm text-muted-foreground">Status</div>
                        <div className="text-xl font-bold text-foreground capitalize">{activeMigration.status ?? "unknown"}</div>
                      </div>
                    </div>

                    {Array.isArray(activeMigration.errors) && activeMigration.errors.length > 0 && (
                      <Alert variant="destructive">
                        <XCircle className="h-4 w-4" />
                        <AlertTitle>Errors ({activeMigration.errors.length})</AlertTitle>
                        <AlertDescription>
                          <ul className="mt-2 space-y-1">
                            {activeMigration.errors.slice(0, 5).map((err, i) => (
                              <li key={i} className="text-sm">
                                {err.table && <span className="font-mono">{err.table}: </span>}
                                {err.message}
                              </li>
                            ))}
                            {activeMigration.errors.length > 5 && (
                              <li className="text-sm text-muted-foreground">
                                ...and {activeMigration.errors.length - 5} more errors
                              </li>
                            )}
                          </ul>
                        </AlertDescription>
                      </Alert>
                    )}

                    {activeMigration.status === "completed" && (
                      <Alert className="border-emerald-500/50">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        <AlertTitle>Migration Complete</AlertTitle>
                        <AlertDescription>
                          Your data has been successfully migrated to Vaultbrix.
                          {Array.isArray(activeMigration.warnings) && activeMigration.warnings.length > 0 && (
                            <span className="block mt-1">
                              {activeMigration.warnings.length} warning(s) were generated during migration.
                            </span>
                          )}
                        </AlertDescription>
                      </Alert>
                    )}

                    <div className="flex justify-between">
                      <Button
                        variant="outline"
                        onClick={() => fetchMigrations()}
                        disabled={loading}
                      >
                        <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                        Refresh Status
                      </Button>
                      {(activeMigration.status === "pending" || activeMigration.status === "analyzing" || activeMigration.status === "migrating") && (
                        <Button
                          variant="destructive"
                          onClick={() => cancelMigration(activeMigration.id)}
                          disabled={loading}
                        >
                          Cancel Migration
                        </Button>
                      )}
                      {(activeMigration.status === "completed" || activeMigration.status === "failed" || activeMigration.status === "cancelled") && (
                        <Button onClick={resetWizard} className="bg-emerald-600 hover:bg-emerald-700">
                          Start New Migration
                        </Button>
                      )}
                    </div>
                  </>
                )}
                {!activeMigration && (
                  <div className="py-8 text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">Loading migration status...</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          {loading && migrations.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">Loading migrations...</p>
              </CardContent>
            </Card>
          ) : migrations.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <FileText className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-foreground mb-2">No Migration History</h2>
                <p className="text-muted-foreground mb-4">
                  You haven&apos;t imported any databases yet.
                </p>
                <Button onClick={() => setStep("provider")} className="bg-emerald-600 hover:bg-emerald-700">
                  Start Your First Migration
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {migrations.map((migration) => (
                <Card key={migration.id}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg ${providers.find(p => p.id === migration.source_provider)?.color || "bg-gray-500"} flex items-center justify-center text-white font-bold`}>
                          {providers.find(p => p.id === migration.source_provider)?.logo || "?"}
                        </div>
                        <div>
                          <div className="font-medium text-foreground">
                            {providers.find(p => p.id === migration.source_provider)?.name || migration.source_provider}
                          </div>
                          <div className="text-sm text-muted-foreground flex items-center gap-2">
                            <Clock className="h-3 w-3" />
                            {new Date(migration.created_at).toLocaleDateString()} at{" "}
                            {new Date(migration.created_at).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-sm text-muted-foreground">
                            {migration.tables_migrated ?? 0} tables, {(migration.rows_migrated ?? 0).toLocaleString()} rows
                          </div>
                          {Array.isArray(migration.errors) && migration.errors.length > 0 && (
                            <div className="text-xs text-red-400">{migration.errors.length} errors</div>
                          )}
                        </div>
                        {getStatusBadge(migration.status, migration)}
                      </div>
                    </div>
                    {migration.status === "migrating" && (
                      <div className="mt-4">
                        <Progress value={migration.progress_percent} className="h-1" />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
