import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Bot,
  KeyRound,
  Terminal,
  Code,
  Shield,
  Clock,
  AlertTriangle,
  CheckCircle,
  Copy,
  ExternalLink,
  ArrowRight,
  Zap,
  Database,
  Eye,
  RefreshCw,
} from "lucide-react";

export const metadata: Metadata = {
  title: "MCP API Documentation | Vaultbrix",
  description:
    "Connect AI tools like Claude Code and Cursor to your Vaultbrix database using the Model Context Protocol (MCP). Create API keys, manage permissions, and let LLMs understand your schema.",
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.vaultbrix.com";

export default function McpDocsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Navigation */}
      <nav className="border-b border-border sticky top-0 z-50 bg-background/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2">
              <Image
                src="/brand/logo/vaultbrix-logo.svg"
                alt="VaultBrix"
                width={140}
                height={32}
                className="h-8 w-auto hidden dark:block"
              />
              <Image
                src="/brand/logo/vaultbrix-logo-dark.svg"
                alt="VaultBrix"
                width={140}
                height={32}
                className="h-8 w-auto dark:hidden"
              />
            </Link>
            <div className="flex items-center gap-4">
              <Link href="/docs" className="text-muted-foreground hover:text-foreground transition hidden sm:block">
                Docs
              </Link>
              <Link href="/dashboard">
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="py-12 sm:py-16 md:py-20 px-4 border-b border-border">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="border-emerald-500/50 text-emerald-400 bg-emerald-500/10 mb-4">
            <Bot className="w-3 h-3 mr-1" />
            Model Context Protocol
          </Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            MCP API Documentation
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-6">
            Connect AI tools like Claude Code and Cursor to your Vaultbrix database.
            Let LLMs natively understand your schema, deploy migrations, and manage data.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="#quick-start">
              <Button className="bg-emerald-600 hover:bg-emerald-700">
                Quick Start
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Link href="/dashboard/settings">
              <Button variant="outline">
                Create API Key
                <KeyRound className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Table of Contents */}
      <section className="py-8 px-4 bg-muted/30 border-b border-border">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap gap-4 justify-center text-sm">
            <a href="#introduction" className="text-muted-foreground hover:text-foreground transition">Introduction</a>
            <span className="text-muted-foreground/30">|</span>
            <a href="#authentication" className="text-muted-foreground hover:text-foreground transition">Authentication</a>
            <span className="text-muted-foreground/30">|</span>
            <a href="#quick-start" className="text-muted-foreground hover:text-foreground transition">Quick Start</a>
            <span className="text-muted-foreground/30">|</span>
            <a href="#available-tools" className="text-muted-foreground hover:text-foreground transition">Available Tools</a>
            <span className="text-muted-foreground/30">|</span>
            <a href="#rate-limits" className="text-muted-foreground hover:text-foreground transition">Rate Limits</a>
            <span className="text-muted-foreground/30">|</span>
            <a href="#security" className="text-muted-foreground hover:text-foreground transition">Security</a>
          </div>
        </div>
      </section>

      {/* Introduction */}
      <section id="introduction" className="py-12 sm:py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
              <Bot className="w-5 h-5 text-blue-400" />
            </div>
            What is MCP?
          </h2>

          <div className="prose prose-invert max-w-none mb-8">
            <p className="text-muted-foreground">
              The <strong className="text-foreground">Model Context Protocol (MCP)</strong> is an open standard that allows
              AI assistants like Claude, GPT, and Cursor to interact with external tools and data sources. Vaultbrix provides
              an MCP server that gives AI tools direct access to your database operations.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 mb-8">
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <Database className="w-8 h-8 text-cyan-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Schema Understanding</h3>
                <p className="text-muted-foreground text-sm">
                  AI tools automatically understand your tables, columns, relationships, and constraints.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <Zap className="w-8 h-8 text-yellow-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Direct Operations</h3>
                <p className="text-muted-foreground text-sm">
                  Deploy migrations, query data, and manage your database directly from AI conversations.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <Shield className="w-8 h-8 text-emerald-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Secure Access</h3>
                <p className="text-muted-foreground text-sm">
                  Scoped API keys with granular permissions. Dangerous operations require confirmation.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-400 mt-0.5" />
              <div>
                <h4 className="text-foreground font-medium mb-1">Why use MCP instead of direct API calls?</h4>
                <p className="text-muted-foreground text-sm">
                  MCP provides a standardized interface that AI tools understand natively. Instead of writing custom integrations,
                  tools like Claude Code and Cursor can immediately work with your database using their built-in MCP support.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Authentication */}
      <section id="authentication" className="py-12 sm:py-16 px-4 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500/20 rounded-lg flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-amber-400" />
            </div>
            Authentication
          </h2>

          <Card className="bg-card/50 border-border mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Creating an API Key</CardTitle>
              <CardDescription>
                API keys provide secure access to the MCP server for your AI tools.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm flex-shrink-0">1</span>
                <div>
                  <p className="text-foreground">Go to <strong>Dashboard &rarr; Settings &rarr; API</strong></p>
                  <p className="text-muted-foreground text-sm">Find the &quot;MCP API Keys&quot; section</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm flex-shrink-0">2</span>
                <div>
                  <p className="text-foreground">Click <strong>&quot;Create API Key&quot;</strong></p>
                  <p className="text-muted-foreground text-sm">Choose a descriptive name like &quot;Claude Code - Development&quot;</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm flex-shrink-0">3</span>
                <div>
                  <p className="text-foreground">Select permissions</p>
                  <p className="text-muted-foreground text-sm">Choose appropriate scopes: <code className="bg-muted px-1.5 py-0.5 rounded text-xs">read</code>, <code className="bg-muted px-1.5 py-0.5 rounded text-xs">write</code>, or <code className="bg-muted px-1.5 py-0.5 rounded text-xs">admin</code></p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm flex-shrink-0">4</span>
                <div>
                  <p className="text-foreground">Copy and save your key</p>
                  <p className="text-muted-foreground text-sm">
                    <strong className="text-amber-400">Important:</strong> The full key is only shown once. Store it securely.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 border-border mb-6">
            <CardHeader>
              <CardTitle className="text-lg">API Key Format</CardTitle>
              <CardDescription>
                Vaultbrix API keys follow a Stripe-style format for easy identification.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto mb-4">
                <code className="text-muted-foreground">{`vbx_live_Kd8fJ3nX2mP9qL5rT7vW4yZ6bC1hN0gA_3a7c
└──┬───┘ └─────────────────┬─────────────────┘ └─┬─┘
 prefix      32 chars random                    checksum`}</code>
              </pre>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-muted/50 p-3 rounded border border-border">
                  <code className="text-emerald-400 text-sm">vbx_live_...</code>
                  <p className="text-muted-foreground/70 text-xs mt-1">Production access - full database operations</p>
                </div>
                <div className="bg-muted/50 p-3 rounded border border-border">
                  <code className="text-amber-400 text-sm">vbx_test_...</code>
                  <p className="text-muted-foreground/70 text-xs mt-1">Test/sandbox only - safe for development</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 border-border">
            <CardHeader>
              <CardTitle className="text-lg">Permission Scopes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded border border-border">
                  <Eye className="w-5 h-5 text-blue-400 mt-0.5" />
                  <div>
                    <code className="text-blue-400 text-sm">read</code>
                    <p className="text-muted-foreground text-sm">View schema, list tables, query data. Safe for browsing.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded border border-border">
                  <Code className="w-5 h-5 text-emerald-400 mt-0.5" />
                  <div>
                    <code className="text-emerald-400 text-sm">write</code>
                    <p className="text-muted-foreground text-sm">Create/modify tables, insert/update data, run migrations.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded border border-border">
                  <Shield className="w-5 h-5 text-red-400 mt-0.5" />
                  <div>
                    <code className="text-red-400 text-sm">admin</code>
                    <p className="text-muted-foreground text-sm">Full access including dangerous operations (drop tables, truncate).</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Quick Start */}
      <section id="quick-start" className="py-12 sm:py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
              <Terminal className="w-5 h-5 text-emerald-400" />
            </div>
            Quick Start
          </h2>

          {/* Claude Code Setup */}
          <Card className="bg-card/50 border-border mb-6">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-purple-500/20 rounded flex items-center justify-center">
                  <Terminal className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <CardTitle className="text-lg">Claude Code Setup</CardTitle>
                  <CardDescription>Configure Claude Code to use Vaultbrix MCP</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-sm">
                Add to <code className="bg-muted px-2 py-0.5 rounded">~/.claude/mcp.json</code>:
              </p>
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
                <code className="text-muted-foreground">{`{
  "mcpServers": {
    "vaultbrix": {
      "command": "curl",
      "args": [
        "-s",
        "-H", "X-API-Key: YOUR_API_KEY",
        "${API_BASE_URL}/mcp-manage/"
      ],
      "env": {}
    }
  }
}`}</code>
              </pre>
              <p className="text-muted-foreground text-sm">
                Or use the HTTP transport directly:
              </p>
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
                <code className="text-muted-foreground">{`{
  "mcpServers": {
    "vaultbrix": {
      "transport": "http",
      "url": "${API_BASE_URL}/mcp-manage/",
      "headers": {
        "X-API-Key": "YOUR_API_KEY"
      }
    }
  }
}`}</code>
              </pre>
            </CardContent>
          </Card>

          {/* Cursor Setup */}
          <Card className="bg-card/50 border-border mb-6">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500/20 rounded flex items-center justify-center">
                  <Code className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <CardTitle className="text-lg">Cursor Setup</CardTitle>
                  <CardDescription>Configure Cursor IDE to use Vaultbrix MCP</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-sm">
                Add to <code className="bg-muted px-2 py-0.5 rounded">.cursor/mcp.json</code> in your project:
              </p>
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
                <code className="text-muted-foreground">{`{
  "mcpServers": {
    "vaultbrix": {
      "transport": "http",
      "url": "${API_BASE_URL}/mcp-manage/",
      "headers": {
        "X-API-Key": "YOUR_API_KEY"
      }
    }
  }
}`}</code>
              </pre>
            </CardContent>
          </Card>

          {/* Direct API Usage */}
          <Card className="bg-card/50 border-border">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-cyan-500/20 rounded flex items-center justify-center">
                  <Zap className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <CardTitle className="text-lg">Direct HTTP Usage</CardTitle>
                  <CardDescription>Call the MCP API directly via HTTP</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
                <code className="text-muted-foreground">{`# List available tools
curl -H "X-API-Key: YOUR_API_KEY" \\
  ${API_BASE_URL}/mcp-manage/tools

# Execute a tool
curl -X POST \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"arguments": {}}' \\
  ${API_BASE_URL}/mcp-manage/tools/list_projects

# Get tool details
curl -H "X-API-Key: YOUR_API_KEY" \\
  ${API_BASE_URL}/mcp-manage/tools/create_migration`}</code>
              </pre>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Available Tools */}
      <section id="available-tools" className="py-12 sm:py-16 px-4 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-cyan-500/20 rounded-lg flex items-center justify-center">
              <Code className="w-5 h-5 text-cyan-400" />
            </div>
            Available Tools
          </h2>

          <div className="space-y-4">
            {/* Read Tools */}
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/50">read</Badge>
                  <CardTitle className="text-lg">Read-Only Operations</CardTitle>
                </div>
                <CardDescription>Safe operations that don&apos;t modify data</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">list_projects</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">List all projects in your tenant</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">get_schema</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Get database schema for a project</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">list_tables</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">List all tables with column details</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">query_data</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Execute SELECT queries</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">list_migrations</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">View migration history</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">get_project_status</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Check project health and metrics</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Write Tools */}
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50">write</Badge>
                  <CardTitle className="text-lg">Write Operations</CardTitle>
                </div>
                <CardDescription>Operations that modify data or schema</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">create_migration</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Create and apply a SQL migration</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">insert_data</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Insert rows into a table</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">update_data</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Update existing rows</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">create_rls_policy</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Create Row Level Security policy</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Dangerous Tools */}
            <Card className="bg-card/50 border-red-500/30">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge className="bg-red-500/20 text-red-400 border-red-500/50">dangerous</Badge>
                  <CardTitle className="text-lg">Dangerous Operations</CardTitle>
                </div>
                <CardDescription>Destructive operations that require confirmation</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5" />
                    <p className="text-muted-foreground text-sm">
                      These tools require an explicit <code className="bg-muted px-1.5 py-0.5 rounded text-xs">confirm: true</code> parameter
                      to prevent accidental data loss.
                    </p>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-muted/50 p-3 rounded border border-red-500/30">
                    <code className="text-red-400 text-sm">drop_table</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Permanently delete a table</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-red-500/30">
                    <code className="text-red-400 text-sm">truncate_table</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Delete all rows from a table</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-red-500/30">
                    <code className="text-red-400 text-sm">delete_data</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Delete rows matching condition</p>
                  </div>
                  <div className="bg-muted/50 p-3 rounded border border-red-500/30">
                    <code className="text-red-400 text-sm">rollback_migration</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Revert a migration</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Rate Limits */}
      <section id="rate-limits" className="py-12 sm:py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-lg flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-400" />
            </div>
            Rate Limits
          </h2>

          <Card className="bg-card/50 border-border mb-6">
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-foreground font-medium">Plan</th>
                      <th className="text-left py-3 px-4 text-foreground font-medium">Monthly Operations</th>
                      <th className="text-left py-3 px-4 text-foreground font-medium">Rate (per minute)</th>
                      <th className="text-left py-3 px-4 text-foreground font-medium">Memory Slots</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-border/50">
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="border-slate-500/50">Free</Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">50</td>
                      <td className="py-3 px-4 text-muted-foreground">5</td>
                      <td className="py-3 px-4 text-muted-foreground">20</td>
                    </tr>
                    <tr className="border-b border-border/50">
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="border-blue-500/50 text-blue-400">Starter</Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">2,000</td>
                      <td className="py-3 px-4 text-muted-foreground">20</td>
                      <td className="py-3 px-4 text-muted-foreground">200</td>
                    </tr>
                    <tr className="border-b border-border/50">
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="border-emerald-500/50 text-emerald-400">Pro</Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">10,000</td>
                      <td className="py-3 px-4 text-muted-foreground">60</td>
                      <td className="py-3 px-4 text-muted-foreground">1,000</td>
                    </tr>
                    <tr className="border-b border-border/50">
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="border-purple-500/50 text-purple-400">Business</Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">50,000</td>
                      <td className="py-3 px-4 text-muted-foreground">120</td>
                      <td className="py-3 px-4 text-muted-foreground">Unlimited</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="border-amber-500/50 text-amber-400">Enterprise</Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">Unlimited</td>
                      <td className="py-3 px-4 text-muted-foreground">Custom</td>
                      <td className="py-3 px-4 text-muted-foreground">Unlimited</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <h4 className="text-foreground font-medium mb-2">Rate Limit Headers</h4>
            <p className="text-muted-foreground text-sm mb-3">
              Every response includes rate limit information:
            </p>
            <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
              <code className="text-muted-foreground">{`X-RateLimit-Limit: 60
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1707840000`}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Security Best Practices */}
      <section id="security" className="py-12 sm:py-16 px-4 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center">
              <Shield className="w-5 h-5 text-red-400" />
            </div>
            Security Best Practices
          </h2>

          <div className="grid sm:grid-cols-2 gap-4 mb-6">
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <RefreshCw className="w-6 h-6 text-emerald-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Rotate Keys Regularly</h3>
                <p className="text-muted-foreground text-sm">
                  Rotate your API keys every 90 days. Use the &quot;Rotate&quot; button in settings to generate a new key
                  while keeping the same permissions.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <Eye className="w-6 h-6 text-blue-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Principle of Least Privilege</h3>
                <p className="text-muted-foreground text-sm">
                  Create separate keys for different purposes. A development tool only needs <code className="bg-muted px-1 rounded text-xs">read</code> access
                  for schema exploration.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <Code className="w-6 h-6 text-amber-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Use Environment Variables</h3>
                <p className="text-muted-foreground text-sm">
                  Never hardcode API keys in your MCP configuration files. Use environment variables or secure secret management.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50 border-border">
              <CardContent className="pt-6">
                <Clock className="w-6 h-6 text-purple-400 mb-3" />
                <h3 className="text-foreground font-medium mb-2">Set Expiration Dates</h3>
                <p className="text-muted-foreground text-sm">
                  For temporary access (contractors, CI/CD), create keys with expiration dates that automatically revoke access.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-red-500/10 border-red-500/30">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-red-400 mt-0.5" />
                <div>
                  <h4 className="text-foreground font-medium mb-2">If Your Key is Compromised</h4>
                  <ol className="text-muted-foreground text-sm space-y-2">
                    <li>1. Immediately revoke the key in Dashboard &rarr; Settings &rarr; API</li>
                    <li>2. Create a new key with the same permissions</li>
                    <li>3. Update all integrations with the new key</li>
                    <li>4. Review the audit log for unauthorized access</li>
                    <li>5. Rotate any other credentials that may have been exposed</li>
                  </ol>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 sm:py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-foreground mb-4">Ready to Connect Your AI Tools?</h2>
          <p className="text-muted-foreground mb-6">
            Create your first API key and start using MCP with Claude Code or Cursor.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/dashboard/settings">
              <Button className="bg-emerald-600 hover:bg-emerald-700">
                Create API Key
                <KeyRound className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <a href="https://github.com/vaultbrix/mcp-examples" target="_blank" rel="noopener noreferrer">
              <Button variant="outline">
                View Examples
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/brand/logo/vaultbrix-logo.svg"
              alt="VaultBrix"
              width={100}
              height={24}
              className="h-6 w-auto hidden dark:block"
            />
            <Image
              src="/brand/logo/vaultbrix-logo-dark.svg"
              alt="VaultBrix"
              width={100}
              height={24}
              className="h-6 w-auto dark:hidden"
            />
          </Link>
          <div className="flex items-center gap-4 text-muted-foreground/70 text-sm">
            <Link href="/docs" className="hover:text-foreground transition">Documentation</Link>
            <Link href="/privacy" className="hover:text-foreground transition">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground transition">Terms</Link>
            <span>&copy; 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
