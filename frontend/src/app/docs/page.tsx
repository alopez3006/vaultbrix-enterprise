import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Rocket,
  Radio,
  Brain,
  Database,
  KeyRound,
  Package,
  Zap,
  GitBranch,
  MessageCircle,
  Activity,
  FileText,
  Terminal,
  Code,
  ExternalLink,
  ArrowRight,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Vaultbrix documentation. Learn how to use the Swiss AI-native database platform, connect your AI tools, and migrate from other providers.",
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Navigation */}
      <nav className="border-b border-border sticky top-0 z-50 bg-background/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2">
              {/* Dark mode: light logo */}
              <Image
                src="/brand/logo/vaultbrix-logo.svg"
                alt="VaultBrix"
                width={140}
                height={32}
                className="h-8 w-auto hidden dark:block"
              />
              {/* Light mode: dark logo */}
              <Image
                src="/brand/logo/vaultbrix-logo-dark.svg"
                alt="VaultBrix"
                width={140}
                height={32}
                className="h-8 w-auto dark:hidden"
              />
            </Link>
            <div className="flex items-center gap-4">
              <Link href="/" className="text-muted-foreground hover:text-foreground transition hidden sm:block">
                Home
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
            Documentation
          </Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            Vaultbrix Documentation
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-6">
            Everything you need to build with Swiss-hosted, AI-native databases.
          </p>
          <Link href="/docs/q&a">
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              View Q&A Documentation
            </Button>
          </Link>
        </div>
      </section>

      {/* Quick Start */}
      <section id="quick-start" className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-6 sm:mb-8">Quick Start</h2>

          {/* Getting Started */}
          <div id="getting-started" className="mb-12">
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                    <Rocket className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <CardTitle className="text-foreground text-lg">Getting Started</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      Create your first project and connect to your database
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">1</span>
                    Create an Account
                  </h4>
                  <p className="text-muted-foreground text-sm ml-8">
                    Sign up at <code className="bg-muted px-2 py-0.5 rounded text-emerald-400">app.vaultbrix.com</code> using email/password, Magic Link, or GitHub OAuth.
                  </p>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">2</span>
                    Create Your First Project
                  </h4>
                  <p className="text-muted-foreground text-sm ml-8 mb-2">
                    Click &quot;New Project&quot; and select your region. Currently available:
                  </p>
                  <ul className="text-muted-foreground text-sm ml-8 space-y-1">
                    <li>• <strong className="text-foreground">CH-GVA-2</strong> - Geneva, Switzerland (GDPR + LPD compliant)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">3</span>
                    Get Your Connection Details
                  </h4>
                  <p className="text-muted-foreground text-sm ml-8 mb-3">
                    From your project dashboard, copy your connection details:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto ml-8">
                    <code className="text-muted-foreground">{`# Project URL
https://YOUR_PROJECT_REF.vaultbrix.com

# API Keys (Settings > API)
ANON_KEY=eyJhbGciOiJIUzI1NiIs...
SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...

# Database Connection
postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.vaultbrix.com:5432/postgres`}</code>
                  </pre>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">4</span>
                    Connect with Supabase Client
                  </h4>
                  <p className="text-muted-foreground text-sm ml-8 mb-3">
                    Vaultbrix is Supabase-compatible. Use the official client libraries:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto ml-8">
                    <code className="text-muted-foreground">{`npm install @supabase/supabase-js

// Initialize client
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'https://YOUR_PROJECT_REF.vaultbrix.com',
  'YOUR_ANON_KEY'
)

// Query your database
const { data, error } = await supabase
  .from('users')
  .select('*')`}</code>
                  </pre>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* API Reference */}
          <div id="api-reference" className="mb-12">
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <Radio className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <CardTitle className="text-foreground text-lg">API Reference</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      REST, GraphQL, and Realtime endpoints
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-cyan-400" />
                    REST API (PostgREST)
                  </h4>
                  <p className="text-muted-foreground text-sm mb-3">
                    Auto-generated RESTful API from your PostgreSQL schema:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                    <code className="text-muted-foreground">{`# Base URL
https://YOUR_PROJECT_REF.vaultbrix.com/rest/v1

# Examples
GET    /rest/v1/users              # List all users
GET    /rest/v1/users?id=eq.1      # Get user by ID
POST   /rest/v1/users              # Create user
PATCH  /rest/v1/users?id=eq.1      # Update user
DELETE /rest/v1/users?id=eq.1      # Delete user

# Headers required
apikey: YOUR_ANON_KEY
Authorization: Bearer YOUR_JWT_TOKEN`}</code>
                  </pre>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <Code className="w-4 h-4 text-pink-400" />
                    GraphQL API
                  </h4>
                  <p className="text-muted-foreground text-sm mb-3">
                    Full GraphQL endpoint powered by pg_graphql:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                    <code className="text-muted-foreground">{`# Endpoint
POST https://YOUR_PROJECT_REF.vaultbrix.com/graphql/v1

# Example query
query {
  usersCollection {
    edges {
      node {
        id
        email
        created_at
      }
    }
  }
}`}</code>
                  </pre>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <Radio className="w-4 h-4 text-green-400" />
                    Realtime API
                  </h4>
                  <p className="text-muted-foreground text-sm mb-3">
                    WebSocket subscriptions for live data:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                    <code className="text-muted-foreground">{`// Subscribe to changes
const channel = supabase
  .channel('db-changes')
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'messages' },
    (payload) => console.log('Change:', payload)
  )
  .subscribe()

// Presence (who's online)
const presenceChannel = supabase.channel('room-1')
presenceChannel.on('presence', { event: 'sync' }, () => {
  console.log('Online:', presenceChannel.presenceState())
})`}</code>
                  </pre>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-amber-400" />
                    Authentication API
                  </h4>
                  <p className="text-muted-foreground text-sm mb-3">
                    GoTrue-based authentication endpoints:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                    <code className="text-muted-foreground">{`# Base URL
https://YOUR_PROJECT_REF.vaultbrix.com/auth/v1

# Endpoints
POST /signup         # Register new user
POST /token          # Sign in (returns JWT)
POST /logout         # Sign out
POST /recover        # Password recovery
POST /magiclink      # Magic link login
GET  /user           # Get current user
PUT  /user           # Update user`}</code>
                  </pre>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* AI Context Engine */}
          <div id="ai-context-engine" className="mb-12">
            <Card className="bg-muted/50 border-emerald-500/50 ring-1 ring-emerald-500/30">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                    <Brain className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <CardTitle className="text-foreground text-lg">AI Context Engine (Snipara)</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      Native AI understanding for your database
                    </CardDescription>
                  </div>
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50">Unique to Vaultbrix</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-muted/50 p-4 rounded-lg border border-border">
                  <h4 className="text-foreground font-medium mb-2">What is the AI Context Engine?</h4>
                  <p className="text-muted-foreground text-sm">
                    Every Vaultbrix project includes Snipara - an AI context engine that allows any LLM (Claude, GPT, etc.)
                    to natively understand your schema, data patterns, and conventions without manual context assembly.
                  </p>
                  <ul className="text-muted-foreground text-sm mt-3 space-y-1">
                    <li>• <strong className="text-emerald-400">95% context compression</strong> - 500K tokens → 5-15K tokens</li>
                    <li>• <strong className="text-emerald-400">Anti-hallucination</strong> - Source-tagged facts, no made-up data</li>
                    <li>• <strong className="text-emerald-400">Persistent memory</strong> - AI remembers your conventions across sessions</li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-purple-400" />
                    MCP Setup for Claude Code
                  </h4>
                  <p className="text-muted-foreground text-sm mb-3">
                    Add to <code className="bg-muted px-2 py-0.5 rounded text-muted-foreground">~/.claude/mcp.json</code>:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                    <code className="text-muted-foreground">{`{
  "mcpServers": {
    "vaultbrix": {
      "command": "npx",
      "args": [
        "-y",
        "@vaultbrix/mcp-server",
        "--project", "YOUR_PROJECT_SLUG"
      ]
    }
  }
}`}</code>
                  </pre>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <Code className="w-4 h-4 text-blue-400" />
                    MCP Setup for Cursor
                  </h4>
                  <p className="text-muted-foreground text-sm mb-3">
                    Add to <code className="bg-muted px-2 py-0.5 rounded text-muted-foreground">.cursor/mcp.json</code>:
                  </p>
                  <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                    <code className="text-muted-foreground">{`{
  "mcpServers": {
    "vaultbrix": {
      "command": "npx",
      "args": [
        "-y",
        "@vaultbrix/mcp-server",
        "--project", "YOUR_PROJECT_SLUG"
      ]
    }
  }
}`}</code>
                  </pre>
                </div>

                <div>
                  <h4 className="text-foreground font-medium mb-3">Available MCP Tools</h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="bg-muted/50 p-3 rounded border border-border">
                      <code className="text-emerald-400 text-sm">rlm_context_query</code>
                      <p className="text-muted-foreground/70 text-xs mt-1">Full documentation query with semantic search</p>
                    </div>
                    <div className="bg-muted/50 p-3 rounded border border-border">
                      <code className="text-emerald-400 text-sm">rlm_ask</code>
                      <p className="text-muted-foreground/70 text-xs mt-1">Quick query with predictable token count</p>
                    </div>
                    <div className="bg-muted/50 p-3 rounded border border-border">
                      <code className="text-emerald-400 text-sm">rlm_remember</code>
                      <p className="text-muted-foreground/70 text-xs mt-1">Store decisions, learnings, and context</p>
                    </div>
                    <div className="bg-muted/50 p-3 rounded border border-border">
                      <code className="text-emerald-400 text-sm">rlm_recall</code>
                      <p className="text-muted-foreground/70 text-xs mt-1">Retrieve relevant memories</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Feature Documentation */}
      <section id="features" className="py-12 sm:py-16 px-4 bg-muted/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-6 sm:mb-8">Features</h2>
          <div className="grid md:grid-cols-2 gap-6">

            {/* Database */}
            <Card id="database" className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Database className="w-6 h-6 text-cyan-400" />
                  <CardTitle className="text-foreground text-lg">Database</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  PostgreSQL 17 with enterprise extensions, hosted in Switzerland.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">pgvector</span>
                      <span className="text-muted-foreground/70"> - Vector embeddings for AI/ML applications</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Row Level Security</span>
                      <span className="text-muted-foreground/70"> - Fine-grained access control at row level</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">SQL Editor</span>
                      <span className="text-muted-foreground/70"> - Browser-based query interface</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Schema Isolation</span>
                      <span className="text-muted-foreground/70"> - Multi-tenant with schema-per-tenant</span>
                    </div>
                  </div>
                </div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Create table with embeddings
