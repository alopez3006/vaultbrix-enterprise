"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Clock,
  RefreshCw,
  Play,
  CheckCircle2,
  XCircle,
  Calendar,
  Bell,
  ChevronRight,
  X,
  AlertTriangle,
  Settings,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

interface ScheduledTask {
  taskName: string;
  description?: string;
  schedule: string;
  enabled: boolean;
  lastRun?: string;
  nextRun?: string;
}

interface TaskLog {
  id: string;
  taskName: string;
  success: boolean;
  message: string;
  details?: Record<string, unknown>;
  executedAt: string;
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  priority: "low" | "normal" | "high" | "critical";
  createdAt: string;
  expiresAt?: string;
}

const SCHEDULE_DESCRIPTIONS: Record<string, string> = {
  "0 0 1 1,4,7,10 *": "Quarterly (1st of Jan, Apr, Jul, Oct)",
  "0 0 7 1,4,7,10 *": "Quarterly (7th of Jan, Apr, Jul, Oct)",
  "0 8 * * *": "Daily at 8:00 AM",
  "0 6 * * *": "Daily at 6:00 AM",
  "0 0 1 * *": "Monthly (1st of each month)",
};

const PRIORITY_COLORS: Record<string, { bg: string; text: string; icon: string }> = {
  low: { bg: "bg-slate-500/10", text: "text-slate-400", icon: "text-slate-400" },
  normal: { bg: "bg-blue-500/10", text: "text-blue-400", icon: "text-blue-400" },
  high: { bg: "bg-yellow-500/10", text: "text-yellow-400", icon: "text-yellow-400" },
  critical: { bg: "bg-red-500/10", text: "text-red-400", icon: "text-red-400" },
};

