"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import {
  Bell,
  RefreshCw,
  Send,
  Check,
  X,
  AlertTriangle,
  Mail,
  Clock,
  Activity,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

interface AlertSettings {
  alertEmail: string | null;
  alertEmailConfigured: boolean;
  cooldownMinutes: number;
  alertOnRecovery: boolean;
  alertRequiredOnly: boolean;
}

interface AlertState {
  lastCheckAt: string | null;
  lastAlertAt: string | null;
  currentlyUnhealthy: string[];
  totalAlertsSent: number;
  totalRecoveriesSent: number;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<AlertSettings | null>(null);
  const [state, setState] = useState<AlertState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [checkingNow, setCheckingNow] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testSuccess, setTestSuccess] = useState<boolean | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  // Form state
  const [email, setEmail] = useState("");
  const [cooldown, setCooldown] = useState("15");
  const [alertOnRecovery, setAlertOnRecovery] = useState(true);
  const [alertRequiredOnly, setAlertRequiredOnly] = useState(true);

  const fetchSettings = useCallback(async () => {
    try {
      const result = await api.admin.alerting.getSettings();
      setSettings(result.settings);
      setState(result.state);

      // Initialize form values
      setEmail(result.settings.alertEmail || "");
      setCooldown(String(result.settings.cooldownMinutes));
      setAlertOnRecovery(result.settings.alertOnRecovery);
      setAlertRequiredOnly(result.settings.alertRequiredOnly);

      setError(null);
    } catch (err) {
      console.error("Failed to fetch alerting settings:", err);
      setError("Failed to load alerting settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);

    try {
      await api.admin.alerting.updateSettings({
        admin_alert_email: email,
        alert_cooldown_minutes: parseInt(cooldown),
        alert_on_recovery: alertOnRecovery,
        alert_required_services_only: alertRequiredOnly,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      await fetchSettings(); // Refresh settings
    } catch (err) {
      console.error("Failed to save settings:", err);
      setError("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!email) {
      setTestError("Please enter an email address first");
      return;
    }

    setSendingTest(true);
    setTestSuccess(null);
    setTestError(null);

    try {
      const result = await api.admin.alerting.sendTestAlert(email);
      if (result.success) {
        setTestSuccess(true);
        setTimeout(() => setTestSuccess(null), 5000);
      } else {
        setTestError(result.error || "Failed to send test email");
      }
    } catch (err) {
      console.error("Failed to send test alert:", err);
      setTestError("Failed to send test alert");
    } finally {
      setSendingTest(false);
    }
  };

  const handleCheckNow = async () => {
    setCheckingNow(true);

    try {
      const result = await api.admin.alerting.checkNow();
      await fetchSettings(); // Refresh to show updated state

      // Show result as a temporary message
      if (result.result.alertSent) {
        setTestSuccess(true);
        setTimeout(() => setTestSuccess(null), 3000);
      }
    } catch (err) {
      console.error("Failed to run health check:", err);
    } finally {
      setCheckingNow(false);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (error && !settings) {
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
            <Bell className="h-6 w-6 text-muted-foreground" />
            Alert Settings
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure email alerts for service health monitoring
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCheckNow}
            disabled={checkingNow}
          >
            <Activity
              className={`h-4 w-4 mr-2 ${checkingNow ? "animate-pulse" : ""}`}
            />
            Check Now
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchSettings}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Email Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Alert Email Configuration
            </CardTitle>
            <CardDescription>
              Set the email address that will receive health alerts when services go down or recover.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Alert Email Address</Label>
              <div className="flex gap-2">
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  onClick={handleSendTest}
                  disabled={sendingTest || !email}
                >
                  {sendingTest ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="ml-2 hidden sm:inline">Test</span>
                </Button>
              </div>
              {testSuccess === true && (
                <p className="text-sm text-emerald-400 flex items-center gap-1">
                  <Check className="h-4 w-4" />
                  Test email sent successfully
                </p>
              )}
              {testError && (
                <p className="text-sm text-red-400 flex items-center gap-1">
                  <X className="h-4 w-4" />
                  {testError}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Leave empty to use the ADMIN_ALERT_EMAIL environment variable
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cooldown">Alert Cooldown</Label>
              <Select value={cooldown} onValueChange={setCooldown}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 minutes</SelectItem>
                  <SelectItem value="10">10 minutes</SelectItem>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                Minimum time between alert emails for the same issue
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Alert Options */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5" />
              Alert Options
            </CardTitle>
            <CardDescription>
              Configure which events trigger alerts and notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Alert on Recovery</Label>
                <p className="text-sm text-muted-foreground">
                  Send notification when services recover after being down
                </p>
              </div>
              <Switch
                checked={alertOnRecovery}
                onCheckedChange={setAlertOnRecovery}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Required Services Only</Label>
                <p className="text-sm text-muted-foreground">
                  Only alert for critical services (postgres, kong, auth, supavisor)
                </p>
              </div>
              <Switch
                checked={alertRequiredOnly}
                onCheckedChange={setAlertRequiredOnly}
              />
            </div>

            <div className="pt-4 border-t border-border">
              <Button onClick={handleSave} disabled={saving} className="w-full">
                {saving ? (
                  <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                ) : saveSuccess ? (
                  <Check className="h-4 w-4 mr-2" />
                ) : null}
                {saveSuccess ? "Saved!" : "Save Settings"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Current State */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Alert State & Statistics
            </CardTitle>
            <CardDescription>
              Current health monitoring state and alert history.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <StatCard
                label="Last Check"
                value={formatDate(state?.lastCheckAt || null)}
                color="text-blue-400"
              />
              <StatCard
                label="Last Alert Sent"
                value={formatDate(state?.lastAlertAt || null)}
                color="text-amber-400"
              />
              <StatCard
                label="Currently Unhealthy"
                value={state?.currentlyUnhealthy?.length || 0}
                color={
                  (state?.currentlyUnhealthy?.length || 0) > 0
                    ? "text-red-400"
                    : "text-emerald-400"
                }
              />
              <StatCard
                label="Total Alerts Sent"
                value={state?.totalAlertsSent || 0}
                color="text-amber-400"
              />
              <StatCard
                label="Recovery Notifications"
                value={state?.totalRecoveriesSent || 0}
                color="text-emerald-400"
              />
            </div>

            {state?.currentlyUnhealthy && state.currentlyUnhealthy.length > 0 && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
                <div className="flex items-center gap-2 text-red-400 font-medium mb-2">
                  <AlertTriangle className="h-4 w-4" />
                  Currently Unhealthy Services
                </div>
                <div className="flex flex-wrap gap-2">
                  {state.currentlyUnhealthy.map((service) => (
                    <span
                      key={service}
                      className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-sm"
                    >
                      {service}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-muted/50 rounded-lg p-4">
      <div className={`text-lg font-semibold ${color}`}>{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}