CREATE TABLE documents (
  id SERIAL PRIMARY KEY,
  content TEXT,
  embedding vector(1536)
);`}</code>
                </pre>
              </CardContent>
            </Card>

            {/* Authentication */}
            <Card id="authentication" className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <KeyRound className="w-6 h-6 text-amber-400" />
                  <CardTitle className="text-foreground text-lg">Authentication</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  GoTrue-based auth with multiple providers and enterprise SSO.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Email/Password</span>
                      <span className="text-muted-foreground/70"> - Traditional signup with confirmation</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Magic Links</span>
                      <span className="text-muted-foreground/70"> - Passwordless email login</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">OAuth Providers</span>
                      <span className="text-muted-foreground/70"> - GitHub, Google, GitLab, and more</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-amber-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">JWT Sessions</span>
                      <span className="text-muted-foreground/70"> - Secure token-based auth</span>
                    </div>
                  </div>
                </div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`// Sign up
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'secure-password'
})

// Sign in with OAuth
await supabase.auth.signInWithOAuth({
  provider: 'github'
})`}</code>
                </pre>
              </CardContent>
            </Card>

            {/* Storage */}
            <Card id="storage" className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Package className="w-6 h-6 text-orange-400" />
                  <CardTitle className="text-foreground text-lg">Storage</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  S3-compatible object storage with access policies.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Buckets</span>
                      <span className="text-muted-foreground/70"> - Organize files into containers</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Access Policies</span>
                      <span className="text-muted-foreground/70"> - RLS-based file permissions</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">CDN Integration</span>
                      <span className="text-muted-foreground/70"> - Fast global delivery</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Swiss Storage</span>
                      <span className="text-muted-foreground/70"> - Infomaniak Swiss Cloud</span>
                    </div>
                  </div>
                </div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`// Upload file
