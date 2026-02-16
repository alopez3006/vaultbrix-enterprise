"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProject } from "@/contexts/ProjectContext";
import { Brain, Copy, Check, Plus, RefreshCw, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useBilling, useDatabase } from "@/hooks/useApi";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";

function getMcpConfigs(projectSlug: string) {
  return {
    claudeCode: `{
  "mcpServers": {
    "vaultbrix-${projectSlug}": {
      "type": "sse",
      "url": "${API_BASE_URL}/mcp/${projectSlug}"
    }
  }
}`,
    cursor: `{
  "mcpServers": {
    "vaultbrix": {
      "url": "${API_BASE_URL}/mcp/${projectSlug}",
      "transport": "sse"
    }
  }
}`,
    vscode: `{
  "mcp.servers": {
    "vaultbrix": {
      "type": "sse",
      "url": "${API_BASE_URL}/mcp/${projectSlug}"
    }
  }
}`,
  };
}

export default function AIContextPage() {
  const { currentProject, isLoading } = useProject();
  const projectSlug = currentProject?.slug || currentProject?.name || "your-project";
  const mcpConfigs = getMcpConfigs(projectSlug);
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Add Memory Entry modal state
  const [addMemoryOpen, setAddMemoryOpen] = useState(false);
  const [memoryType, setMemoryType] = useState<"convention" | "decision" | "fact">("convention");
  const [memoryContent, setMemoryContent] = useState("");
  const [memorySource, setMemorySource] = useState("");
  const [addingMemory, setAddingMemory] = useState(false);
  const [addMemoryError, setAddMemoryError] = useState<string | null>(null);

  // Fetch real data from APIs
  const { usage, fetchUsage, loading: usageLoading } = useBilling(currentProject?.slug);
  const { tables, fetchTables, loading: tablesLoading, refreshSchema } = useDatabase();

  // Fetch data when project changes
  useEffect(() => {
    if (currentProject?.slug) {
      fetchUsage();
      fetchTables();
    }
  }, [currentProject?.slug, fetchUsage, fetchTables]);

  // Calculate display values
  const tableCount = tables?.length || 0;
  const columnCount = tables?.reduce((acc, t) => acc + (t.columnCount || 0), 0) || 0;
  const memoryEntries = usage?.usage?.snipara_memory_entries || 0;
  const memoryLimit = usage?.limits?.snipara_memory_entries || 20;
  const contextOps = usage?.usage?.snipara_requests || 0;
  const contextOpsLimit = usage?.limits?.snipara_requests || 50;
  const contextOpsPercentage = contextOpsLimit > 0 && contextOpsLimit !== -1 ? Math.min((contextOps / contextOpsLimit) * 100, 100) : 0;
  const memoryPercentage = memoryLimit > 0 && memoryLimit !== -1 ? Math.min((memoryEntries / memoryLimit) * 100, 100) : 0;

  // Handle refresh schema
  const handleRefreshSchema = async () => {
    setRefreshing(true);
    try {
      await refreshSchema?.();
      await fetchTables();
    } finally {
      setRefreshing(false);
    }
  };

  // Generate schema context based on actual tables
  const schemaContext = tableCount > 0
    ? `# Schema: tenant_${projectSlug}\n# Status: Indexed\n\n## Tables (${tableCount})\n${tables?.map(t => `- ${t.name} (${t.columnCount || 0} columns)`).join('\n') || ''}`
    : `# Schema: tenant_${projectSlug}\n# Status: Not yet indexed\n\nCreate tables in your database to enable schema introspection.\nConfigure MCP below to connect your AI tools.`;

  const copyToClipboard = (text: string, tab: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTab(tab);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  // Handle adding a memory entry
  const handleAddMemory = async () => {
    if (!memoryContent.trim() || !currentProject?.slug) return;

    setAddingMemory(true);
    setAddMemoryError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/mcp/${currentProject.slug}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: memoryType,
          content: memoryContent.trim(),
          source: memorySource.trim() || "manual-entry",
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to add memory entry");
      }

      // Success - close modal and refresh usage
      setAddMemoryOpen(false);
      setMemoryContent("");
      setMemorySource("");
      setMemoryType("convention");
      fetchUsage(); // Refresh to show new count
    } catch (err) {
      setAddMemoryError(err instanceof Error ? err.message : "Failed to add memory entry");
    } finally {
      setAddingMemory(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-muted-foreground">Loading...</span>
      </div>
    );
  }

  if (!currentProject) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            AI Context Engine
            <Badge className="bg-emerald-600 text-white">Powered by Snipara</Badge>
          </h1>
          <p className="text-muted-foreground">
            Connect your AI tools to understand your database natively
          </p>
        </div>
        <Card>
          <CardContent className="py-16 text-center">
            <div className="flex justify-center mb-4">
              <Brain className="h-16 w-16 text-muted-foreground/50" />
            </div>
            <h2 className="text-xl font-semibold text-foreground mb-2">No Project Selected</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Create a project to start using the AI Context Engine
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          AI Context Engine
          <Badge className="bg-emerald-600 text-white">Powered by Snipara</Badge>
        </h1>
        <p className="text-muted-foreground">
          Connect your AI tools to understand your database natively
        </p>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xl font-semibold text-emerald-600 dark:text-emerald-400">Ready</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Schema Indexed</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold text-foreground">
              {tablesLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : `${tableCount} tables`}
            </div>
            <div className="text-sm text-muted-foreground">{columnCount} columns</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Context Ops Used</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold text-foreground">
              {usageLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : contextOps.toLocaleString()}
            </div>
            <div className="text-sm text-muted-foreground">
              of {contextOpsLimit === -1 ? 'unlimited' : contextOpsLimit.toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Agent Memory</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold text-foreground">
              {usageLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : `${memoryEntries} entries`}
            </div>
            <div className="text-sm text-muted-foreground">
              of {memoryLimit === -1 ? 'unlimited' : memoryLimit} slots
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MCP Connection */}
      <Card>
        <CardHeader>
          <CardTitle>Connect Your AI Tools</CardTitle>
          <CardDescription>
            Copy the configuration below to connect Claude Code, Cursor, or VS Code
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="claude" className="w-full">
            <TabsList>
              <TabsTrigger value="claude">
                Claude Code
              </TabsTrigger>
              <TabsTrigger value="cursor">
                Cursor
              </TabsTrigger>
              <TabsTrigger value="vscode">
                VS Code
              </TabsTrigger>
            </TabsList>

            <TabsContent value="claude" className="mt-4">
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground mb-2">
                    Add to <code className="text-emerald-600 dark:text-emerald-400">~/.claude/mcp.json</code>
                  </div>
                  <div className="relative">
                    <pre className="p-4 bg-muted rounded-lg text-sm text-foreground/80 font-mono overflow-x-auto">
                      {mcpConfigs.claudeCode}
                    </pre>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(mcpConfigs.claudeCode, "claude")}
                    >
                      {copiedTab === "claude" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  Restart Claude Code after adding the configuration.
                </div>
              </div>
            </TabsContent>

            <TabsContent value="cursor" className="mt-4">
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground mb-2">
                    Add to <code className="text-emerald-600 dark:text-emerald-400">.cursor/mcp.json</code>
                  </div>
                  <div className="relative">
                    <pre className="p-4 bg-muted rounded-lg text-sm text-foreground/80 font-mono overflow-x-auto">
                      {mcpConfigs.cursor}
                    </pre>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(mcpConfigs.cursor, "cursor")}
                    >
                      {copiedTab === "cursor" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="vscode" className="mt-4">
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground mb-2">
                    Add to VS Code settings
                  </div>
                  <div className="relative">
                    <pre className="p-4 bg-muted rounded-lg text-sm text-foreground/80 font-mono overflow-x-auto">
                      {mcpConfigs.vscode}
                    </pre>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(mcpConfigs.vscode, "vscode")}
                    >
                      {copiedTab === "vscode" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Schema Context Preview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Schema Context</CardTitle>
              <CardDescription>
                This is what AI tools see when they query your schema
              </CardDescription>
            </div>
            <Button variant="outline" onClick={handleRefreshSchema} disabled={refreshing}>
              {refreshing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Refresh Schema
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <pre className="p-4 bg-muted rounded-lg text-sm text-foreground/80 font-mono overflow-x-auto whitespace-pre-wrap">
            {schemaContext}
          </pre>
        </CardContent>
      </Card>

      {/* Agent Memory */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Agent Memory</CardTitle>
              <CardDescription>
                Verified conventions and patterns learned from your schema
              </CardDescription>
            </div>
            <Dialog open={addMemoryOpen} onOpenChange={setAddMemoryOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Entry
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Memory Entry</DialogTitle>
                  <DialogDescription>
                    Store a convention, decision, or fact for AI agents to remember.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="memory-type">Type</Label>
                    <Select value={memoryType} onValueChange={(v) => setMemoryType(v as typeof memoryType)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="convention">Convention</SelectItem>
                        <SelectItem value="decision">Decision</SelectItem>
                        <SelectItem value="fact">Fact</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      {memoryType === "convention" && "Coding standards, naming patterns, or style guidelines"}
                      {memoryType === "decision" && "Architectural choices or design decisions"}
                      {memoryType === "fact" && "Verified information about your schema or data"}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="memory-content">Content</Label>
                    <Textarea
                      id="memory-content"
                      placeholder="e.g., All tables use snake_case naming convention..."
                      value={memoryContent}
                      onChange={(e) => setMemoryContent(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="memory-source">Source (optional)</Label>
                    <Input
                      id="memory-source"
                      placeholder="e.g., team-guidelines, schema-review"
                      value={memorySource}
                      onChange={(e) => setMemorySource(e.target.value)}
                    />
                  </div>
                  {addMemoryError && (
                    <p className="text-sm text-red-400">{addMemoryError}</p>
                  )}
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAddMemoryOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddMemory} disabled={addingMemory || !memoryContent.trim()}>
                    {addingMemory ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      "Add Entry"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {memoryEntries > 0 ? (
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">
                {memoryEntries} memory {memoryEntries === 1 ? 'entry' : 'entries'} stored
              </div>
              <div className="text-xs text-muted-foreground">
                Memory entries are managed via MCP tools (rlm_remember, rlm_recall)
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="flex justify-center mb-4">
                <Brain className="h-12 w-12 text-muted-foreground/50" />
              </div>
              <h3 className="text-lg font-medium text-foreground mb-2">No memory entries yet</h3>
              <p className="text-muted-foreground max-w-sm mx-auto">
                As your AI tools interact with your schema, conventions and patterns will be learned and stored here.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Usage Stats */}
      <Card>
        <CardHeader>
          <CardTitle>Context Usage This Month</CardTitle>
          <CardDescription>
            Agent Context Operations via MCP endpoint
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Agent Context Ops</span>
                <span className="text-foreground">
                  {usageLoading ? '...' : contextOps.toLocaleString()} / {contextOpsLimit === -1 ? '∞' : contextOpsLimit.toLocaleString()}
                </span>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${contextOpsPercentage > 80 ? 'bg-red-500' : contextOpsPercentage > 60 ? 'bg-amber-500' : 'bg-gradient-to-r from-emerald-500 to-emerald-400'}`}
                  style={{ width: contextOpsLimit === -1 ? '0%' : `${contextOpsPercentage}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Memory Slots</span>
                <span className="text-foreground">
                  {usageLoading ? '...' : memoryEntries} / {memoryLimit === -1 ? '∞' : memoryLimit}
                </span>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${memoryPercentage > 80 ? 'bg-red-500' : memoryPercentage > 60 ? 'bg-amber-500' : 'bg-gradient-to-r from-blue-500 to-blue-400'}`}
                  style={{ width: memoryLimit === -1 ? '0%' : `${memoryPercentage}%` }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
