"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Shield,
  AlertTriangle,
  FileText,
  LogIn,
  RefreshCw,
  Check,
  X,
  Eye,
  Clock,
  MapPin,
  Loader2,
  Download,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { useSecurity } from "@/hooks/useApi";
import { UpgradePrompt } from "@/components/ui/upgrade-prompt";
import type {
  SecurityAlert,
  AuditLogEntry,
  LoginAttempt,
  AlertSeverity,
  RiskLevel,
  SOC2EventCategory,
} from "@/lib/api";

// Severity color mapping
const severityColors: Record<AlertSeverity, string> = {
  low: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
};

// Risk level color mapping
const riskColors: Record<RiskLevel, string> = {
  low: "bg-slate-500/20 text-slate-400",
  medium: "bg-yellow-500/20 text-yellow-400",
  high: "bg-orange-500/20 text-orange-400",
  critical: "bg-red-500/20 text-red-400",
};

// Alert status colors
const statusColors = {
  open: "bg-blue-500/20 text-blue-400",
  acknowledged: "bg-yellow-500/20 text-yellow-400",
  resolved: "bg-green-500/20 text-green-400",
  false_positive: "bg-slate-500/20 text-slate-400",
};

// Category colors
const categoryColors: Record<SOC2EventCategory, string> = {
  authentication: "bg-blue-500/20 text-blue-400",
  authorization: "bg-purple-500/20 text-purple-400",
  data_access: "bg-emerald-500/20 text-emerald-400",
  configuration: "bg-amber-500/20 text-amber-400",
  security_incident: "bg-red-500/20 text-red-400",
};

