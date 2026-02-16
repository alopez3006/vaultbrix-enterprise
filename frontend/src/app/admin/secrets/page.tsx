"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import {
  Key,
  RefreshCw,
  Shield,
  Check,
  X,
  AlertTriangle,
  Clock,
  Calendar,
  Upload,
  Server,
  Lock,
  Unlock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SecretsStatus {
  intervalDays: number;
  lastRotatedAt: string | null;
  lastRotatedBy: string | null;
  rotationCount: number;
  daysSinceRotation: number | null;
  daysUntilDue: number | null;
  rotationDue: boolean;
  rotationOverdue: boolean;
}

export default function AdminSecretsPage() {
  const [status, setStatus] = useState<SecretsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [rotateSuccess, setRotateSuccess] = useState(false);
  const [rotateError, setRotateError] = useState<string | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [deployToVps, setDeployToVps] = useState(false);
  const [intervalDays, setIntervalDays] = useState("90");
  const [savingSettings, setSavingSettings] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const result = await api.admin.secrets.getStatus();
      setStatus(result.status);
      setIntervalDays(String(result.status.intervalDays));
      setError(null);
    } catch (err) {
      console.error("Failed to fetch secrets status:", err);
      setError("Failed to load secrets status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleRotate = async () => {
    setRotating(true);
    setRotateError(null);
    setRotateSuccess(false);

    try {
      const result = await api.admin.secrets.rotate({
        deploy: deployToVps,
        confirm: true,
      });

      if (result.success) {
        setRotateSuccess(true);
        setShowConfirmDialog(false);
        await fetchStatus();
        setTimeout(() => setRotateSuccess(false), 5000);
      } else {
        setRotateError(result.error || "Rotation failed");
      }
    } catch (err) {
      console.error("Failed to rotate secrets:", err);
      setRotateError("Failed to rotate secrets");
    } finally {
      setRotating(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);

    try {
      await api.admin.secrets.updateSettings({
        intervalDays: parseInt(intervalDays),
      });
      await fetchStatus();
    } catch (err) {
      console.error("Failed to save settings:", err);
    } finally {
      setSavingSettings(false);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const getStatusColor = () => {
    if (!status) return "text-muted-foreground";
    if (status.rotationOverdue) return "text-red-400";
    if (status.rotationDue) return "text-amber-400";
    return "text-emerald-400";
  };

  const getStatusText = () => {
    if (!status) return "Loading...";
    if (status.rotationOverdue) return "OVERDUE";
    if (status.rotationDue) return "DUE SOON";
    return "OK";
  };

  // Lists of secrets for display
  const rotatedSecrets = [
    { name: "JWT_SECRET", description: "JWT signing secret for Supabase stack" },
    { name: "ANON_KEY", description: "Supabase anonymous key (derived from JWT_SECRET)" },
    { name: "SERVICE_ROLE_KEY", description: "Supabase service role key (derived from JWT_SECRET)" },
    { name: "NEXTAUTH_SECRET", description: "NextAuth session signing secret" },
    { name: "AUTH_SECRET", description: "NextAuth v5 secret" },
    { name: "FRONTEND_SECRET", description: "Frontend-to-API authentication secret" },
    { name: "DASHBOARD_PASSWORD", description: "Supabase dashboard password" },
    { name: "POSTGRES_PASSWORD", description: "PostgreSQL superuser password" },
    { name: "LOGFLARE_API_KEY", description: "Logflare logging API key" },
  ];

  const notRotatedSecrets = [
    { name: "OAuth credentials", description: "GitHub, Google OAuth - managed in provider dashboards" },
    { name: "RESEND_API_KEY", description: "Email service - managed in Resend dashboard" },
    { name: "STRIPE_SECRET_KEY", description: "Payment processing - managed in Stripe dashboard" },
    { name: "SNIPARA_API_KEY", description: "Context engine - managed in Snipara dashboard" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (error && !status) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Key className="h-6 w-6 text-muted-foreground" />
            Secret Rotation
          </h1>
          <p className="text-muted-foreground mt-1">
            SOC 2 compliant secret rotation (CC6.1)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchStatus}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => setShowConfirmDialog(true)}
            className="bg-red-600 hover:bg-red-700"
          >
            <Key className="h-4 w-4 mr-2" />
            Rotate Secrets
          </Button>
        </div>
      </div>

      {/* Success/Error Messages */}
      {rotateSuccess && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4 text-emerald-400 flex items-center gap-2">
          <Check className="h-5 w-5" />
          Secrets rotated successfully! All services have been updated.
        </div>
      )}

      {rotateError && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400 flex items-center gap-2">
          <X className="h-5 w-5" />
          {rotateError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Rotation Status
            </CardTitle>
            <CardDescription>
              Current status of internal secret rotation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                {status?.rotationOverdue ? (
                  <AlertTriangle className="h-8 w-8 text-red-400" />
                ) : status?.rotationDue ? (
                  <Clock className="h-8 w-8 text-amber-400" />
                ) : (
                  <Check className="h-8 w-8 text-emerald-400" />
                )}
                <div>
                  <div className={`text-lg font-semibold ${getStatusColor()}`}>
                    {getStatusText()}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {status?.rotationOverdue && status?.daysUntilDue !== null
                      ? `Overdue by ${Math.abs(status.daysUntilDue)} days`
                      : status?.daysUntilDue !== null
                      ? `${status?.daysUntilDue} days until next rotation`
                      : "Never rotated"}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <StatCard
                label="Last Rotated"
                value={formatDate(status?.lastRotatedAt || null)}
                icon={<Calendar className="h-4 w-4" />}
              />
              <StatCard
                label="Rotated By"
                value={status?.lastRotatedBy || "N/A"}
                icon={<Lock className="h-4 w-4" />}
              />
              <StatCard
                label="Total Rotations"
                value={status?.rotationCount || 0}
                icon={<RefreshCw className="h-4 w-4" />}
              />
              <StatCard
                label="Days Since Rotation"
                value={status?.daysSinceRotation ?? "N/A"}
                icon={<Clock className="h-4 w-4" />}
              />
            </div>
          </CardContent>
        </Card>

        {/* Settings Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Rotation Settings
            </CardTitle>
            <CardDescription>
              Configure secret rotation interval (SOC 2 recommends 90 days)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="interval">Rotation Interval</Label>
              <Select value={intervalDays} onValueChange={setIntervalDays}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="60">60 days</SelectItem>
                  <SelectItem value="90">90 days (SOC 2 recommended)</SelectItem>
                  <SelectItem value="180">180 days</SelectItem>
                  <SelectItem value="365">365 days</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                SOC 2 CC6.1 requires regular rotation of cryptographic keys
              </p>
            </div>

            <Button
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="w-full"
            >
              {savingSettings ? (
                <RefreshCw className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Save Settings
            </Button>
          </CardContent>
        </Card>

        {/* Secrets Rotated */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Unlock className="h-5 w-5 text-emerald-400" />
              Secrets That Will Be Rotated
            </CardTitle>
            <CardDescription>
              Internal secrets managed by the rotation script
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {rotatedSecrets.map((secret) => (
                <div
                  key={secret.name}
                  className="flex items-start gap-3 p-2 rounded hover:bg-muted/50"
                >
                  <Key className="h-4 w-4 mt-0.5 text-emerald-400" />
                  <div>
                    <div className="font-mono text-sm">{secret.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {secret.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Secrets Not Rotated */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-amber-400" />
              External Secrets (Not Rotated)
            </CardTitle>
            <CardDescription>
              Managed through external provider dashboards
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {notRotatedSecrets.map((secret) => (
                <div
                  key={secret.name}
                  className="flex items-start gap-3 p-2 rounded hover:bg-muted/50"
                >
                  <Lock className="h-4 w-4 mt-0.5 text-amber-400" />
                  <div>
                    <div className="font-mono text-sm">{secret.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {secret.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" />
              Confirm Secret Rotation
            </DialogTitle>
            <DialogDescription>
              This action will regenerate all internal secrets and update environment files.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-400 mb-1">Warning</p>
                  <ul className="text-muted-foreground space-y-1">
                    <li>• All services will need to be restarted</li>
                    <li>• Active sessions will be invalidated</li>
                    <li>• JWT tokens will need to be re-issued</li>
                    <li>• Backup of old secrets will be created</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <div className="space-y-0.5">
                <Label>Deploy to VPS after rotation</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically deploy updated secrets to production
                </p>
              </div>
              <Switch
                checked={deployToVps}
                onCheckedChange={setDeployToVps}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowConfirmDialog(false)}
              disabled={rotating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRotate}
              disabled={rotating}
              className="bg-red-600 hover:bg-red-700"
            >
              {rotating ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                  Rotating...
                </>
              ) : (
                <>
                  <Key className="h-4 w-4 mr-2" />
                  Yes, Rotate All Secrets
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-muted/50 rounded-lg p-3">
      <div className="flex items-center gap-2 text-muted-foreground mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className="text-sm font-medium truncate">{value}</div>
    </div>
  );
}
