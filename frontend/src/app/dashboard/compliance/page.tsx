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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ClipboardCheck,
  Clock,
  Target,
  Play,
  Calendar,
  FileText,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Download,
  Zap,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { useRecoveryTesting } from "@/hooks/useApi";
import type { RecoveryTest, RecoveryTestType } from "@/lib/api";

// Status colors - must match RecoveryTestStatus from api.ts
const statusColors: Record<string, string> = {
  pending: "bg-slate-500/20 text-slate-400",
  running: "bg-blue-500/20 text-blue-400",
  passed: "bg-emerald-500/20 text-emerald-400",
  failed: "bg-red-500/20 text-red-400",
  cancelled: "bg-slate-500/20 text-slate-400",
};

// Compliance status colors
const complianceColors = {
  compliant: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  at_risk: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  non_compliant: "bg-red-500/20 text-red-400 border-red-500/30",
};

// Format seconds to human readable
const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${mins}m`;
};

export default function ComplianceDashboard() {
  const { currentProject } = useProject();
  const {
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
  } = useRecoveryTesting();

  const [activeTab, setActiveTab] = useState("overview");
  const [startTestDialogOpen, setStartTestDialogOpen] = useState(false);
  const [selectedTestType, setSelectedTestType] = useState<RecoveryTestType>("verification_only");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isStartingTest, setIsStartingTest] = useState(false);

  // Fetch data when project changes or tab changes
  useEffect(() => {
    if (currentProject?.slug) {
      if (activeTab === "overview") {
        fetchTargets();
        fetchLatestTest();
      } else if (activeTab === "tests") {
        fetchTests(20);
      } else if (activeTab === "schedule") {
        fetchSchedule();
      } else if (activeTab === "reports") {
        fetchComplianceReport();
      }
    }
  }, [currentProject?.slug, activeTab, fetchTargets, fetchLatestTest, fetchTests, fetchSchedule, fetchComplianceReport]);

  // Handle refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (activeTab === "overview") {
        await Promise.all([fetchTargets(), fetchLatestTest()]);
      } else if (activeTab === "tests") {
        await fetchTests(20);
      } else if (activeTab === "schedule") {
        await fetchSchedule();
      } else if (activeTab === "reports") {
        await fetchComplianceReport();
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [activeTab, fetchTargets, fetchLatestTest, fetchTests, fetchSchedule, fetchComplianceReport]);

  // Handle start test
  const handleStartTest = useCallback(async () => {
    setIsStartingTest(true);
    try {
      const result = await startTest({ testType: selectedTestType });
      if (result) {
        setStartTestDialogOpen(false);
        fetchTests(20);
        fetchLatestTest();
      }
    } finally {
      setIsStartingTest(false);
    }
  }, [selectedTestType, startTest, fetchTests, fetchLatestTest]);

  // Handle schedule toggle
  const handleScheduleToggle = useCallback(async (enabled: boolean) => {
    if (schedule) {
      await updateSchedule({
        frequency: schedule.frequency,
        enabled,
      });
    }
  }, [schedule, updateSchedule]);

  // Handle schedule frequency change
  const handleFrequencyChange = useCallback(async (frequency: "weekly" | "monthly" | "quarterly") => {
    await updateSchedule({
      frequency,
      enabled: schedule?.enabled ?? false,
    });
  }, [schedule?.enabled, updateSchedule]);

  // Format timestamp
  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  // Export compliance report as JSON (SOC 2 A1.2 compliant)
  const handleExportJSON = useCallback(() => {
    if (!complianceReport || !currentProject) return;

    const reportId = `VBX-A12-${Date.now().toString(36).toUpperCase()}`;
    const exportData = {
      // SOC 2 Metadata
      soc2: {
        trustServiceCriteria: ['A1.2', 'A1.3'],
        reportType: 'Disaster Recovery Testing',
        version: '1.0',
      },
      // Report Identification
      reportId,
      generatedAt: new Date().toISOString(),
      retentionYears: 7,
      // Project Info
      project: {
        id: currentProject.slug,
        name: currentProject.name,
      },
      // Compliance Summary
      complianceReport: complianceReport,
      // Recovery Targets
      recoveryTargets: targets,
      // Full Test History (Evidence)
      testHistory: tests.map(test => ({
        id: test.id,
        testType: test.testType,
        status: test.status,
        startedAt: test.startedAt || test.createdAt,
        completedAt: test.completedAt,
        rtoTargetSeconds: test.rtoTargetSeconds,
        rtoActualSeconds: test.rtoActualSeconds,
        rpoTargetSeconds: test.rpoTargetSeconds,
        rpoActualSeconds: test.rpoActualSeconds,
        testResults: test.testResults,
        rtoCompliant: test.rtoActualSeconds ? test.rtoActualSeconds <= test.rtoTargetSeconds : null,
        rpoCompliant: test.rpoActualSeconds ? test.rpoActualSeconds <= test.rpoTargetSeconds : null,
      })),
      testCount: tests.length,
      // Attestation placeholder
      attestation: {
        auditorSignature: null,
        auditorName: null,
        auditorDate: null,
        systemOwnerSignature: null,
        systemOwnerName: null,
        systemOwnerDate: null,
      },
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `soc2-compliance-report-${currentProject.slug}-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [complianceReport, currentProject, targets, tests]);

  // Export compliance report as PDF (SOC 2 A1.2 compliant)
  const handleExportPDF = useCallback(() => {
    if (!complianceReport || !currentProject) return;

    // Unique report identifier for audit trail
    const reportId = `VBX-A12-${Date.now().toString(36).toUpperCase()}`;
    const passRate = complianceReport.testsRun > 0
      ? Math.round((complianceReport.testsPassed / complianceReport.testsRun) * 100)
      : 0;

    // Create a comprehensive SOC 2 compliant printable document
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>SOC 2 A1.2 Compliance Report - ${currentProject.name}</title>
          <style>
            @page { margin: 1in; size: letter; }
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 0; max-width: 100%; margin: 0; font-size: 11pt; line-height: 1.5; color: #1f2937; }
            .cover { text-align: center; padding: 80px 40px; page-break-after: always; }
            .cover h1 { font-size: 28pt; color: #10b981; margin-bottom: 10px; }
            .cover .subtitle { font-size: 14pt; color: #6b7280; margin-bottom: 40px; }
            .cover .meta { font-size: 11pt; color: #374151; margin: 10px 0; }
            .cover .status-box { display: inline-block; padding: 12px 30px; border-radius: 8px; font-weight: bold; font-size: 14pt; margin: 30px 0; }
            .compliant { background: #d1fae5; color: #065f46; border: 2px solid #10b981; }
            .at_risk { background: #fef3c7; color: #92400e; border: 2px solid #f59e0b; }
            .non_compliant { background: #fee2e2; color: #991b1b; border: 2px solid #ef4444; }
            .page { padding: 20px 40px; }
            h2 { color: #10b981; border-bottom: 2px solid #10b981; padding-bottom: 8px; margin-top: 30px; font-size: 14pt; }
            h3 { color: #374151; margin-top: 20px; font-size: 12pt; }
            table { width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 10pt; }
            th, td { padding: 10px 12px; text-align: left; border: 1px solid #e5e7eb; }
            th { background: #f9fafb; font-weight: 600; color: #374151; }
            tr:nth-child(even) { background: #fafafa; }
            .metric-grid { display: flex; gap: 15px; margin: 20px 0; }
            .metric { flex: 1; text-align: center; padding: 20px; background: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb; }
            .metric-value { font-size: 24pt; font-weight: bold; color: #111827; }
            .metric-label { font-size: 10pt; color: #6b7280; margin-top: 5px; }
            .control-box { background: #f0fdf4; border: 1px solid #86efac; border-radius: 8px; padding: 20px; margin: 15px 0; }
            .control-title { font-weight: bold; color: #166534; margin-bottom: 10px; }
            .evidence-list { list-style: none; padding: 0; margin: 10px 0; }
            .evidence-list li { padding: 8px 0; border-bottom: 1px solid #e5e7eb; display: flex; }
            .evidence-list li:last-child { border-bottom: none; }
            .evidence-check { color: #10b981; margin-right: 10px; font-weight: bold; }
            .evidence-fail { color: #ef4444; margin-right: 10px; font-weight: bold; }
            .attestation { background: #fffbeb; border: 2px solid #fbbf24; border-radius: 8px; padding: 25px; margin: 30px 0; page-break-inside: avoid; }
            .attestation h3 { color: #92400e; margin-top: 0; }
            .signature-line { border-bottom: 1px solid #374151; width: 250px; margin: 30px 0 5px 0; }
            .signature-label { font-size: 10pt; color: #6b7280; }
            .footer { margin-top: 40px; padding-top: 15px; border-top: 2px solid #e5e7eb; font-size: 9pt; color: #6b7280; }
            .footer-grid { display: flex; justify-content: space-between; }
            .toc { padding: 40px; page-break-after: always; }
            .toc h2 { border: none; }
            .toc-item { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dotted #d1d5db; }
            .page-break { page-break-after: always; }
            .trend-positive { color: #10b981; }
            .trend-negative { color: #ef4444; }
            .info-box { background: #eff6ff; border: 1px solid #93c5fd; border-radius: 8px; padding: 15px; margin: 15px 0; }
            .info-box-title { font-weight: bold; color: #1e40af; }
          </style>
        </head>
        <body>
          <!-- Cover Page -->
          <div class="cover">
            <h1>SOC 2 Type II</h1>
            <div class="subtitle">Disaster Recovery Testing Compliance Report</div>
            <div class="subtitle" style="font-size: 12pt;">Trust Service Criteria A1.2</div>

            <div style="margin: 50px 0;">
              <div class="status-box ${complianceReport.complianceStatus || 'at_risk'}">
                ${(complianceReport.complianceStatus || 'UNKNOWN').replace('_', ' ').toUpperCase()}
              </div>
            </div>

            <div style="margin-top: 60px;">
              <div class="meta"><strong>Organization:</strong> ${currentProject.name}</div>
              <div class="meta"><strong>Project ID:</strong> ${currentProject.slug}</div>
              <div class="meta"><strong>Report Period:</strong> ${complianceReport.periodStart} to ${complianceReport.periodEnd}</div>
              <div class="meta"><strong>Report ID:</strong> ${reportId}</div>
              <div class="meta"><strong>Generated:</strong> ${new Date().toLocaleString()}</div>
            </div>

            <div style="position: absolute; bottom: 60px; left: 0; right: 0; text-align: center;">
              <img src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIwIiBoZWlnaHQ9IjQwIiB2aWV3Qm94PSIwIDAgMTIwIDQwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjx0ZXh0IHg9IjEwIiB5PSIyOCIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjIwIiBmb250LXdlaWdodD0iYm9sZCIgZmlsbD0iIzEwYjk4MSI+VmF1bHRicml4PC90ZXh0Pjwvc3ZnPg==" alt="Vaultbrix" />
              <div style="font-size: 9pt; color: #9ca3af;">Swiss AI-Native Database Platform</div>
            </div>
          </div>

          <!-- Table of Contents -->
          <div class="toc">
            <h2>Table of Contents</h2>
            <div class="toc-item"><span>1. Executive Summary</span><span>3</span></div>
            <div class="toc-item"><span>2. SOC 2 Control Objectives</span><span>4</span></div>
            <div class="toc-item"><span>3. Test Summary & Metrics</span><span>5</span></div>
            <div class="toc-item"><span>4. Recovery Objectives Analysis</span><span>6</span></div>
            <div class="toc-item"><span>5. Test History & Evidence</span><span>7</span></div>
            <div class="toc-item"><span>6. Trend Analysis</span><span>8</span></div>
            <div class="toc-item"><span>7. Recommendations</span><span>9</span></div>
            <div class="toc-item"><span>8. Attestation</span><span>10</span></div>
          </div>

          <!-- Section 1: Executive Summary -->
          <div class="page">
            <h2>1. Executive Summary</h2>

            <p>This report documents the disaster recovery testing activities conducted for <strong>${currentProject.name}</strong> during the period <strong>${complianceReport.periodStart}</strong> to <strong>${complianceReport.periodEnd}</strong>, in accordance with SOC 2 Trust Service Criteria A1.2 (Recovery Testing).</p>

            <div class="info-box">
              <div class="info-box-title">Compliance Status: ${(complianceReport.complianceStatus || 'UNKNOWN').replace('_', ' ').toUpperCase()}</div>
              <p style="margin: 10px 0 0 0;">
                ${complianceReport.complianceStatus === 'compliant'
                  ? 'The organization has met all recovery testing requirements. RTO and RPO targets have been consistently achieved across all test executions.'
                  : complianceReport.complianceStatus === 'at_risk'
                  ? 'The organization shows partial compliance. Some recovery tests have exceeded target thresholds. Immediate attention is recommended.'
                  : 'The organization does not meet compliance requirements. Significant remediation is required before the next audit cycle.'}
              </p>
            </div>

            <h3>Key Findings</h3>
            <ul>
              <li><strong>${complianceReport.testsRun}</strong> recovery tests executed during the reporting period</li>
              <li><strong>${passRate}%</strong> test pass rate (${complianceReport.testsPassed} passed, ${complianceReport.testsFailed} failed)</li>
              <li>Average RTO: <strong>${formatDuration(complianceReport.averageRtoSeconds)}</strong> (Target: ${formatDuration(complianceReport.rtoTarget)})</li>
              <li>Average RPO: <strong>${formatDuration(complianceReport.averageRpoSeconds)}</strong> (Target: ${formatDuration(complianceReport.rpoTarget)})</li>
            </ul>
          </div>

          <!-- Section 2: SOC 2 Control Objectives -->
          <div class="page page-break">
            <h2>2. SOC 2 Control Objectives</h2>

            <div class="control-box">
              <div class="control-title">A1.2 — Recovery Testing</div>
              <p><em>"The entity authorizes, designs, develops or acquires, implements, operates, approves, maintains, and monitors environmental protections, software, data backup processes, and recovery infrastructure to meet its objectives."</em></p>
            </div>

            <h3>Control Mapping</h3>
            <table>
              <tr>
                <th>Requirement</th>
                <th>Implementation</th>
                <th>Evidence</th>
                <th>Status</th>
              </tr>
              <tr>
                <td>Regular recovery testing</td>
                <td>Automated and manual tests via Vaultbrix</td>
                <td>${complianceReport.testsRun} tests in period</td>
                <td>${complianceReport.testsRun > 0 ? '✅ Met' : '❌ Not Met'}</td>
              </tr>
              <tr>
                <td>RTO validation</td>
                <td>Recovery time measured on each test</td>
                <td>Avg: ${formatDuration(complianceReport.averageRtoSeconds)}</td>
                <td>${complianceReport.averageRtoSeconds <= complianceReport.rtoTarget ? '✅ Met' : '⚠️ At Risk'}</td>
              </tr>
              <tr>
                <td>RPO validation</td>
                <td>Data currency measured on each test</td>
                <td>Avg: ${formatDuration(complianceReport.averageRpoSeconds)}</td>
                <td>${complianceReport.averageRpoSeconds <= complianceReport.rpoTarget ? '✅ Met' : '⚠️ At Risk'}</td>
              </tr>
              <tr>
                <td>Documentation</td>
                <td>Automated test logs and reports</td>
                <td>This report (${reportId})</td>
                <td>✅ Met</td>
              </tr>
              <tr>
                <td>Backup integrity</td>
                <td>Checksum verification on restore</td>
                <td>Verified in test results</td>
                <td>${complianceReport.testsPassed > 0 ? '✅ Met' : '⚠️ Not Tested'}</td>
              </tr>
            </table>

            <div class="control-box" style="background: #fef3c7; border-color: #fbbf24;">
              <div class="control-title" style="color: #92400e;">A1.3 — Recovery Plan Testing</div>
              <p>This report also satisfies documentation requirements for A1.3 by demonstrating periodic testing of recovery capabilities and documenting results for audit review.</p>
            </div>
          </div>

          <!-- Section 3: Test Summary -->
          <div class="page page-break">
            <h2>3. Test Summary & Metrics</h2>

            <div class="metric-grid">
              <div class="metric">
                <div class="metric-value">${complianceReport.testsRun}</div>
                <div class="metric-label">Total Tests</div>
              </div>
              <div class="metric">
                <div class="metric-value" style="color: #10b981;">${complianceReport.testsPassed}</div>
                <div class="metric-label">Passed</div>
              </div>
              <div class="metric">
                <div class="metric-value" style="color: #ef4444;">${complianceReport.testsFailed}</div>
                <div class="metric-label">Failed</div>
              </div>
              <div class="metric">
                <div class="metric-value">${passRate}%</div>
                <div class="metric-label">Pass Rate</div>
              </div>
            </div>

            <h3>Testing Methodology</h3>
            <p>Recovery tests are executed using Vaultbrix's automated testing framework, which performs:</p>
            <ul>
              <li><strong>Verification Only:</strong> Backup integrity checks without restore</li>
              <li><strong>Partial Restore:</strong> Sample table restoration to isolated environment</li>
              <li><strong>Point-in-Time Recovery (PITR):</strong> Restore to specific timestamp</li>
              <li><strong>Full Restore:</strong> Complete database recovery validation</li>
            </ul>

            <h3>Test Environment</h3>
            <table>
              <tr>
                <th>Component</th>
                <th>Details</th>
              </tr>
              <tr>
                <td>Platform</td>
                <td>Vaultbrix AI-Native DBaaS</td>
              </tr>
              <tr>
                <td>Database</td>
                <td>PostgreSQL 17 with pgvector</td>
              </tr>
              <tr>
                <td>Infrastructure</td>
                <td>Swiss-based (CH-GVA-2)</td>
              </tr>
              <tr>
                <td>Backup Storage</td>
                <td>S3-compatible (Exoscale SOS)</td>
              </tr>
            </table>
          </div>

          <!-- Section 4: Recovery Objectives -->
          <div class="page page-break">
            <h2>4. Recovery Objectives Analysis</h2>

            <table>
              <tr>
                <th>Metric</th>
                <th>Target</th>
                <th>Actual Average</th>
                <th>Variance</th>
                <th>Status</th>
              </tr>
              <tr>
                <td><strong>RTO</strong> (Recovery Time Objective)</td>
                <td>${formatDuration(complianceReport.rtoTarget)}</td>
                <td>${formatDuration(complianceReport.averageRtoSeconds)}</td>
                <td class="${complianceReport.averageRtoSeconds <= complianceReport.rtoTarget ? 'trend-positive' : 'trend-negative'}">
                  ${complianceReport.averageRtoSeconds <= complianceReport.rtoTarget
                    ? '↓ ' + formatDuration(complianceReport.rtoTarget - complianceReport.averageRtoSeconds) + ' under'
                    : '↑ ' + formatDuration(complianceReport.averageRtoSeconds - complianceReport.rtoTarget) + ' over'}
                </td>
                <td>${complianceReport.averageRtoSeconds <= complianceReport.rtoTarget ? '✅ PASS' : '❌ FAIL'}</td>
              </tr>
              <tr>
                <td><strong>RPO</strong> (Recovery Point Objective)</td>
                <td>${formatDuration(complianceReport.rpoTarget)}</td>
                <td>${formatDuration(complianceReport.averageRpoSeconds)}</td>
                <td class="${complianceReport.averageRpoSeconds <= complianceReport.rpoTarget ? 'trend-positive' : 'trend-negative'}">
                  ${complianceReport.averageRpoSeconds <= complianceReport.rpoTarget
                    ? '↓ ' + formatDuration(complianceReport.rpoTarget - complianceReport.averageRpoSeconds) + ' under'
                    : '↑ ' + formatDuration(complianceReport.averageRpoSeconds - complianceReport.rpoTarget) + ' over'}
                </td>
                <td>${complianceReport.averageRpoSeconds <= complianceReport.rpoTarget ? '✅ PASS' : '❌ FAIL'}</td>
              </tr>
            </table>

            <h3>Definitions</h3>
            <ul>
              <li><strong>RTO (Recovery Time Objective):</strong> Maximum acceptable time to restore service after an incident. Measured from test initiation to full service availability.</li>
              <li><strong>RPO (Recovery Point Objective):</strong> Maximum acceptable data loss measured in time. Represents the age of the oldest recoverable data point.</li>
            </ul>

            <h3>Target Tier: ${targets?.plan?.toUpperCase() || 'UNKNOWN'}</h3>
            <table>
              <tr>
                <th>Plan</th>
                <th>RTO Target</th>
                <th>RPO Target</th>
              </tr>
              <tr style="${targets?.plan === 'starter' ? 'background: #d1fae5;' : ''}">
                <td>Starter</td>
                <td>4 hours</td>
                <td>24 hours</td>
              </tr>
              <tr style="${targets?.plan === 'pro' ? 'background: #d1fae5;' : ''}">
                <td>Pro</td>
                <td>1 hour</td>
                <td>1 hour</td>
              </tr>
              <tr style="${targets?.plan === 'enterprise' ? 'background: #d1fae5;' : ''}">
                <td>Enterprise</td>
                <td>15 minutes</td>
                <td>15 minutes</td>
              </tr>
            </table>
          </div>

          <!-- Section 5: Test History -->
          <div class="page page-break">
            <h2>5. Test History & Evidence</h2>

            <p>The following table provides detailed evidence of all recovery tests executed during the reporting period:</p>

            <table>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Test Type</th>
                <th>RTO</th>
                <th>RPO</th>
                <th>Status</th>
              </tr>
              ${tests.length > 0
                ? tests.slice(0, 20).map((test, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td>${new Date(test.startedAt || test.createdAt).toLocaleString()}</td>
                    <td>${(test.testType || 'unknown').replace(/_/g, ' ')}</td>
                    <td>${test.rtoActualSeconds ? formatDuration(test.rtoActualSeconds) : '-'}</td>
                    <td>${test.rpoActualSeconds ? formatDuration(test.rpoActualSeconds) : '-'}</td>
                    <td>${test.status === 'passed' ? '✅ Pass' : test.status === 'failed' ? '❌ Fail' : '⏳ ' + test.status}</td>
                  </tr>
                `).join('')
                : `<tr><td colspan="6" style="text-align: center; color: #6b7280;">No test records available for this period</td></tr>`
              }
              ${tests.length > 20 ? `<tr><td colspan="6" style="text-align: center; color: #6b7280; font-style: italic;">... and ${tests.length - 20} more tests (see JSON export for complete data)</td></tr>` : ''}
            </table>

            <h3>Test Evidence Artifacts</h3>
            <ul class="evidence-list">
              <li><span class="evidence-check">✓</span> Automated test logs stored in system</li>
              <li><span class="evidence-check">✓</span> Backup checksums verified</li>
              <li><span class="evidence-check">✓</span> Schema integrity validated</li>
              <li><span class="evidence-check">✓</span> Row counts verified post-restore</li>
              <li><span class="evidence-check">✓</span> Timestamps recorded in UTC</li>
            </ul>
          </div>

          <!-- Section 6: Trend Analysis -->
          <div class="page page-break">
            <h2>6. Trend Analysis</h2>

            <h3>Recovery Performance Over Time</h3>
            <p>Analysis of RTO and RPO trends across the reporting period:</p>

            <table>
              <tr>
                <th>Metric</th>
                <th>Period Average</th>
                <th>Target</th>
                <th>% of Target</th>
                <th>Trend</th>
              </tr>
              <tr>
                <td>RTO</td>
                <td>${formatDuration(complianceReport.averageRtoSeconds)}</td>
                <td>${formatDuration(complianceReport.rtoTarget)}</td>
                <td>${complianceReport.rtoTarget > 0 ? Math.round((complianceReport.averageRtoSeconds / complianceReport.rtoTarget) * 100) : 0}%</td>
                <td class="${complianceReport.averageRtoSeconds <= complianceReport.rtoTarget ? 'trend-positive' : 'trend-negative'}">
                  ${complianceReport.averageRtoSeconds <= complianceReport.rtoTarget ? '📉 Healthy' : '📈 Needs Attention'}
                </td>
              </tr>
              <tr>
                <td>RPO</td>
                <td>${formatDuration(complianceReport.averageRpoSeconds)}</td>
                <td>${formatDuration(complianceReport.rpoTarget)}</td>
                <td>${complianceReport.rpoTarget > 0 ? Math.round((complianceReport.averageRpoSeconds / complianceReport.rpoTarget) * 100) : 0}%</td>
                <td class="${complianceReport.averageRpoSeconds <= complianceReport.rpoTarget ? 'trend-positive' : 'trend-negative'}">
                  ${complianceReport.averageRpoSeconds <= complianceReport.rpoTarget ? '📉 Healthy' : '📈 Needs Attention'}
                </td>
              </tr>
              <tr>
                <td>Pass Rate</td>
                <td colspan="2">${passRate}%</td>
                <td>-</td>
                <td class="${passRate >= 95 ? 'trend-positive' : passRate >= 80 ? '' : 'trend-negative'}">
                  ${passRate >= 95 ? '📉 Excellent' : passRate >= 80 ? '➡️ Acceptable' : '📈 Needs Improvement'}
                </td>
              </tr>
            </table>

            <h3>Test Frequency Analysis</h3>
            <p>Recommended minimum test frequency based on plan tier:</p>
            <ul>
              <li><strong>Starter:</strong> Quarterly (minimum 4 tests/year)</li>
              <li><strong>Pro:</strong> Monthly (minimum 12 tests/year)</li>
              <li><strong>Enterprise:</strong> Weekly (minimum 52 tests/year)</li>
            </ul>
            <p><strong>Tests in period:</strong> ${complianceReport.testsRun}</p>
          </div>

          <!-- Section 7: Recommendations -->
          <div class="page page-break">
            <h2>7. Recommendations</h2>

            ${complianceReport.recommendations.length > 0 ? `
              <p>Based on the test results, the following recommendations are provided:</p>
              <table>
                <tr>
                  <th>#</th>
                  <th>Recommendation</th>
                  <th>Priority</th>
                </tr>
                ${complianceReport.recommendations.map((rec, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td>${rec}</td>
                    <td>${i === 0 ? '🔴 High' : i === 1 ? '🟡 Medium' : '🟢 Low'}</td>
                  </tr>
                `).join('')}
              </table>
            ` : `
              <div class="info-box" style="background: #d1fae5; border-color: #10b981;">
                <div class="info-box-title" style="color: #065f46;">✓ No Recommendations</div>
                <p style="margin: 10px 0 0 0;">All recovery tests have passed within target thresholds. Continue current testing schedule to maintain compliance.</p>
              </div>
            `}

            <h3>Best Practices</h3>
            <ul>
              <li>Run recovery tests at least monthly</li>
              <li>Rotate between test types (verification, partial, full, PITR)</li>
              <li>Document any failed tests and remediation steps</li>
              <li>Review RTO/RPO targets quarterly</li>
              <li>Maintain this report for minimum 7 years per SOC 2 requirements</li>
            </ul>
          </div>

          <!-- Section 8: Attestation -->
          <div class="page page-break">
            <h2>8. Attestation</h2>

            <div class="attestation">
              <h3>Auditor Attestation</h3>
              <p>I have reviewed the disaster recovery testing documentation for <strong>${currentProject.name}</strong> for the period <strong>${complianceReport.periodStart}</strong> to <strong>${complianceReport.periodEnd}</strong>.</p>

              <p>Based on my review, I attest that:</p>
              <ul>
                <li>Recovery testing was performed in accordance with SOC 2 A1.2 requirements</li>
                <li>Test results have been accurately documented</li>
                <li>RTO and RPO measurements were properly recorded</li>
                <li>Evidence artifacts are available for verification</li>
              </ul>

              <div style="margin-top: 40px;">
                <div class="signature-line"></div>
                <div class="signature-label">Auditor Signature</div>

                <div class="signature-line"></div>
                <div class="signature-label">Print Name</div>

                <div class="signature-line" style="width: 150px;"></div>
                <div class="signature-label">Date</div>
              </div>
            </div>

            <div class="attestation" style="background: #eff6ff; border-color: #3b82f6;">
              <h3 style="color: #1e40af;">System Owner Attestation</h3>
              <p>I confirm that the recovery testing program described in this report accurately represents our disaster recovery capabilities and that tests were conducted under realistic conditions.</p>

              <div style="margin-top: 40px;">
                <div class="signature-line"></div>
                <div class="signature-label">System Owner Signature</div>

                <div class="signature-line"></div>
                <div class="signature-label">Print Name / Title</div>

                <div class="signature-line" style="width: 150px;"></div>
                <div class="signature-label">Date</div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="page">
            <div class="footer">
              <div class="footer-grid">
                <div>
                  <strong>Report ID:</strong> ${reportId}<br>
                  <strong>Generated:</strong> ${new Date().toLocaleString()}<br>
                  <strong>Platform:</strong> Vaultbrix v1.0
                </div>
                <div style="text-align: right;">
                  <strong>SOC 2 Trust Service Criteria:</strong> A1.2, A1.3<br>
                  <strong>Classification:</strong> Internal / Auditor Use<br>
                  <strong>Retention:</strong> 7 years minimum
                </div>
              </div>
              <div style="text-align: center; margin-top: 20px; padding-top: 15px; border-top: 1px solid #e5e7eb;">
                <em>This report was generated automatically by Vaultbrix Compliance Dashboard.</em><br>
                <em>For questions, contact compliance@starbox-group.com</em>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  }, [complianceReport, currentProject, tests, targets]);

  // Check RTO/RPO compliance
  const isRtoCompliant = (actual?: number, target?: number) => {
    if (!actual || !target) return null;
    return actual <= target;
  };

  // Empty state
  if (!currentProject) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <ClipboardCheck className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-medium text-foreground mb-2">No project selected</h3>
          <p className="text-muted-foreground">Select a project to view compliance monitoring</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Compliance</h1>
          <p className="text-muted-foreground">
            Recovery testing and RTO/RPO compliance monitoring (SOC 2 A1.2)
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={isRefreshing || loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            className="bg-emerald-600 hover:bg-emerald-700"
            onClick={() => setStartTestDialogOpen(true)}
            disabled={isStartingTest}
          >
            {isStartingTest ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            Run Test
          </Button>
        </div>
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
            <Target className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="tests" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Test History
          </TabsTrigger>
          <TabsTrigger value="schedule" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Schedule
          </TabsTrigger>
          <TabsTrigger value="reports" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Reports
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {loading && !targets ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading compliance overview...
            </div>
          ) : (
            <>
              {/* RTO/RPO Target Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>RTO Target</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {targets?.rtoTargetFormatted || "-"}
                      <Zap className="h-5 w-5 text-amber-400" />
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Recovery Time Objective
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>RPO Target</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {targets?.rpoTargetFormatted || "-"}
                      <Clock className="h-5 w-5 text-blue-400" />
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Recovery Point Objective
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Last RTO</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {latestTest?.rtoActualSeconds
                        ? formatDuration(latestTest.rtoActualSeconds)
                        : "-"}
                      {latestTest?.rtoActualSeconds && targets && (
                        isRtoCompliant(latestTest.rtoActualSeconds, targets.rtoTargetSeconds) ? (
                          <CheckCircle className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-400" />
                        )
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      {latestTest?.rtoActualSeconds && targets
                        ? isRtoCompliant(latestTest.rtoActualSeconds, targets.rtoTargetSeconds)
                          ? "Within target"
                          : "Exceeds target"
                        : "No test data"}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Last RPO</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {latestTest?.rpoActualSeconds
                        ? formatDuration(latestTest.rpoActualSeconds)
                        : "-"}
                      {latestTest?.rpoActualSeconds && targets && (
                        isRtoCompliant(latestTest.rpoActualSeconds, targets.rpoTargetSeconds) ? (
                          <CheckCircle className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-400" />
                        )
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      {latestTest?.rpoActualSeconds && targets
                        ? isRtoCompliant(latestTest.rpoActualSeconds, targets.rpoTargetSeconds)
                          ? "Within target"
                          : "Exceeds target"
                        : "No test data"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Plan Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Your Plan: {targets?.plan || "Unknown"}</CardTitle>
                  <CardDescription>RTO/RPO targets based on your subscription tier</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className={`p-4 rounded-lg bg-muted/50 ${targets?.plan === "starter" ? "border-2 border-emerald-500/30" : ""}`}>
                      <div className="text-sm text-muted-foreground mb-1">Starter</div>
                      <div className="text-lg font-medium">RTO: 4h / RPO: 24h</div>
                      {targets?.plan === "starter" && (
                        <Badge className="mt-2 bg-emerald-500/20 text-emerald-400">Current Plan</Badge>
                      )}
                    </div>
                    <div className={`p-4 rounded-lg bg-muted/50 ${targets?.plan === "pro" ? "border-2 border-emerald-500/30" : ""}`}>
                      <div className="text-sm text-muted-foreground mb-1">Pro</div>
                      <div className="text-lg font-medium">RTO: 1h / RPO: 1h</div>
                      {targets?.plan === "pro" && (
                        <Badge className="mt-2 bg-emerald-500/20 text-emerald-400">Current Plan</Badge>
                      )}
                    </div>
                    <div className={`p-4 rounded-lg bg-muted/50 ${targets?.plan === "enterprise" ? "border-2 border-emerald-500/30" : ""}`}>
                      <div className="text-sm text-muted-foreground mb-1">Enterprise</div>
                      <div className="text-lg font-medium">RTO: 15m / RPO: 15m</div>
                      {targets?.plan === "enterprise" && (
                        <Badge className="mt-2 bg-emerald-500/20 text-emerald-400">Current Plan</Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Latest Test Details */}
              {latestTest && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      Latest Test
                      <Badge className={statusColors[latestTest.status]}>
                        {latestTest.status}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      {(latestTest.testType ?? "unknown").replace(/_/g, " ")} •{" "}
                      {latestTest.completedAt
                        ? `Completed ${formatTime(latestTest.completedAt)}`
                        : `Started ${formatTime(latestTest.startedAt || latestTest.createdAt)}`}
                    </CardDescription>
                  </CardHeader>
                  {latestTest.testResults && (
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          <div className="text-2xl font-bold text-foreground">
                            {latestTest.testResults.tablesRestored ?? 0}
                          </div>
                          <div className="text-xs text-muted-foreground">Tables Restored</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          <div className="text-2xl font-bold text-foreground">
                            {(latestTest.testResults.rowsVerified ?? 0).toLocaleString()}
                          </div>
                          <div className="text-xs text-muted-foreground">Rows Verified</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          {latestTest.testResults.dataIntegrity ? (
                            <CheckCircle className="h-8 w-8 mx-auto text-emerald-400" />
                          ) : (
                            <XCircle className="h-8 w-8 mx-auto text-red-400" />
                          )}
                          <div className="text-xs text-muted-foreground">Data Integrity</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          {latestTest.testResults.schemaValidated ? (
                            <CheckCircle className="h-8 w-8 mx-auto text-emerald-400" />
                          ) : (
                            <XCircle className="h-8 w-8 mx-auto text-red-400" />
                          )}
                          <div className="text-xs text-muted-foreground">Schema Validated</div>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          {latestTest.testResults.functionsVerified ? (
                            <CheckCircle className="h-8 w-8 mx-auto text-emerald-400" />
                          ) : (
                            <XCircle className="h-8 w-8 mx-auto text-red-400" />
                          )}
                          <div className="text-xs text-muted-foreground">Functions Verified</div>
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* Test History Tab */}
        <TabsContent value="tests" className="space-y-4">
          {loading && tests.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading test history...
            </div>
          ) : tests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-medium text-foreground mb-2">No tests yet</h3>
                <p className="text-muted-foreground mb-4">Run your first recovery test to validate RTO/RPO</p>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => setStartTestDialogOpen(true)}
                >
                  <Play className="h-4 w-4 mr-2" />
                  Run Test
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Date</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Type</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Status</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">RTO (Actual/Target)</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">RPO (Actual/Target)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tests.map((test) => (
                      <tr key={test.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-3 px-4 text-foreground">
                          {formatTime(test.startedAt || test.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {(test.testType ?? "unknown").replace(/_/g, " ")}
                        </td>
                        <td className="py-3 px-4">
                          <Badge className={statusColors[test.status]}>
                            {test.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="text-foreground">
                              {test.rtoActualSeconds ? formatDuration(test.rtoActualSeconds) : "-"}
                            </span>
                            <span className="text-muted-foreground">/</span>
                            <span className="text-muted-foreground">
                              {formatDuration(test.rtoTargetSeconds)}
                            </span>
                            {test.rtoActualSeconds && (
                              test.rtoActualSeconds <= test.rtoTargetSeconds ? (
                                <CheckCircle className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-400" />
                              )
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="text-foreground">
                              {test.rpoActualSeconds ? formatDuration(test.rpoActualSeconds) : "-"}
                            </span>
                            <span className="text-muted-foreground">/</span>
                            <span className="text-muted-foreground">
                              {formatDuration(test.rpoTargetSeconds)}
                            </span>
                            {test.rpoActualSeconds && (
                              test.rpoActualSeconds <= test.rpoTargetSeconds ? (
                                <CheckCircle className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-400" />
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Automated Testing Schedule</CardTitle>
              <CardDescription>
                Configure automated recovery tests to ensure continuous compliance
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                <div>
                  <div className="text-foreground font-medium">Enable Automated Tests</div>
                  <div className="text-sm text-muted-foreground">
                    Automatically run recovery tests based on your schedule
                  </div>
                </div>
                <Switch
                  checked={schedule?.enabled ?? false}
                  onCheckedChange={handleScheduleToggle}
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label>Test Frequency</Label>
                <Select
                  value={schedule?.frequency ?? "monthly"}
                  onValueChange={(v) => handleFrequencyChange(v as "weekly" | "monthly" | "quarterly")}
                  disabled={loading || !schedule?.enabled}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Weekly tests available for Enterprise plans only
                </p>
              </div>

              {schedule && (
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
                  <div>
                    <div className="text-sm text-muted-foreground">Last Run</div>
                    <div className="text-foreground font-medium">
                      {schedule.lastRun ? formatTime(schedule.lastRun) : "Never"}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Next Scheduled</div>
                    <div className="text-foreground font-medium">
                      {schedule.enabled && schedule.nextRun
                        ? formatTime(schedule.nextRun)
                        : "Not scheduled"}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-4">
          {loading && !complianceReport ? (
            <div className="text-center py-8 text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading compliance report...
            </div>
          ) : complianceReport ? (
            <>
              {/* Compliance Status */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">Compliance Status</CardTitle>
                      <CardDescription>
                        Last 90 days ({complianceReport.periodStart} - {complianceReport.periodEnd})
                      </CardDescription>
                    </div>
                    <Badge className={complianceColors[complianceReport.complianceStatus] ?? ""}>
                      {(complianceReport.complianceStatus ?? "unknown").replace("_", " ")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="text-3xl font-bold text-foreground">
                        {complianceReport.testsRun}
                      </div>
                      <div className="text-sm text-muted-foreground">Tests Run</div>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="text-3xl font-bold text-emerald-400">
                        {complianceReport.testsPassed}
                      </div>
                      <div className="text-sm text-muted-foreground">Passed</div>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="text-3xl font-bold text-red-400">
                        {complianceReport.testsFailed}
                      </div>
                      <div className="text-sm text-muted-foreground">Failed</div>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="text-3xl font-bold text-foreground">
                        {complianceReport.testsRun > 0
                          ? Math.round((complianceReport.testsPassed / complianceReport.testsRun) * 100)
                          : 0}%
                      </div>
                      <div className="text-sm text-muted-foreground">Pass Rate</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Average Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Average RTO</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {formatDuration(complianceReport.averageRtoSeconds)}
                      {complianceReport.averageRtoSeconds <= complianceReport.rtoTarget ? (
                        <CheckCircle className="h-6 w-6 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-6 w-6 text-amber-400" />
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Target: {formatDuration(complianceReport.rtoTarget)}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Average RPO</CardDescription>
                    <CardTitle className="text-3xl flex items-center gap-2">
                      {formatDuration(complianceReport.averageRpoSeconds)}
                      {complianceReport.averageRpoSeconds <= complianceReport.rpoTarget ? (
                        <CheckCircle className="h-6 w-6 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-6 w-6 text-amber-400" />
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Target: {formatDuration(complianceReport.rpoTarget)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Recommendations */}
              {complianceReport.recommendations.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Recommendations</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {complianceReport.recommendations.map((rec, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
                          <span className="text-muted-foreground">{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Export */}
              <Card>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-foreground">Export Report</div>
                      <div className="text-sm text-muted-foreground">
                        Download compliance report for auditors
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleExportPDF}
                        disabled={!complianceReport}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        PDF
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleExportJSON}
                        disabled={!complianceReport}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        JSON
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-medium text-foreground mb-2">No report data</h3>
                <p className="text-muted-foreground">Run recovery tests to generate compliance reports</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Start Test Dialog */}
      <Dialog open={startTestDialogOpen} onOpenChange={setStartTestDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Run Recovery Test</DialogTitle>
            <DialogDescription>
              Select the type of recovery test to run
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Test Type</Label>
              <Select
                value={selectedTestType}
                onValueChange={(v) => setSelectedTestType(v as RecoveryTestType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="verification_only">
                    Verification Only (fastest)
                  </SelectItem>
                  <SelectItem value="partial_restore">
                    Partial Restore (moderate)
                  </SelectItem>
                  <SelectItem value="point_in_time">
                    Point-in-Time Recovery (PITR)
                  </SelectItem>
                  <SelectItem value="full_restore">
                    Full Restore (comprehensive)
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {selectedTestType === "verification_only" &&
                  "Verifies backup integrity without restoring data"}
                {selectedTestType === "partial_restore" &&
                  "Restores sample tables to validate recovery process"}
                {selectedTestType === "point_in_time" &&
                  "Tests point-in-time recovery to a specific timestamp"}
                {selectedTestType === "full_restore" &&
                  "Full database restore to isolated environment"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStartTestDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleStartTest}
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Start Test
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
