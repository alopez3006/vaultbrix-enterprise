"use client";

import { useEffect, useState, useCallback } from "react";
import {
  api,
  IncidentResponseDrill,
  DrillStats,
  DrillTemplate,
  DrillType,
  DrillScenario,
  DrillStatus,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  FileText,
  RefreshCw,
  Plus,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Users,
  AlertTriangle,
  ChevronRight,
  X,
  Target,
} from "lucide-react";

const SCENARIO_LABELS: Record<DrillScenario, string> = {
  data_breach: "Data Breach",
  ransomware: "Ransomware",
  ddos: "DDoS Attack",
  insider_threat: "Insider Threat",
  service_outage: "Service Outage",
  credential_compromise: "Credential Compromise",
  supply_chain_attack: "Supply Chain Attack",
  phishing_attack: "Phishing Attack",
};

const TYPE_LABELS: Record<DrillType, string> = {
  tabletop: "Tabletop",
  simulation: "Simulation",
  full_exercise: "Full Exercise",
};

const STATUS_COLORS: Record<DrillStatus, { bg: string; text: string }> = {
  scheduled: { bg: "bg-blue-500/10", text: "text-blue-400" },
  in_progress: { bg: "bg-yellow-500/10", text: "text-yellow-400" },
  completed: { bg: "bg-emerald-500/10", text: "text-emerald-400" },
  cancelled: { bg: "bg-red-500/10", text: "text-red-400" },
};

