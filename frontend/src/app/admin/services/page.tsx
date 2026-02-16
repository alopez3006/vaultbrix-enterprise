"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import {
  Server,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  Cpu,
  HardDrive,
  MemoryStick,
  Network,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ServiceHealth {
  name: string;
  key: string;
  status: "healthy" | "unhealthy" | "degraded" | "unknown";
  latency_ms: number | null;
  last_checked: string;
  url?: string;
  error?: string;
  required: boolean;
  description: string;
}

interface VpsHealth {
  timestamp: string;
  hostname: string;
  cpu: {
    cores: number;
    model: string;
    usage_percent: number;
    load_average: {
      one_minute: number;
      five_minutes: number;
      fifteen_minutes: number;
    };
  };
  memory: {
    total_bytes: number;
    used_bytes: number;
    free_bytes: number;
    available_bytes: number;
    usage_percent: number;
    swap_total_bytes: number;
    swap_used_bytes: number;
    swap_usage_percent: number;
  };
  disks: {
    mount_point: string;
    filesystem: string;
    total_bytes: number;
    used_bytes: number;
    available_bytes: number;
    usage_percent: number;
  }[];
  network: {
    name: string;
    rx_bytes: number;
    tx_bytes: number;
    rx_packets: number;
    tx_packets: number;
    rx_errors: number;
    tx_errors: number;
  }[];
  uptime: {
    uptime_seconds: number;
    uptime_formatted: string;
    boot_time: string;
  };
  status: "healthy" | "warning" | "critical";
  alerts: string[];
}

interface ServicesResponse {
  success: boolean;
  services: ServiceHealth[];
  summary: {
    total: number;
    healthy: number;
    unhealthy: number;
    degraded: number;
  };
  vps?: VpsHealth;
  timestamp: string;
}

const REFRESH_OPTIONS = [
  { value: "5000", label: "5 seconds" },
  { value: "10000", label: "10 seconds" },
  { value: "30000", label: "30 seconds" },
];

