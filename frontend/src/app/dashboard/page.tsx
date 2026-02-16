"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useProject } from "@/contexts/ProjectContext";
import { LayoutDashboard, Database, KeyRound, Brain, Copy, Check, Loader2, ArrowRightLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { useBilling, useDatabase } from "@/hooks/useApi";
import { CreateProjectModal } from "@/components/CreateProjectModal";

export default function DashboardOverview() {
  const { currentProject, isLoading } = useProject();
  const [copied, setCopied] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Fetch real data from APIs
  const { usage, fetchUsage, loading: usageLoading } = useBilling(currentProject?.slug);
  const { tables, fetchTables, loading: tablesLoading } = useDatabase();

  // Fetch data when project changes
  useEffect(() => {
    if (currentProject?.slug) {
      fetchUsage();
      fetchTables();
    }
  }, [currentProject?.slug, fetchUsage, fetchTables]);

  // Calculate display values from real data
  const storageUsedMB = usage?.usage?.storage_bytes ? Math.round(usage.usage.storage_bytes / (1024 * 1024)) : 0;
  const storageLimitGB = usage?.limits?.storage_gb || 0.5;
  const storagePercentage = usage?.limits?.storage_gb ? Math.min((usage.usage?.storage_bytes || 0) / (1024 * 1024 * 1024) / usage.limits.storage_gb * 100, 100) : 0;

  const aiContextRequests = usage?.usage?.snipara_requests || 0;
  const aiContextLimit = usage?.limits?.snipara_requests || 50;
  const aiContextPercentage = aiContextLimit > 0 ? Math.min((aiContextRequests / aiContextLimit) * 100, 100) : 0;

  const memoryEntries = usage?.usage?.snipara_memory_entries || 0;
  const memoryLimit = usage?.limits?.snipara_memory_entries || 20;

  const tableCount = tables?.length || 0;
  const columnCount = tables?.reduce((acc, t) => acc + (t.columnCount || 0), 0) || 0;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-muted-foreground">Loading...</span>
      </div>
    );
  }

  // Show empty state when no project is selected
  if (!currentProject) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Project Overview</h1>
          <p className="text-muted-foreground">No project selected</p>
        </div>

        <Card>
          <CardContent className="py-16 text-center">
            <div className="flex justify-center mb-4">
              <LayoutDashboard className="h-16 w-16 text-muted-foreground/50" />
            </div>
            <h2 className="text-xl font-semibold text-foreground mb-2">No Project Selected</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Create your first project to start using Vaultbrix. Your database, authentication, and AI context engine will be ready in seconds.
            </p>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => setCreateModalOpen(true)}
            >
              + Create Project
            </Button>
          </CardContent>
        </Card>

        <CreateProjectModal
          open={createModalOpen}
          onOpenChange={setCreateModalOpen}
        />
      </div>
    );
  }

  const mcpEndpoint = `${process.env.NEXT_PUBLIC_API_URL || 'https://api.vaultbrix.com'}/mcp/${currentProject.slug || currentProject.name}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Project Overview</h1>
        <p className="text-muted-foreground">
          {currentProject.displayName || currentProject.name}
        </p>
      </div>

      {/* KPI Cards - Real data from API */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Database Tables</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {tablesLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : tableCount}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-xs text-muted-foreground">
                {columnCount} columns total
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Storage Used</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {usageLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : `${storageUsedMB} MB`}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${storagePercentage > 80 ? 'bg-red-500' : storagePercentage > 60 ? 'bg-amber-500' : 'bg-blue-500'}`}
                  style={{ width: `${storagePercentage}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">of {storageLimitGB} GB</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Agent Context Ops</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {usageLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : aiContextRequests.toLocaleString()}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${aiContextPercentage > 80 ? 'bg-red-500' : aiContextPercentage > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${aiContextPercentage}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">
                of {aiContextLimit === -1 ? '∞' : aiContextLimit.toLocaleString()}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Memory Slots</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {usageLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : memoryEntries}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-xs text-muted-foreground">
                of {memoryLimit === -1 ? 'unlimited' : memoryLimit} slots
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Context Status */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-blue-500" />
                AI Context Engine
                <Badge className="bg-emerald-600 text-white">Ready</Badge>
              </CardTitle>
              <CardDescription>
                Snipara integration for this project
              </CardDescription>
            </div>
            <Link href="/dashboard/ai-context">
              <Button variant="outline">
                Configure
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div>
              <div className="text-sm text-muted-foreground mb-1">Schema Indexed</div>
              <div className="text-xl font-semibold text-foreground">
                {tablesLoading ? '...' : `${tableCount} tables`}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Context Ops Used</div>
              <div className="text-xl font-semibold text-foreground">
                {usageLoading ? '...' : aiContextRequests.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Ops Limit</div>
              <div className="text-xl font-semibold text-foreground">
                {aiContextLimit === -1 ? 'Unlimited' : aiContextLimit.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Agent Memory</div>
              <div className="text-xl font-semibold text-foreground">
                {usageLoading ? '...' : `${memoryEntries} entries`}
              </div>
            </div>
          </div>

          <div className="mt-6 p-4 bg-muted/50 rounded-lg">
            <div className="text-sm text-muted-foreground mb-2">MCP Endpoint</div>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 bg-background border border-border rounded text-emerald-600 dark:text-emerald-400 text-sm font-mono truncate">
                {mcpEndpoint}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyToClipboard(mcpEndpoint)}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Database Tables - Empty State */}
      <Card>
        <CardHeader>
          <CardTitle>Database Tables</CardTitle>
          <CardDescription>Your database schema</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <div className="flex justify-center mb-4">
              <Database className="h-12 w-12 text-muted-foreground/50" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">No tables yet</h3>
            <p className="text-muted-foreground mb-4 max-w-sm mx-auto">
              Create your first table to start storing data
            </p>
            <Link href="/dashboard/database">
              <Button variant="outline">
                Go to Database
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/dashboard/database">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <Database className="h-8 w-8 text-blue-500 mb-2" />
              <h3 className="font-medium text-foreground mb-1">Database</h3>
              <p className="text-sm text-muted-foreground">Manage tables and run queries</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/migrations">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <ArrowRightLeft className="h-8 w-8 text-purple-500 mb-2" />
              <h3 className="font-medium text-foreground mb-1">Import Database</h3>
              <p className="text-sm text-muted-foreground">Migrate from other providers</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/auth">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <KeyRound className="h-8 w-8 text-amber-500 mb-2" />
              <h3 className="font-medium text-foreground mb-1">Authentication</h3>
              <p className="text-sm text-muted-foreground">Configure auth providers</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/ai-context">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <Brain className="h-8 w-8 text-emerald-500 mb-2" />
              <h3 className="font-medium text-foreground mb-1">AI Context</h3>
              <p className="text-sm text-muted-foreground">Connect your AI tools</p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