const { data, error } = await supabase.storage
  .from('avatars')
  .upload('user-123.png', file)

// Get public URL
const { data: { publicUrl } } = supabase.storage
  .from('avatars')
  .getPublicUrl('user-123.png')`}</code>
                </pre>
              </CardContent>
            </Card>

            {/* Edge Functions */}
            <Card id="edge-functions" className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Zap className="w-6 h-6 text-yellow-400" />
                  <CardTitle className="text-foreground text-lg">Edge Functions</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Serverless TypeScript/Deno functions running in Switzerland.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Deno Runtime</span>
                      <span className="text-muted-foreground/70"> - TypeScript native, secure by default</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Sub-100ms Cold Start</span>
                      <span className="text-muted-foreground/70"> - Fast function invocation</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Version History</span>
                      <span className="text-muted-foreground/70"> - Rollback to previous versions</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Environment Variables</span>
                      <span className="text-muted-foreground/70"> - Secure secrets management</span>
                    </div>
                  </div>
                </div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`// functions/hello/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts"

Deno.serve(async (req) => {
  const { name } = await req.json()
  return new Response(
    JSON.stringify({ message: \`Hello \${name}!\` }),
    { headers: { 'Content-Type': 'application/json' } }
  )
})`}</code>
                </pre>
              </CardContent>
            </Card>

            {/* Realtime */}
            <Card id="realtime" className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Radio className="w-6 h-6 text-green-400" />
                  <CardTitle className="text-foreground text-lg">Realtime</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  WebSocket-based real-time subscriptions and presence.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Database Changes</span>
                      <span className="text-muted-foreground/70"> - Subscribe to INSERT/UPDATE/DELETE</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Presence</span>
                      <span className="text-muted-foreground/70"> - Track online users in real-time</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Broadcast</span>
                      <span className="text-muted-foreground/70"> - Send messages to all subscribers</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Filtered Subscriptions</span>
                      <span className="text-muted-foreground/70"> - Only receive relevant changes</span>
                    </div>
                  </div>
                </div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`// Subscribe to new messages
supabase
  .channel('messages')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'messages'
  }, (payload) => {
    console.log('New message:', payload.new)
  })
  .subscribe()`}</code>
                </pre>
              </CardContent>
            </Card>

            {/* Branching */}
            <Card id="branching" className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <GitBranch className="w-6 h-6 text-violet-400" />
                  <CardTitle className="text-foreground text-lg">Database Branching</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Git-like branching for your database schema and data.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Instant Branches</span>
                      <span className="text-muted-foreground/70"> - Create isolated dev environments</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Schema Diff</span>
                      <span className="text-muted-foreground/70"> - Visualize changes between branches</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Safe Merge</span>
                      <span className="text-muted-foreground/70"> - Conflict detection before merging</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Reset & Rollback</span>
                      <span className="text-muted-foreground/70"> - Revert to any previous state</span>
                    </div>
                  </div>
                </div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`# Create a branch
vaultbrix branch create feature-auth

# Make changes to your branch
# ... run migrations, test data

# View diff
vaultbrix branch diff feature-auth

# Merge to production
vaultbrix branch merge feature-auth`}</code>
                </pre>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Resources (Roadmap) */}
      <section id="resources" className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-6 sm:mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground">Resources</h2>
            <Badge variant="outline" className="border-border text-muted-foreground">Roadmap</Badge>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Link href="/community-waitlist" className="bg-muted/50 border border-border rounded-lg p-4 hover:bg-muted/70 transition-colors group">
              <div className="flex items-center justify-between mb-2">
                <MessageCircle className="w-6 h-6 text-blue-400" />
                <Badge variant="outline" className="border-border text-muted-foreground/70 text-xs">Join Waitlist</Badge>
              </div>
              <div className="text-foreground font-medium group-hover:text-primary transition-colors">Community</div>
              <div className="text-muted-foreground text-sm">Discord server for discussions</div>
            </Link>

            <a href="https://status.vaultbrix.com" target="_blank" rel="noopener noreferrer" className="bg-muted/50 border border-border rounded-lg p-4 hover:bg-muted/70 transition-colors group">
              <div className="flex items-center justify-between mb-2">
                <Activity className="w-6 h-6 text-green-400" />
                <ExternalLink className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="text-foreground font-medium group-hover:text-primary transition-colors">Status Page</div>
              <div className="text-muted-foreground text-sm">Service status and incidents</div>
            </a>

            <Link href="/changelog" className="bg-muted/50 border border-border rounded-lg p-4 hover:bg-muted/70 transition-colors group">
              <div className="flex items-center justify-between mb-2">
                <FileText className="w-6 h-6 text-purple-400" />
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </div>
              <div className="text-foreground font-medium group-hover:text-primary transition-colors">Changelog</div>
              <div className="text-muted-foreground text-sm">Latest updates and releases</div>
            </Link>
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
            <Link href="/privacy" className="hover:text-foreground transition">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground transition">Terms</Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