export default function AdminServicesPage() {
  const [services, setServices] = useState<ServiceHealth[]>([]);
  const [summary, setSummary] = useState<ServicesResponse["summary"] | null>(null);
  const [vps, setVps] = useState<VpsHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshInterval, setRefreshInterval] = useState<string>("10000");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchServices = useCallback(async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) {
      setIsRefreshing(true);
    }

    try {
      const result = await api.admin.getServices();
      setServices(result.services);
      setSummary(result.summary);
      setVps(result.vps || null);
      setLastUpdated(new Date(result.timestamp));
      setError(null);
    } catch (err) {
      console.error("Failed to fetch services:", err);
      setError("Failed to load services health");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  // Auto-refresh with configurable interval
  useEffect(() => {
    const interval = setInterval(() => {
      fetchServices();
    }, parseInt(refreshInterval));

    return () => clearInterval(interval);
  }, [refreshInterval, fetchServices]);

  const handleManualRefresh = () => {
    fetchServices(true);
  };

  const getTimeSinceUpdate = () => {
    if (!lastUpdated) return "Never";
    const seconds = Math.floor((Date.now() - lastUpdated.getTime()) / 1000);
    if (seconds < 5) return "Just now";
    if (seconds < 60) return `${seconds} seconds ago`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  if (error && services.length === 0) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
        {error}
      </div>
    );
  }

  const unhealthyServices = services.filter(
    (s) => s.status === "unhealthy" || s.status === "degraded"
  );
  const hasUnhealthyServices = unhealthyServices.length > 0;

  return (
    <div className="space-y-6">
      {/* Alert Banner */}
      {hasUnhealthyServices && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-red-400 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-red-400 font-medium">
              {unhealthyServices.length} service
              {unhealthyServices.length > 1 ? "s are" : " is"} unhealthy
            </p>
            <p className="text-red-400/70 text-sm">
              {unhealthyServices.map((s) => s.name).join(", ")}
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Server className="h-6 w-6 text-muted-foreground" />
            Services Health
          </h1>
          <p className="text-muted-foreground mt-1 flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Last updated: {getTimeSinceUpdate()}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Auto-refresh:</span>
            <Select value={refreshInterval} onValueChange={setRefreshInterval}>
              <SelectTrigger className="w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REFRESH_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <SummaryCard
            label="Total Services"
            value={summary.total}
            color="text-blue-400"
            bgColor="bg-blue-500/10"
          />
          <SummaryCard
            label="Healthy"
            value={summary.healthy}
            color="text-emerald-400"
            bgColor="bg-emerald-500/10"
          />
          <SummaryCard
            label="Unhealthy"
            value={summary.unhealthy}
            color="text-red-400"
            bgColor="bg-red-500/10"
          />
          <SummaryCard
            label="Degraded/Unknown"
            value={summary.degraded}
            color="text-amber-400"
            bgColor="bg-amber-500/10"
          />
        </div>
      )}

      {/* VPS Health Section */}
      {vps && <VpsHealthSection vps={vps} />}

      {/* Service Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {services.map((service) => (
          <ServiceCard key={service.key} service={service} />
        ))}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
  bgColor,
}: {
  label: string;
  value: number;
  color: string;
  bgColor: string;
}) {
  return (
    <div className={`${bgColor} rounded-lg p-4 text-center`}>
      <div className={`text-2xl font-semibold ${color}`}>{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function ServiceCard({ service }: { service: ServiceHealth }) {
  const statusConfig = {
    healthy: {
      icon: CheckCircle2,
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      borderColor: "border-emerald-500/20",
      label: "Healthy",
    },
    unhealthy: {
      icon: XCircle,
      color: "text-red-400",
      bgColor: "bg-red-500/10",
      borderColor: "border-red-500/20",
      label: "Unhealthy",
    },
    degraded: {
      icon: AlertTriangle,
      color: "text-amber-400",
      bgColor: "bg-amber-500/10",
      borderColor: "border-amber-500/20",
      label: "Degraded",
    },
    unknown: {
      icon: AlertTriangle,
      color: "text-gray-400",
      bgColor: "bg-gray-500/10",
      borderColor: "border-gray-500/20",
      label: "Unknown",
    },
  };

  const config = statusConfig[service.status];
  const StatusIcon = config.icon;

  return (
    <div
      className={`bg-card border ${config.borderColor} rounded-lg p-4 hover:shadow-md transition-shadow`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-medium truncate">{service.name}</h3>
          <p className="text-xs text-muted-foreground truncate">
            {service.description}
          </p>
        </div>
        <div className={`p-2 rounded-lg ${config.bgColor} ml-2 flex-shrink-0`}>
          <StatusIcon className={`h-4 w-4 ${config.color}`} />
        </div>
      </div>

      <div className="space-y-2">
        {/* Status Badge */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.bgColor} ${config.color}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                service.status === "healthy"
                  ? "bg-emerald-400"
                  : service.status === "unhealthy"
                  ? "bg-red-400"
                  : "bg-amber-400"
              }`}
            />
            {config.label}
          </span>
          {service.required && (
            <span className="text-xs text-muted-foreground">(Required)</span>
          )}
        </div>

        {/* Latency */}
        {service.latency_ms !== null && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Zap className="h-3 w-3" />
            <span>{service.latency_ms}ms</span>
          </div>
        )}

        {/* Error Message */}
        {service.error && (
          <div className="text-xs text-red-400 bg-red-500/10 rounded px-2 py-1 truncate">
            {service.error}
          </div>
        )}
      </div>
    </div>
  );
}

// Helper function to format bytes
function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }

  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

// Progress bar component for resource usage
function UsageBar({
  percent,
  label,
  showLabel = true,
}: {
  percent: number;
  label?: string;
  showLabel?: boolean;
}) {
  const getColor = (p: number) => {
    if (p >= 90) return "bg-red-500";
    if (p >= 80) return "bg-amber-500";
    return "bg-emerald-500";
  };

  return (
    <div className="space-y-1">
      {showLabel && label && (
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-medium">{percent.toFixed(1)}%</span>
        </div>
      )}
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full ${getColor(percent)} transition-all duration-300`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  );
}