export default function SecurityDashboard() {
  const { currentProject } = useProject();
  const {
    overview,
    alerts,
    auditLogs,
    loginHistory,
    loading,
    error,
    fetchOverview,
    fetchAlerts,
    fetchAuditLogs,
    fetchLoginHistory,
    acknowledgeAlert,
    resolveAlert,
    fetchFeatureFlags,
    hasFeature,
  } = useSecurity();

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedAlert, setSelectedAlert] = useState<SecurityAlert | null>(null);
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [resolveStatus, setResolveStatus] = useState<"resolved" | "false_positive">("resolved");
  const [resolveNotes, setResolveNotes] = useState("");

  // Filters
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [riskFilter, setRiskFilter] = useState<string>("all");

  // Fetch feature flags when project changes
  useEffect(() => {
    if (currentProject?.slug) {
      fetchFeatureFlags();
    }
  }, [currentProject?.slug, fetchFeatureFlags]);

  // Fetch data when project changes or tab changes
  useEffect(() => {
    if (currentProject?.slug) {
      if (activeTab === "overview") {
        fetchOverview();
      } else if (activeTab === "alerts") {
        fetchAlerts(severityFilter !== "all" ? { severity: severityFilter as AlertSeverity } : undefined);
      } else if (activeTab === "audit-logs") {
        fetchAuditLogs();
      } else if (activeTab === "login-history") {
        fetchLoginHistory();
      }
    }
  }, [currentProject?.slug, activeTab, severityFilter, fetchOverview, fetchAlerts, fetchAuditLogs, fetchLoginHistory]);

  // Handle acknowledge
  const handleAcknowledge = useCallback(async (alertId: string) => {
    await acknowledgeAlert(alertId);
    fetchAlerts();
  }, [acknowledgeAlert, fetchAlerts]);

  // Handle resolve
  const handleResolve = useCallback(async () => {
    if (!selectedAlert) return;
    await resolveAlert(selectedAlert.id, {
      status: resolveStatus,
      notes: resolveNotes || undefined,
    });
    setResolveDialogOpen(false);
    setSelectedAlert(null);
    setResolveNotes("");
    fetchAlerts();
  }, [selectedAlert, resolveStatus, resolveNotes, resolveAlert, fetchAlerts]);

  // Format timestamp
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  // Format relative time
  const formatRelativeTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  // Empty state
  if (!currentProject) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-medium text-foreground mb-2">No project selected</h3>
          <p className="text-muted-foreground">Select a project to view security monitoring</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Security</h1>
          <p className="text-muted-foreground">
            Monitor security alerts, audit logs, and login activity (SOC 2 CC7.2)
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            if (activeTab === "overview") fetchOverview();
            else if (activeTab === "alerts") fetchAlerts();
            else if (activeTab === "audit-logs") fetchAuditLogs();
            else if (activeTab === "login-history") fetchLoginHistory();
          }}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4 mr-2" />
          )}
          Refresh
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/50 rounded-lg text-destructive">
          {error}
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="alerts" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Alerts
            {overview?.alerts.open ? (
              <Badge className="ml-1 bg-red-500/20 text-red-400">{overview.alerts.open}</Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="audit-logs" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Audit Logs
          </TabsTrigger>
          <TabsTrigger value="login-history" className="flex items-center gap-2">
            <LogIn className="h-4 w-4" />
            Login History
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {loading && !overview ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading security overview...
            </div>
          ) : overview ? (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Open Alerts</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {overview.alerts.open}
                      {overview.alerts.bySeverity.critical > 0 && (
                        <Badge className="bg-red-500/20 text-red-400">
                          {overview.alerts.bySeverity.critical} critical
                        </Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Events (24h)</CardDescription>
                    <CardTitle className="text-3xl">{overview.auditLogs.last24Hours}</CardTitle>
                  </CardHeader>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>High/Critical Events</CardDescription>
                    <CardTitle className="text-3xl text-orange-400">
                      {overview.auditLogs.byRiskLevel.high + overview.auditLogs.byRiskLevel.critical}
                    </CardTitle>
                  </CardHeader>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Avg. Resolution Time</CardDescription>
                    <CardTitle className="text-3xl">
                      {overview.alerts.averageResolutionHours.toFixed(1)}h
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              {/* Critical Alerts */}
              {overview.criticalAlerts.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-400" />
                      Critical Alerts
                    </CardTitle>
                    <CardDescription>Unacknowledged critical and high severity alerts</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {overview.criticalAlerts.map((alert) => (
                        <div
                          key={alert.id}
                          className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30"
                        >
                          <div className="flex items-center gap-3">
                            <Badge className={severityColors[alert.severity]}>
                              {alert.severity}
                            </Badge>
                            <div>
                              <div className="font-medium text-foreground">{alert.title}</div>
                              <div className="text-sm text-muted-foreground">
                                {alert.sourceIp && `IP: ${alert.sourceIp} • `}
                                {formatRelativeTime(alert.createdAt)}
                              </div>
                            </div>
                          </div>
                          {hasFeature("alert_management") && (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAcknowledge(alert.id)}
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Acknowledge
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Events by Category */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Events by Category</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {Object.entries(overview.auditLogs.byCategory).map(([category, count]) => (
                        <div key={category} className="flex items-center justify-between">
                          <Badge className={categoryColors[category as SOC2EventCategory]}>
                            {category.replace("_", " ")}
                          </Badge>
                          <span className="text-foreground font-medium">{count}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Events by Risk Level</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {Object.entries(overview.auditLogs.byRiskLevel).map(([level, count]) => (
                        <div key={level} className="flex items-center justify-between">
                          <Badge className={riskColors[level as RiskLevel]}>
                            {level}
                          </Badge>
                          <span className="text-foreground font-medium">{count}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No security data available
            </div>
          )}
        </TabsContent>

        {/* Alerts Tab */}
        <TabsContent value="alerts" className="space-y-4">
          {/* Upgrade prompt for limited alert access */}
          {!hasFeature("security_alerts_all") && (
            <UpgradePrompt
              feature="All Alert Severities"
              minimumPlan="Pro"
              description="Your current plan only shows critical alerts. Upgrade to see all severity levels."
              variant="banner"
            />
          )}
          {/* Filters */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label>Severity:</Label>
                  <Select value={severityFilter} onValueChange={setSeverityFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Alert List */}
          {loading && alerts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading alerts...
            </div>
          ) : alerts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Shield className="h-12 w-12 mx-auto mb-4 text-emerald-400" />
                <h3 className="text-lg font-medium text-foreground mb-2">No alerts</h3>
                <p className="text-muted-foreground">Your project has no active security alerts</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {alerts.map((alert) => (
                <Card key={alert.id}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Badge className={severityColors[alert.severity]}>
                          {alert.severity}
                        </Badge>
                        <Badge className={statusColors[alert.status]}>
                          {alert.status.replace("_", " ")}
                        </Badge>
                        <div>
                          <div className="font-medium text-foreground">{alert.title}</div>
                          <div className="text-sm text-muted-foreground">
                            {alert.alertType.replace("_", " ")} •{" "}
                            {alert.sourceIp && `IP: ${alert.sourceIp} • `}
                            {formatRelativeTime(alert.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasFeature("alert_management") && alert.status === "open" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAcknowledge(alert.id)}
                          >
                            <Check className="h-4 w-4 mr-1" />
                            Acknowledge
                          </Button>
                        )}
                        {hasFeature("alert_management") && (alert.status === "open" || alert.status === "acknowledged") && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedAlert(alert);
                              setResolveDialogOpen(true);
                            }}
                          >
                            Resolve
                          </Button>
                        )}
                        <Button size="sm" variant="ghost">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    {alert.description && (
                      <p className="mt-2 text-sm text-muted-foreground">{alert.description}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Audit Logs Tab */}
        <TabsContent value="audit-logs" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Label>Category:</Label>
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="authentication">Authentication</SelectItem>
                      <SelectItem value="authorization">Authorization</SelectItem>
                      <SelectItem value="data_access">Data Access</SelectItem>
                      <SelectItem value="configuration">Configuration</SelectItem>
                      <SelectItem value="security_incident">Security Incident</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Label>Risk Level:</Label>
                  <Select value={riskFilter} onValueChange={setRiskFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {hasFeature("audit_log_export") && (
                  <Button variant="outline" size="sm" className="ml-auto">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Log Table */}
          {loading && auditLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading audit logs...
            </div>
          ) : auditLogs.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-medium text-foreground mb-2">No audit logs</h3>
                <p className="text-muted-foreground">No audit log entries found</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Time</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Event</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Category</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Risk</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">IP Address</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">User</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-3 px-4 text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatRelativeTime(log.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-foreground font-medium">
                          {log.eventType.replace(/_/g, " ")}
                        </td>
                        <td className="py-3 px-4">
                          <Badge className={categoryColors[log.eventCategory]}>
                            {log.eventCategory.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge className={riskColors[log.riskLevel]}>
                            {log.riskLevel}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground font-mono text-xs">
                          {log.ipAddress}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {log.userId || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Login History Tab */}
        <TabsContent value="login-history" className="space-y-4">
          {loading && loginHistory.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading login history...
            </div>
          ) : loginHistory.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <LogIn className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-medium text-foreground mb-2">No login history</h3>
                <p className="text-muted-foreground">No login attempts recorded</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Time</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Status</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">IP Address</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Location</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loginHistory.map((attempt) => (
                      <tr key={attempt.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-3 px-4 text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatTime(attempt.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {attempt.success ? (
                            <Badge className="bg-emerald-500/20 text-emerald-400">
                              <Check className="h-3 w-3 mr-1" />
                              Success
                            </Badge>
                          ) : (
                            <Badge className="bg-red-500/20 text-red-400">
                              <X className="h-3 w-3 mr-1" />
                              Failed
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground font-mono text-xs">
                          {attempt.ipAddress}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {attempt.geoLocation ? (
                            <div className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {attempt.geoLocation.city}, {attempt.geoLocation.country}
                            </div>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground text-xs">
                          {attempt.failureReason || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Resolve Alert Dialog */}
      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Alert</DialogTitle>
            <DialogDescription>
              Mark this alert as resolved or false positive
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Resolution Type</Label>
              <Select
                value={resolveStatus}
                onValueChange={(v) => setResolveStatus(v as "resolved" | "false_positive")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="false_positive">False Positive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Textarea
                value={resolveNotes}
                onChange={(e) => setResolveNotes(e.target.value)}
                placeholder="Add resolution notes..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleResolve} className="bg-emerald-600 hover:bg-emerald-700">
              Resolve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
