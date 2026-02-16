"use client";

import { useEffect, useState, useCallback } from "react";
import { api, SecurityScan, SecurityScanSchedule, SecurityTestResult } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  Calendar,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  FileText,
} from "lucide-react";

interface SecuritySummary {
  lastScanAt: string | null;
  lastScanStatus: "running" | "completed" | "failed" | null;
  totalScans: number;
  passRate: number;
  criticalIssues: number;
  recommendations: string[];
}

export default function AdminSecurityPage() {
  const [summary, setSummary] = useState<SecuritySummary | null>(null);
  const [scans, setScans] = useState<SecurityScan[]>([]);
  const [schedules, setSchedules] = useState<SecurityScanSchedule[]>([]);
  const [selectedScan, setSelectedScan] = useState<SecurityScan | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const fetchData = useCallback(async () => {
    try {
      const [summaryRes, scansRes, schedulesRes] = await Promise.all([
        api.admin.security.getSummary(),
        api.admin.security.getScans(10),
        api.admin.security.getSchedules(),
      ]);

      setSummary(summaryRes.summary);
      setScans(scansRes.scans);
      setSchedules(schedulesRes.schedules);
    } catch (err) {
      console.error("Failed to fetch security data:", err);
      setError("Failed to load security data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const runScan = async (scanType: "quick" | "full") => {
    setScanning(true);
    setError(null);

    try {
      const result = await api.admin.security.runScan({
        scanType,
        environment: "development",
      });

      // Add to scans list
      setScans((prev) => [result.scan, ...prev]);
      setSelectedScan(result.scan);

      // Refresh summary
      const summaryRes = await api.admin.security.getSummary();
      setSummary(summaryRes.summary);
    } catch (err) {
      console.error("Failed to run scan:", err);
      setError("Failed to run security scan");
    } finally {
      setScanning(false);
    }
  };

  const viewScanDetails = async (scanId: string) => {
    try {
      const result = await api.admin.security.getScan(scanId);
      setSelectedScan(result.scan);
    } catch (err) {
      console.error("Failed to fetch scan details:", err);
    }
  };

  const toggleSchedule = async (scheduleId: string, isActive: boolean) => {
    try {
      await api.admin.security.toggleSchedule(scheduleId, isActive);
      // Update local state
      setSchedules((prev) =>
        prev.map((s) => (s.id === scheduleId ? { ...s, is_active: isActive } : s))
      );
    } catch (err) {
      console.error("Failed to toggle schedule:", err);
      setError("Failed to toggle schedule");
    }
  };

  const toggleCategory = (category: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "passed":
        return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-400" />;
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-yellow-400" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const groupTestsByCategory = (tests: SecurityTestResult[] | undefined) => {
    if (!tests || !Array.isArray(tests)) return {};
    return tests.reduce((acc, test) => {
      if (!test?.category) return acc;
      if (!acc[test.category]) {
        acc[test.category] = [];
      }
      acc[test.category].push(test);
      return acc;
    }, {} as Record<string, SecurityTestResult[]>);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Shield className="h-6 w-6 text-red-400" />
            Security Scanning
          </h1>
          <p className="text-muted-foreground mt-1">
            SOC 2 compliance security testing and vulnerability scanning
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => fetchData()}
            disabled={scanning}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${scanning ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={() => runScan("quick")}
            disabled={scanning}
          >
            <Play className="h-4 w-4 mr-2" />
            Quick Scan
          </Button>
          <Button
            onClick={() => runScan("full")}
            disabled={scanning}
            className="bg-red-600 hover:bg-red-700"
          >
            {scanning ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4 mr-2" />
            )}
            Full Scan
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Last Scan"
          value={summary?.lastScanAt ? formatDate(summary.lastScanAt) : "Never"}
          icon={Clock}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
          subtitle={summary?.lastScanStatus || undefined}
        />
        <SummaryCard
          title="Total Scans"
          value={summary?.totalScans ?? 0}
          icon={FileText}
          color="text-purple-400"
          bgColor="bg-purple-500/10"
        />
        <SummaryCard
          title="Pass Rate"
          value={`${Math.round(summary?.passRate ?? 0)}%`}
          icon={summary?.passRate && summary.passRate >= 90 ? ShieldCheck : ShieldAlert}
          color={summary?.passRate && summary.passRate >= 90 ? "text-emerald-400" : "text-yellow-400"}
          bgColor={summary?.passRate && summary.passRate >= 90 ? "bg-emerald-500/10" : "bg-yellow-500/10"}
        />
        <SummaryCard
          title="Critical Issues"
          value={summary?.criticalIssues ?? 0}
          icon={AlertTriangle}
          color={summary?.criticalIssues && summary.criticalIssues > 0 ? "text-red-400" : "text-emerald-400"}
          bgColor={summary?.criticalIssues && summary.criticalIssues > 0 ? "bg-red-500/10" : "bg-emerald-500/10"}
        />
      </div>

      {/* Recommendations */}
      {summary?.recommendations && summary.recommendations.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-4">
          <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-yellow-400" />
            Recommendations
          </h3>
          <ul className="space-y-2">
            {summary.recommendations.map((rec, idx) => (
              <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                <span className="text-yellow-400">•</span>
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Scans */}
        <div className="bg-card border border-border rounded-lg p-4">
          <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            Recent Scans
          </h3>
          {scans.length === 0 ? (
            <div className="text-muted-foreground text-sm text-center py-8">
              No scans yet. Run a security scan to get started.
            </div>
          ) : (
            <div className="space-y-2">
              {scans.map((scan) => (
                <button
                  key={scan.id}
                  onClick={() => viewScanDetails(scan.id)}
                  className={`w-full text-left p-3 rounded-lg border transition hover:bg-muted/50 ${
                    selectedScan?.id === scan.id
                      ? "border-red-500/50 bg-red-500/5"
                      : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {scan.status === "completed" ? (
                        scan.failedTests > 0 ? (
                          <ShieldAlert className="h-4 w-4 text-red-400" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-emerald-400" />
                        )
                      ) : scan.status === "running" ? (
                        <RefreshCw className="h-4 w-4 text-blue-400 animate-spin" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-400" />
                      )}
                      <span className="text-sm font-medium capitalize">
                        {scan.scanType} Scan
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(scan.startedAt)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="text-emerald-400">{scan.passedTests} passed</span>
                    <span className="text-red-400">{scan.failedTests} failed</span>
                    <span className="text-yellow-400">{scan.warnings} warnings</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scan Schedules */}
        <div className="bg-card border border-border rounded-lg p-4">
          <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-muted-foreground" />
            Scan Schedules
          </h3>
          {schedules.length === 0 ? (
            <div className="text-muted-foreground text-sm text-center py-8">
              No schedules configured. SOC 2 default schedules will be created automatically.
            </div>
          ) : (
            <div className="space-y-2">
              {schedules.map((schedule) => (
                <div
                  key={schedule.id}
                  className="p-3 rounded-lg border border-border"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          schedule.is_active ? "bg-emerald-400" : "bg-muted-foreground"
                        }`}
                      />
                      <span className="text-sm font-medium">{schedule.name}</span>
                    </div>
                    <button
                      onClick={() => toggleSchedule(schedule.id, !schedule.is_active)}
                      className={`text-xs px-2 py-0.5 rounded cursor-pointer hover:opacity-80 transition ${
                        schedule.is_active
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {schedule.is_active ? "Active" : "Inactive"}
                    </button>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground space-y-1">
                    <div>
                      Type: <span className="capitalize">{schedule.scan_type}</span> • Env:{" "}
                      <span className="capitalize">{schedule.environment}</span>
                    </div>
                    <div>Cron: {schedule.schedule_cron}</div>
                    {schedule.next_run_at && (
                      <div>Next run: {formatDate(schedule.next_run_at)}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Scan Details */}
      {selectedScan && (
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium flex items-center gap-2">
              <Shield className="h-5 w-5 text-muted-foreground" />
              Scan Details: {selectedScan.scanType.charAt(0).toUpperCase() + selectedScan.scanType.slice(1)} Scan
            </h3>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-muted-foreground">
                {formatDate(selectedScan.startedAt)}
              </span>
              <span
                className={`px-2 py-0.5 rounded ${
                  selectedScan.status === "completed"
                    ? "bg-emerald-500/10 text-emerald-400"
                    : selectedScan.status === "running"
                    ? "bg-blue-500/10 text-blue-400"
                    : "bg-red-500/10 text-red-400"
                }`}
              >
                {selectedScan.status}
              </span>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-5 gap-4 mb-4">
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <div className="text-2xl font-semibold">{selectedScan.totalTests}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div className="text-center p-3 bg-emerald-500/10 rounded-lg">
              <div className="text-2xl font-semibold text-emerald-400">
                {selectedScan.passedTests}
              </div>
              <div className="text-xs text-emerald-400">Passed</div>
            </div>
            <div className="text-center p-3 bg-red-500/10 rounded-lg">
              <div className="text-2xl font-semibold text-red-400">
                {selectedScan.failedTests}
              </div>
              <div className="text-xs text-red-400">Failed</div>
            </div>
            <div className="text-center p-3 bg-yellow-500/10 rounded-lg">
              <div className="text-2xl font-semibold text-yellow-400">
                {selectedScan.warnings}
              </div>
              <div className="text-xs text-yellow-400">Warnings</div>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <div className="text-2xl font-semibold text-muted-foreground">
                {selectedScan.skipped}
              </div>
              <div className="text-xs text-muted-foreground">Skipped</div>
            </div>
          </div>

          {/* SOC 2 Criteria */}
          {selectedScan.soc2Criteria && selectedScan.soc2Criteria.length > 0 && (
            <div className="mb-4">
              <span className="text-sm text-muted-foreground">SOC 2 Criteria Covered: </span>
              {selectedScan.soc2Criteria.map((c) => (
                <span
                  key={c}
                  className="inline-block text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded mr-1"
                >
                  {c}
                </span>
              ))}
            </div>
          )}

          {/* Test Results by Category */}
          {selectedScan.tests && selectedScan.tests.length > 0 && (
            <div className="space-y-2">
              {Object.entries(groupTestsByCategory(selectedScan.tests)).map(
                ([category, tests]) => (
                  <div key={category} className="border border-border rounded-lg">
                    <button
                      onClick={() => toggleCategory(category)}
                      className="w-full flex items-center justify-between p-3 hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-2">
                        {expandedCategories.has(category) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                        <span className="font-medium capitalize">
                          {category.replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-emerald-400">
                          {tests.filter((t) => t.status === "passed").length} passed
                        </span>
                        <span className="text-red-400">
                          {tests.filter((t) => t.status === "failed").length} failed
                        </span>
                      </div>
                    </button>
                    {expandedCategories.has(category) && (
                      <div className="border-t border-border">
                        {tests.map((test) => (
                          <div
                            key={test.id}
                            className="flex items-start gap-3 p-3 border-b border-border last:border-0"
                          >
                            {getStatusIcon(test.status)}
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium">{test.testName}</div>
                              <div className="text-xs text-muted-foreground mt-1">
                                Expected: {test.expectedBehavior} • Result:{" "}
                                {test.actualResult}
                              </div>
                              {test.responseTime && (
                                <div className="text-xs text-muted-foreground">
                                  Response time: {test.responseTime}ms
                                </div>
                              )}
                              {test.details && (
                                <div className="text-xs text-yellow-400 mt-1">
                                  {test.details}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {/* Recommendations */}
          {selectedScan.recommendations && selectedScan.recommendations.length > 0 && (
            <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
              <h4 className="text-sm font-medium text-yellow-400 mb-2">Recommendations</h4>
              <ul className="space-y-1">
                {selectedScan.recommendations.map((rec, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground">
                    • {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  color,
  bgColor,
  subtitle,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  subtitle?: string;
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold mt-1">{value}</p>
          {subtitle && (
            <p className="text-xs text-muted-foreground capitalize mt-1">{subtitle}</p>
          )}
        </div>
        <div className={`p-3 rounded-lg ${bgColor}`}>
          <Icon className={`h-5 w-5 ${color}`} />
        </div>
      </div>
    </div>
  );
}