// VPS Health Section Component
function VpsHealthSection({ vps }: { vps: VpsHealth }) {
  const statusConfig = {
    healthy: {
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      borderColor: "border-emerald-500/20",
      label: "Healthy",
    },
    warning: {
      color: "text-amber-400",
      bgColor: "bg-amber-500/10",
      borderColor: "border-amber-500/20",
      label: "Warning",
    },
    critical: {
      color: "text-red-400",
      bgColor: "bg-red-500/10",
      borderColor: "border-red-500/20",
      label: "Critical",
    },
  };

  const config = statusConfig[vps.status];

  return (
    <div className="space-y-4">
      {/* VPS Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Activity className="h-5 w-5 text-muted-foreground" />
          VPS System Health
        </h2>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.bgColor} ${config.color}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                vps.status === "healthy"
                  ? "bg-emerald-400"
                  : vps.status === "warning"
                  ? "bg-amber-400"
                  : "bg-red-400"
              }`}
            />
            {config.label}
          </span>
          <span className="text-xs text-muted-foreground">
            {vps.hostname} • Uptime: {vps.uptime.uptime_formatted}
          </span>
        </div>
      </div>

      {/* Alerts */}
      {vps.alerts.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              {vps.alerts.map((alert, i) => (
                <p key={i} className="text-sm text-red-400">
                  {alert}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Resource Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CPU Card */}
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Cpu className="h-4 w-4 text-blue-400" />
              </div>
              <span className="font-medium">CPU</span>
            </div>
            <span className="text-lg font-semibold">{vps.cpu.usage_percent}%</span>
          </div>
          <UsageBar percent={vps.cpu.usage_percent} showLabel={false} />
          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            <div className="flex justify-between">
              <span>Cores</span>
              <span>{vps.cpu.cores}</span>
            </div>
            <div className="flex justify-between">
              <span>Load (1m/5m/15m)</span>
              <span>
                {vps.cpu.load_average.one_minute.toFixed(2)} /{" "}
                {vps.cpu.load_average.five_minutes.toFixed(2)} /{" "}
                {vps.cpu.load_average.fifteen_minutes.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Memory Card */}
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <MemoryStick className="h-4 w-4 text-purple-400" />
              </div>
              <span className="font-medium">Memory</span>
            </div>
            <span className="text-lg font-semibold">{vps.memory.usage_percent}%</span>
          </div>
          <UsageBar percent={vps.memory.usage_percent} showLabel={false} />
          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            <div className="flex justify-between">
              <span>Used / Total</span>
              <span>
                {formatBytes(vps.memory.used_bytes)} / {formatBytes(vps.memory.total_bytes)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Available</span>
              <span>{formatBytes(vps.memory.available_bytes)}</span>
            </div>
            {vps.memory.swap_total_bytes > 0 && (
              <div className="flex justify-between">
                <span>Swap</span>
                <span>
                  {formatBytes(vps.memory.swap_used_bytes)} / {formatBytes(vps.memory.swap_total_bytes)} ({vps.memory.swap_usage_percent}%)
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Disk Card */}
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <HardDrive className="h-4 w-4 text-amber-400" />
              </div>
              <span className="font-medium">Disk</span>
            </div>
          </div>
          <div className="space-y-3">
            {vps.disks.slice(0, 3).map((disk, i) => (
              <div key={i}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground truncate max-w-[60%]">
                    {disk.mount_point}
                  </span>
                  <span className="font-medium">{disk.usage_percent}%</span>
                </div>
                <UsageBar percent={disk.usage_percent} showLabel={false} />
                <div className="text-xs text-muted-foreground mt-1">
                  {formatBytes(disk.used_bytes)} / {formatBytes(disk.total_bytes)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Network Card */}
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-cyan-500/10">
                <Network className="h-4 w-4 text-cyan-400" />
              </div>
              <span className="font-medium">Network</span>
            </div>
          </div>
          <div className="space-y-3">
            {vps.network.slice(0, 2).map((iface, i) => (
              <div key={i} className="text-xs">
                <div className="font-medium mb-1">{iface.name}</div>
                <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                  <div>
                    <span className="text-emerald-400">↓</span> {formatBytes(iface.rx_bytes)}
                  </div>
                  <div>
                    <span className="text-blue-400">↑</span> {formatBytes(iface.tx_bytes)}
                  </div>
                </div>
                {(iface.rx_errors > 0 || iface.tx_errors > 0) && (
                  <div className="text-red-400 mt-1">
                    Errors: RX {iface.rx_errors} / TX {iface.tx_errors}
                  </div>
                )}
              </div>
            ))}
            {vps.network.length === 0 && (
              <div className="text-xs text-muted-foreground">No network interfaces detected</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