export default function AdminScheduledTasksPage() {
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [logs, setLogs] = useState<TaskLog[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<TaskLog | null>(null);

  const getAuthHeaders = useCallback(() => {
    const token = localStorage.getItem("vaultbrix_jwt");
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";
      const headers = getAuthHeaders();

      const [tasksRes, logsRes, notificationsRes] = await Promise.all([
        fetch(`${apiUrl}/api/v1/admin/scheduled-tasks`, { headers }).then((r) => r.json()),
        fetch(`${apiUrl}/api/v1/admin/scheduled-tasks/logs?limit=20`, { headers }).then((r) => r.json()),
        fetch(`${apiUrl}/api/v1/admin/scheduled-tasks/notifications`, { headers }).then((r) => r.json()),
      ]);

      setTasks(tasksRes.tasks || []);
      setLogs(logsRes.logs || []);
      setNotifications(notificationsRes.notifications || []);
    } catch (err) {
      console.error("Failed to fetch scheduled tasks data:", err);
      setError("Failed to load scheduled tasks data");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const runTask = async (endpoint: string, taskName: string) => {
    setActionLoading(taskName);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";
      const response = await fetch(`${apiUrl}/api/v1/admin/scheduled-tasks/run/${endpoint}`, {
        method: "POST",
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error("Failed to run task");
      }

      await fetchData();
    } catch (err) {
      console.error("Failed to run task:", err);
      setError(`Failed to run ${taskName}`);
    } finally {
      setActionLoading(null);
    }
  };

  const toggleTask = async (taskName: string, enabled: boolean) => {
    setActionLoading(taskName);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";
      const response = await fetch(`${apiUrl}/api/v1/admin/scheduled-tasks/${taskName}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ enabled }),
      });

      if (!response.ok) {
        throw new Error("Failed to update task");
      }

      await fetchData();
    } catch (err) {
      console.error("Failed to toggle task:", err);
      setError(`Failed to update ${taskName}`);
    } finally {
      setActionLoading(null);
    }
  };

  const dismissNotification = async (id: string) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";
      await fetch(`${apiUrl}/api/v1/admin/scheduled-tasks/notifications/${id}/dismiss`, {
        method: "POST",
        headers: getAuthHeaders(),
      });

      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error("Failed to dismiss notification:", err);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const formatDateShort = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
  };

  const getTaskEndpoint = (taskName: string): string => {
    const endpoints: Record<string, string> = {
      quarterly_access_review: "access-review",
      quarterly_ir_drill_reminder: "ir-drill-reminder",
      daily_overdue_check: "daily",
      daily_ssl_check: "daily",
      monthly_metrics: "monthly-metrics",
    };
    return endpoints[taskName] || taskName;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Clock className="h-6 w-6 text-red-400" />
            Scheduled Tasks
          </h1>
          <p className="text-muted-foreground mt-1">
            SOC 2 Compliance Automation - Automated monitoring and reminders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => fetchData()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => runTask("quarterly", "quarterly_tasks")}
            disabled={actionLoading === "quarterly_tasks"}
            className="bg-red-600 hover:bg-red-700"
          >
            {actionLoading === "quarterly_tasks" ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            Run Quarterly Tasks
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
          {error}
          <button onClick={() => setError(null)} className="ml-2 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Notifications */}
      {notifications.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Active Notifications ({notifications.length})
          </h2>
          <div className="space-y-2">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`p-4 rounded-lg border ${PRIORITY_COLORS[notification.priority].bg} border-border`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className={`h-5 w-5 mt-0.5 ${PRIORITY_COLORS[notification.priority].icon}`} />
                    <div>
                      <div className="font-medium flex items-center gap-2">
                        {notification.title}
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${PRIORITY_COLORS[notification.priority].bg} ${PRIORITY_COLORS[notification.priority].text}`}
                        >
                          {notification.priority}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{notification.message}</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Created: {formatDate(notification.createdAt)}
                        {notification.expiresAt && ` • Expires: ${formatDateShort(notification.expiresAt)}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => dismissNotification(notification.id)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tasks Configuration */}
      <div className="bg-card border border-border rounded-lg">
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-medium flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" />
            Task Configuration
          </h3>
        </div>

        {tasks.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No scheduled tasks configured</p>
            <p className="text-sm mt-1">Run the migration to set up scheduled tasks</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {tasks.map((task) => (
              <div key={task.taskName} className="p-4 hover:bg-muted/30">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-medium">{task.taskName.replace(/_/g, " ")}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs ${
                          task.enabled
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-slate-500/10 text-slate-400"
                        }`}
                      >
                        {task.enabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>

                    {task.description && (
                      <p className="text-sm text-muted-foreground">{task.description}</p>
                    )}

                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {SCHEDULE_DESCRIPTIONS[task.schedule] || task.schedule}
                      </span>
                      {task.lastRun && (
                        <span>Last run: {formatDate(task.lastRun)}</span>
                      )}
                      {task.nextRun && (
                        <span>Next run: {formatDate(task.nextRun)}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runTask(getTaskEndpoint(task.taskName), task.taskName)}
                      disabled={actionLoading === task.taskName}
                    >
                      {actionLoading === task.taskName ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleTask(task.taskName, !task.enabled)}
                      disabled={actionLoading === task.taskName}
                    >
                      {task.enabled ? (
                        <ToggleRight className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <ToggleLeft className="h-5 w-5 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Execution Logs */}
      <div className="bg-card border border-border rounded-lg">
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-medium flex items-center gap-2">
            <Clock className="h-5 w-5 text-muted-foreground" />
            Execution History
            <span className="text-sm text-muted-foreground ml-2">({logs.length})</span>
          </h3>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No execution logs yet</p>
            <p className="text-sm mt-1">Run a task to see execution history</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-4 hover:bg-muted/30 cursor-pointer"
                onClick={() => setSelectedLog(log)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {log.success ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-400" />
                    )}
                    <div>
                      <span className="font-medium">{log.taskName.replace(/_/g, " ")}</span>
                      <p className="text-sm text-muted-foreground">{log.message}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>{formatDate(log.executedAt)}</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg w-full max-w-lg">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                {selectedLog.success ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-400" />
                )}
                {selectedLog.taskName.replace(/_/g, " ")}
              </h2>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <span className="text-sm text-muted-foreground">Status</span>
                <div
                  className={`inline-flex px-2 py-0.5 rounded text-sm ml-2 ${
                    selectedLog.success
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-red-500/10 text-red-400"
                  }`}
                >
                  {selectedLog.success ? "Success" : "Failed"}
                </div>
              </div>

              <div>
                <span className="text-sm text-muted-foreground">Executed At</span>
                <p className="mt-1">{formatDate(selectedLog.executedAt)}</p>
              </div>

              <div>
                <span className="text-sm text-muted-foreground">Message</span>
                <p className="mt-1">{selectedLog.message}</p>
              </div>

              {selectedLog.details && Object.keys(selectedLog.details).length > 0 && (
                <div>
                  <span className="text-sm text-muted-foreground">Details</span>
                  <pre className="mt-1 p-3 bg-muted/30 rounded-lg text-sm overflow-auto">
                    {JSON.stringify(selectedLog.details, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border flex justify-end">
              <Button variant="outline" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