export default function AdminIRDrillsPage() {
  const [drills, setDrills] = useState<IncidentResponseDrill[]>([]);
  const [stats, setStats] = useState<DrillStats | null>(null);
  const [templates, setTemplates] = useState<DrillTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedDrill, setSelectedDrill] = useState<IncidentResponseDrill | null>(null);
  const [statusFilter, setStatusFilter] = useState<DrillStatus | "">("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [drillsRes, statsRes, templatesRes] = await Promise.all([
        api.admin.irDrills.list({ status: statusFilter || undefined, limit: 50 }),
        api.admin.irDrills.getStats(),
        api.admin.irDrills.getTemplates(),
      ]);

      setDrills(drillsRes.drills);
      setStats(statsRes.stats);
      setTemplates(templatesRes.templates);
    } catch (err) {
      console.error("Failed to fetch IR drill data:", err);
      setError("Failed to load drill data");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStartDrill = async (drillId: string) => {
    setActionLoading(drillId);
    try {
      await api.admin.irDrills.start(drillId);
      await fetchData();
    } catch (err) {
      console.error("Failed to start drill:", err);
      setError("Failed to start drill");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelDrill = async (drillId: string) => {
    const reason = prompt("Enter cancellation reason:");
    if (!reason) return;

    setActionLoading(drillId);
    try {
      await api.admin.irDrills.cancel(drillId, reason);
      await fetchData();
    } catch (err) {
      console.error("Failed to cancel drill:", err);
      setError("Failed to cancel drill");
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString();
  };

  const formatDateShort = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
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
            <FileText className="h-6 w-6 text-red-400" />
            Incident Response Drills
          </h1>
          <p className="text-muted-foreground mt-1">
            SOC 2 CC7.4 - Test and document incident response procedures
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => fetchData()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => setShowScheduleModal(true)}
            className="bg-red-600 hover:bg-red-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Schedule Drill
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatsCard
          title="Total Drills"
          value={stats?.totalDrills ?? 0}
          icon={FileText}
          color="text-blue-400"
          bgColor="bg-blue-500/10"
        />
        <StatsCard
          title="Completed"
          value={stats?.completedDrills ?? 0}
          icon={CheckCircle2}
          color="text-emerald-400"
          bgColor="bg-emerald-500/10"
        />
        <StatsCard
          title="Avg Detection"
          value={`${Math.round(stats?.avgDetectionTimeMinutes ?? 0)}m`}
          icon={Clock}
          color="text-yellow-400"
          bgColor="bg-yellow-500/10"
        />
        <StatsCard
          title="Avg Response"
          value={`${Math.round(stats?.avgResponseTimeMinutes ?? 0)}m`}
          icon={Target}
          color="text-purple-400"
          bgColor="bg-purple-500/10"
        />
        <StatsCard
          title="Next Drill"
          value={stats?.nextDrill ? formatDateShort(stats.nextDrill) : "None"}
          icon={Calendar}
          color="text-red-400"
          bgColor="bg-red-500/10"
        />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <label className="text-sm text-muted-foreground">Filter by status:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as DrillStatus | "")}
          className="px-3 py-1.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
        >
          <option value="">All</option>
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Drills List */}
      <div className="bg-card border border-border rounded-lg">
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-medium flex items-center gap-2">
            <Calendar className="h-5 w-5 text-muted-foreground" />
            Drill Schedule
            <span className="text-sm text-muted-foreground ml-2">
              ({drills.length})
            </span>
          </h3>
        </div>

        {drills.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No drills found</p>
            <p className="text-sm mt-1">
              Schedule your first incident response drill to start testing
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {drills.map((drill) => (
              <div
                key={drill.id}
                className="p-4 hover:bg-muted/30 cursor-pointer"
                onClick={() => setSelectedDrill(drill)}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="font-medium">{drill.drillName}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs ${
                          STATUS_COLORS[drill.status].bg
                        } ${STATUS_COLORS[drill.status].text}`}
                      >
                        {drill.status.replace("_", " ")}
                      </span>
                      <span className="px-2 py-0.5 rounded text-xs bg-muted text-muted-foreground">
                        {TYPE_LABELS[drill.drillType]}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {SCENARIO_LABELS[drill.scenario]}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(drill.scheduledAt)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {drill.status === "completed"
                          ? `${drill.participants?.length || 0}/${drill.invitedParticipants?.length || 0} participated`
                          : `${drill.invitedParticipants?.length || drill.participants?.length || 0} invited`}
                      </span>
                    </div>

                    {drill.status === "completed" && (
                      <div className="flex items-center gap-4 text-sm">
                        {drill.detectionTimeMinutes !== undefined && (
                          <span className="text-emerald-400">
                            Detection: {drill.detectionTimeMinutes}m
                          </span>
                        )}
                        {drill.responseTimeMinutes !== undefined && (
                          <span className="text-blue-400">
                            Response: {drill.responseTimeMinutes}m
                          </span>
                        )}
                        {drill.containmentTimeMinutes !== undefined && (
                          <span className="text-purple-400">
                            Containment: {drill.containmentTimeMinutes}m
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {drill.status === "scheduled" && (
                      <>
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartDrill(drill.id);
                          }}
                          disabled={actionLoading === drill.id}
                          className="bg-emerald-600 hover:bg-emerald-700"
                        >
                          {actionLoading === drill.id ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancelDrill(drill.id);
                          }}
                          disabled={actionLoading === drill.id}
                          className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                    {drill.status === "in_progress" && (
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDrill(drill);
                        }}
                        className="bg-yellow-600 hover:bg-yellow-700"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Complete
                      </Button>
                    )}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Templates Info */}
      <div className="bg-card border border-border rounded-lg p-4">
        <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          Available Drill Scenarios
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {templates.map((template) => (
            <div
              key={template.scenario}
              className="p-3 bg-muted/30 rounded-lg text-sm"
            >
              <div className="font-medium">{SCENARIO_LABELS[template.scenario]}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {TYPE_LABELS[template.type]} - {template.durationMinutes}m
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Schedule Modal */}
      {showScheduleModal && (
        <ScheduleDrillModal
          templates={templates}
          onClose={() => setShowScheduleModal(false)}
          onScheduled={() => {
            setShowScheduleModal(false);
            fetchData();
          }}
        />
      )}

      {/* Drill Detail Modal */}
      {selectedDrill && (
        <DrillDetailModal
          drill={selectedDrill}
          onClose={() => setSelectedDrill(null)}
          onUpdated={() => {
            setSelectedDrill(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

function StatsCard({
  title,
  value,
  icon: Icon,
  color,
  bgColor,
}: {
  title: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${bgColor}`}>
          <Icon className={`h-5 w-5 ${color}`} />
        </div>
      </div>
    </div>
  );
}

function ScheduleDrillModal({
  templates,
  onClose,
  onScheduled,
}: {
  templates: DrillTemplate[];
  onClose: () => void;
  onScheduled: () => void;
}) {
  const [formData, setFormData] = useState({
    drillName: "",
    drillType: "tabletop" as DrillType,
    scenario: "data_breach" as DrillScenario,
    scheduledAt: "",
    facilitator: "",
    participants: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await api.admin.irDrills.schedule({
        drillName: formData.drillName,
        drillType: formData.drillType,
        scenario: formData.scenario,
        scheduledAt: new Date(formData.scheduledAt).toISOString(),
        facilitator: formData.facilitator,
        participants: formData.participants
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p),
      });
      onScheduled();
    } catch (err) {
      console.error("Failed to schedule drill:", err);
      setError("Failed to schedule drill");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-lg font-semibold">Schedule New Drill</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">Drill Name</label>
            <input
              type="text"
              required
              value={formData.drillName}
              onChange={(e) =>
                setFormData({ ...formData, drillName: e.target.value })
              }
              placeholder="Q1 Data Breach Drill"
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Type</label>
              <select
                value={formData.drillType}
                onChange={(e) =>
                  setFormData({ ...formData, drillType: e.target.value as DrillType })
                }
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
              >
                {Object.entries(TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Scenario</label>
              <select
                value={formData.scenario}
                onChange={(e) =>
                  setFormData({ ...formData, scenario: e.target.value as DrillScenario })
                }
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
              >
                {Object.entries(SCENARIO_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Scheduled Date/Time</label>
            <input
              type="datetime-local"
              required
              value={formData.scheduledAt}
              onChange={(e) =>
                setFormData({ ...formData, scheduledAt: e.target.value })
              }
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Facilitator Email</label>
            <input
              type="email"
              required
              value={formData.facilitator}
              onChange={(e) =>
                setFormData({ ...formData, facilitator: e.target.value })
              }
              placeholder="security@starbox-group.com"
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Participant Emails (comma-separated)
            </label>
            <textarea
              required
              value={formData.participants}
              onChange={(e) =>
                setFormData({ ...formData, participants: e.target.value })
              }
              placeholder="dev@starbox-group.com, ops@starbox-group.com"
              rows={3}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-red-600 hover:bg-red-700"
            >
              {submitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Schedule Drill
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DrillDetailModal({
  drill,
  onClose,
  onUpdated,
}: {
  drill: IncidentResponseDrill;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [completing, setCompleting] = useState(false);
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [completeData, setCompleteData] = useState({
    actualParticipants: drill.invitedParticipants?.join(", ") || drill.participants?.join(", ") || "",
    detectionTimeMinutes: "",
    responseTimeMinutes: "",
    containmentTimeMinutes: "",
    recoveryTimeMinutes: "",
    findings: "",
    improvements: "",
    notes: "",
  });
  const [error, setError] = useState<string | null>(null);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompleting(true);
    setError(null);

    try {
      await api.admin.irDrills.complete(drill.id, {
        actualParticipants: completeData.actualParticipants
          ? completeData.actualParticipants.split(",").map((p) => p.trim()).filter((p) => p)
          : undefined,
        detectionTimeMinutes: completeData.detectionTimeMinutes
          ? parseInt(completeData.detectionTimeMinutes)
          : undefined,
        responseTimeMinutes: completeData.responseTimeMinutes
          ? parseInt(completeData.responseTimeMinutes)
          : undefined,
        containmentTimeMinutes: completeData.containmentTimeMinutes
          ? parseInt(completeData.containmentTimeMinutes)
          : undefined,
        recoveryTimeMinutes: completeData.recoveryTimeMinutes
          ? parseInt(completeData.recoveryTimeMinutes)
          : undefined,
        findings: completeData.findings
          ? completeData.findings.split("\n").filter((f) => f.trim())
          : undefined,
        improvements: completeData.improvements
          ? completeData.improvements.split("\n").filter((f) => f.trim())
          : undefined,
        notes: completeData.notes || undefined,
      });
      onUpdated();
    } catch (err) {
      console.error("Failed to complete drill:", err);
      setError("Failed to complete drill");
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-lg font-semibold">{drill.drillName}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-sm text-muted-foreground">Status</span>
              <div
                className={`inline-flex px-2 py-0.5 rounded text-sm ml-2 ${
                  STATUS_COLORS[drill.status].bg
                } ${STATUS_COLORS[drill.status].text}`}
              >
                {drill.status.replace("_", " ")}
              </div>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Type</span>
              <span className="ml-2">{TYPE_LABELS[drill.drillType]}</span>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Scenario</span>
              <span className="ml-2">{SCENARIO_LABELS[drill.scenario]}</span>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Scheduled</span>
              <span className="ml-2">{new Date(drill.scheduledAt).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Facilitator</span>
              <span className="ml-2">{drill.facilitator}</span>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Invited</span>
              <span className="ml-2">{drill.invitedParticipants?.length || drill.participants?.length || 0}</span>
            </div>
            {drill.status === "completed" && (
              <div>
                <span className="text-sm text-muted-foreground">Participated</span>
                <span className="ml-2">
                  {drill.participants?.length || 0}
                  {(drill.invitedParticipants?.length || 0) > 0 && (
                    <span className="text-muted-foreground ml-1">
                      ({Math.round(((drill.participants?.length || 0) / (drill.invitedParticipants?.length || 1)) * 100)}%)
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          {drill.status === "completed" && (
            <div className="border-t border-border pt-4 space-y-3">
              <h3 className="font-medium">Results</h3>
              <div className="grid grid-cols-4 gap-3">
                <div className="text-center p-3 bg-muted/30 rounded-lg">
                  <div className="text-xl font-semibold text-emerald-400">
                    {drill.detectionTimeMinutes ?? "N/A"}m
                  </div>
                  <div className="text-xs text-muted-foreground">Detection</div>
                </div>
                <div className="text-center p-3 bg-muted/30 rounded-lg">
                  <div className="text-xl font-semibold text-blue-400">
                    {drill.responseTimeMinutes ?? "N/A"}m
                  </div>
                  <div className="text-xs text-muted-foreground">Response</div>
                </div>
                <div className="text-center p-3 bg-muted/30 rounded-lg">
                  <div className="text-xl font-semibold text-purple-400">
                    {drill.containmentTimeMinutes ?? "N/A"}m
                  </div>
                  <div className="text-xs text-muted-foreground">Containment</div>
                </div>
                <div className="text-center p-3 bg-muted/30 rounded-lg">
                  <div className="text-xl font-semibold text-yellow-400">
                    {drill.recoveryTimeMinutes ?? "N/A"}m
                  </div>
                  <div className="text-xs text-muted-foreground">Recovery</div>
                </div>
              </div>

              {drill.findings && drill.findings.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Findings</h4>
                  <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                    {drill.findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {drill.improvements && drill.improvements.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Improvements</h4>
                  <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                    {drill.improvements.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {drill.notes && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Notes</h4>
                  <p className="text-sm text-muted-foreground">{drill.notes}</p>
                </div>
              )}
            </div>
          )}

          {drill.status === "in_progress" && (
            <div className="border-t border-border pt-4">
              {!showCompleteForm ? (
                <Button
                  onClick={() => setShowCompleteForm(true)}
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Complete Drill
                </Button>
              ) : (
                <form onSubmit={handleComplete} className="space-y-4">
                  <h3 className="font-medium">Complete Drill</h3>

                  {error && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
                      {error}
                    </div>
                  )}

                  <div>
                    <label className="block text-sm mb-1">
                      Actual Participants (comma-separated)
                    </label>
                    <textarea
                      value={completeData.actualParticipants}
                      onChange={(e) =>
                        setCompleteData({
                          ...completeData,
                          actualParticipants: e.target.value,
                        })
                      }
                      rows={2}
                      placeholder="Remove anyone who didn't attend"
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Pre-filled with invited participants. Remove those who didn't attend.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm mb-1">Detection Time (min)</label>
                      <input
                        type="number"
                        min="0"
                        value={completeData.detectionTimeMinutes}
                        onChange={(e) =>
                          setCompleteData({
                            ...completeData,
                            detectionTimeMinutes: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-1">Response Time (min)</label>
                      <input
                        type="number"
                        min="0"
                        value={completeData.responseTimeMinutes}
                        onChange={(e) =>
                          setCompleteData({
                            ...completeData,
                            responseTimeMinutes: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-1">Containment Time (min)</label>
                      <input
                        type="number"
                        min="0"
                        value={completeData.containmentTimeMinutes}
                        onChange={(e) =>
                          setCompleteData({
                            ...completeData,
                            containmentTimeMinutes: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-1">Recovery Time (min)</label>
                      <input
                        type="number"
                        min="0"
                        value={completeData.recoveryTimeMinutes}
                        onChange={(e) =>
                          setCompleteData({
                            ...completeData,
                            recoveryTimeMinutes: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm mb-1">Findings (one per line)</label>
                    <textarea
                      value={completeData.findings}
                      onChange={(e) =>
                        setCompleteData({ ...completeData, findings: e.target.value })
                      }
                      rows={3}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1">Improvements (one per line)</label>
                    <textarea
                      value={completeData.improvements}
                      onChange={(e) =>
                        setCompleteData({ ...completeData, improvements: e.target.value })
                      }
                      rows={3}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1">Notes</label>
                    <textarea
                      value={completeData.notes}
                      onChange={(e) =>
                        setCompleteData({ ...completeData, notes: e.target.value })
                      }
                      rows={2}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowCompleteForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={completing}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {completing ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                      )}
                      Complete Drill
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
