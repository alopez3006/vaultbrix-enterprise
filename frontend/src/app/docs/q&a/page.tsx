import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Rocket,
  Database,
  KeyRound,
  Code,
  Shield,
  Users,
  Globe,
  Clock,
  Brain,
  Bot,
  GitBranch,
  Terminal,
  Lock,
  FileCode,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
  Info,
  Layers,
  RefreshCw,
  HardDrive,
  Flag,
  BookOpen,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Q&A Documentation - Vaultbrix",
  description:
    "Comprehensive Vaultbrix Q&A documentation covering database setup, authentication, RLS policies, migrations, MCP integration, and Swiss compliance.",
};

export default function QAPage() {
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
              <Link href="/docs" className="text-muted-foreground hover:text-foreground transition hidden sm:block">
                Docs Overview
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
            Q&A Documentation
          </Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            Complete Vaultbrix Documentation
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Everything you need to know about Swiss-hosted, AI-native databases. From getting started to advanced MCP integration.
          </p>
        </div>
      </section>

      {/* Table of Contents */}
      <section className="py-8 px-4 border-b border-border bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-lg font-semibold text-foreground mb-4">Quick Navigation</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <h3 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                <Rocket className="w-4 h-4" />
                Getting Started
              </h3>
              <ul className="text-muted-foreground text-sm space-y-1">
                <li><a href="#what-is-vaultbrix" className="hover:text-foreground transition">What is Vaultbrix?</a></li>
                <li><a href="#create-project" className="hover:text-foreground transition">Creating a Project</a></li>
                <li><a href="#api-keys" className="hover:text-foreground transition">API Keys</a></li>
                <li><a href="#connect-supabase-js" className="hover:text-foreground transition">Connect supabase-js</a></li>
                <li><a href="#nextjs-integration" className="hover:text-foreground transition">Next.js Integration</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-amber-400 font-medium mb-2 flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                Authentication & RLS
              </h3>
              <ul className="text-muted-foreground text-sm space-y-1">
                <li><a href="#gotrue-auth" className="hover:text-foreground transition">GoTrue Authentication</a></li>
                <li><a href="#user-sessions" className="hover:text-foreground transition">Users & Sessions</a></li>
                <li><a href="#what-is-rls" className="hover:text-foreground transition">What is RLS?</a></li>
                <li><a href="#first-rls-policy" className="hover:text-foreground transition">First RLS Policy</a></li>
                <li><a href="#multi-tenant-rls" className="hover:text-foreground transition">Multi-Tenant RLS</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-violet-400 font-medium mb-2 flex items-center gap-2">
                <GitBranch className="w-4 h-4" />
                Operations
              </h3>
              <ul className="text-muted-foreground text-sm space-y-1">
                <li><a href="#service-role-keys" className="hover:text-foreground transition">Service Role Keys</a></li>
                <li><a href="#migrations" className="hover:text-foreground transition">Database Migrations</a></li>
                <li><a href="#branching" className="hover:text-foreground transition">Database Branching</a></li>
                <li><a href="#pitr-backups" className="hover:text-foreground transition">PITR & Backups</a></li>
                <li><a href="#migrate-from-supabase" className="hover:text-foreground transition">Migrate from Supabase</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-cyan-400 font-medium mb-2 flex items-center gap-2">
                <Brain className="w-4 h-4" />
                AI & Compliance
              </h3>
              <ul className="text-muted-foreground text-sm space-y-1">
                <li><a href="#what-is-mcp" className="hover:text-foreground transition">What is MCP?</a></li>
                <li><a href="#agent-context-ops" className="hover:text-foreground transition">Agent Context Operations</a></li>
                <li><a href="#agent-memory" className="hover:text-foreground transition">Persistent Agent Memory</a></li>
                <li><a href="#cursor-claude-setup" className="hover:text-foreground transition">Cursor/Claude Setup</a></li>
                <li><a href="#swiss-compliance" className="hover:text-foreground transition">Swiss Compliance</a></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: Getting Started */}
      <section id="getting-started-section" className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
              <Rocket className="w-5 h-5 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Getting Started</h2>
          </div>

          {/* Doc 1: What is Vaultbrix */}
          <Card id="what-is-vaultbrix" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-400" />
                What is Vaultbrix and how does it compare to Supabase?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Vaultbrix is a Supabase-compatible database platform hosted exclusively in Switzerland. It provides the same APIs (PostgREST, GoTrue, Realtime, Storage) with added AI context features through the Snipara engine. Your existing Supabase client code works unchanged.
                </p>
              </div>

              {/* Supabase Compatibility */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Code className="w-4 h-4 text-blue-400" />
                  Supabase-Compatible Behavior
                </h4>
                <p className="text-muted-foreground text-sm mb-3">
                  Vaultbrix implements the complete Supabase stack:
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">PostgREST</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Auto-generated REST API from your schema</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">GoTrue</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Authentication with JWT, OAuth, Magic Links</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">Realtime</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">WebSocket subscriptions and presence</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">Storage</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">S3-compatible object storage with RLS</p>
                  </div>
                </div>
              </div>

              {/* Vaultbrix Differences */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Flag className="w-4 h-4 text-red-400" />
                  Vaultbrix-Specific Features
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Swiss Data Residency</span>
                      <span className="text-muted-foreground/70"> - All data stored in Geneva (CH-GVA-2), subject to Swiss LPD, not US CLOUD Act</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Snipara Context Engine</span>
                      <span className="text-muted-foreground/70"> - 95% schema compression for AI tools, anti-hallucination, persistent memory</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">MCP Server</span>
                      <span className="text-muted-foreground/70"> - Native integration with Claude Code, Cursor, and other AI assistants</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Governed AI Access</span>
                      <span className="text-muted-foreground/70"> - All AI operations metered, audited, and controllable via policies</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Example */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-green-400" />
                  Example: Same Code, Different Host
                </h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// This code works identically on Supabase and Vaultbrix
import { createClient } from '@supabase/supabase-js'

// Supabase
const supabase = createClient(
  'https://abc123.supabase.co',
  'your-anon-key'
)

// Vaultbrix - just change the URL
const vaultbrix = createClient(
  'https://abc123.vaultbrix.com',
  'your-anon-key'
)

// All operations work the same
const { data, error } = await vaultbrix
  .from('users')
  .select('*')
  .eq('active', true)`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>

          {/* Doc 2: Creating a Project */}
          <Card id="create-project" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Rocket className="w-5 h-5 text-emerald-400" />
                How do I create my first Vaultbrix project?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Sign up at app.vaultbrix.com, click &quot;New Project,&quot; select the Swiss region (CH-GVA-2), and your PostgreSQL database with all Supabase services will be ready within 60 seconds.
                </p>
              </div>

              {/* Steps */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Step-by-Step Process</h4>
                <div className="space-y-4">
                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">1</span>
                      Create Account
                    </h5>
                    <p className="text-muted-foreground text-sm ml-8">
                      Visit <code className="bg-muted px-2 py-0.5 rounded text-emerald-400">app.vaultbrix.com</code> and sign up using email/password, Magic Link, or GitHub OAuth.
                    </p>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">2</span>
                      Click &quot;New Project&quot;
                    </h5>
                    <p className="text-muted-foreground text-sm ml-8">
                      From your dashboard, click the &quot;New Project&quot; button. Enter a project name (lowercase, alphanumeric, hyphens allowed).
                    </p>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">3</span>
                      Select Region
                    </h5>
                    <p className="text-muted-foreground text-sm ml-8 mb-2">
                      Currently available:
                    </p>
                    <ul className="text-muted-foreground text-sm ml-8 space-y-1">
                      <li>• <strong className="text-foreground">CH-GVA-2</strong> - Geneva, Switzerland (GDPR + LPD compliant)</li>
                    </ul>
                    <p className="text-muted-foreground/70 text-xs ml-8 mt-2">
                      DE-FRA-1 (Frankfurt) planned for Q2 2026
                    </p>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">4</span>
                      Set Database Password
                    </h5>
                    <p className="text-muted-foreground text-sm ml-8">
                      Create a strong password for your PostgreSQL superuser. Store this securely - it cannot be recovered, only reset.
                    </p>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">5</span>
                      Project Ready
                    </h5>
                    <p className="text-muted-foreground text-sm ml-8">
                      Within 60 seconds, your project is provisioned with:
                    </p>
                    <ul className="text-muted-foreground text-sm ml-8 mt-2 space-y-1">
                      <li>• PostgreSQL 17 database with pgvector enabled</li>
                      <li>• PostgREST API endpoint</li>
                      <li>• GoTrue authentication</li>
                      <li>• Realtime WebSocket server</li>
                      <li>• Storage bucket system</li>
                      <li>• Snipara context engine (auto-provisioned)</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Connection Details */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-cyan-400" />
                  Your Connection Details
                </h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# Project URL
https://YOUR_PROJECT_REF.vaultbrix.com

# API Keys (Settings > API)
ANON_KEY=eyJhbGciOiJIUzI1NiIs...
SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...

# Direct Database Connection
postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.vaultbrix.com:5432/postgres

# Pooled Connection (recommended for serverless)
postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.vaultbrix.com:6543/postgres`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>

          {/* Doc 3: API Keys */}
          <Card id="api-keys" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-400" />
                What are the API keys and when do I use each one?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Use the <strong>anon key</strong> in client-side code (browsers, mobile apps) - it respects Row Level Security. Use the <strong>service role key</strong> only in secure backend environments - it bypasses all RLS policies.
                </p>
              </div>

              {/* Key Comparison */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Key Comparison</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left text-muted-foreground py-2 pr-4">Key</th>
                        <th className="text-left text-muted-foreground py-2 pr-4">Use In</th>
                        <th className="text-left text-muted-foreground py-2 pr-4">RLS</th>
                        <th className="text-left text-muted-foreground py-2">Risk Level</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-border">
                        <td className="text-emerald-400 py-2 pr-4">anon key</td>
                        <td className="text-muted-foreground py-2 pr-4">Browsers, mobile apps, public code</td>
                        <td className="text-green-400 py-2 pr-4">Enforced</td>
                        <td className="text-green-400 py-2">Safe to expose</td>
                      </tr>
                      <tr>
                        <td className="text-red-400 py-2 pr-4">service role key</td>
                        <td className="text-muted-foreground py-2 pr-4">Backend servers, cron jobs, admin scripts</td>
                        <td className="text-red-400 py-2 pr-4">Bypassed</td>
                        <td className="text-red-400 py-2">Never expose</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Examples */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Code className="w-4 h-4 text-green-400" />
                  Correct Usage
                </h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// CLIENT-SIDE (React, Next.js pages, mobile)
// Use ANON key - safe to expose
const supabase = createClient(
  process.env.NEXT_PUBLIC_VAULTBRIX_URL,
  process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY // Public env var
)

// SERVER-SIDE (API routes, cron jobs, admin scripts)
// Use SERVICE ROLE key - never expose
const adminClient = createClient(
  process.env.VAULTBRIX_URL,
  process.env.VAULTBRIX_SERVICE_ROLE_KEY // Private env var
)`}</code>
                </pre>
              </div>

              {/* Warning */}
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <h4 className="text-red-400 font-medium mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Security Warning
                </h4>
                <p className="text-muted-foreground text-sm">
                  Never use the service role key in client-side code. It grants full database access, bypassing all security policies. If compromised, rotate it immediately in Settings → API Keys.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Doc 4: Connect supabase-js */}
          <Card id="connect-supabase-js" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Code className="w-5 h-5 text-blue-400" />
                How do I connect supabase-js to my Vaultbrix project?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Install <code className="bg-slate-800 px-1.5 py-0.5 rounded">@supabase/supabase-js</code>, then call <code className="bg-slate-800 px-1.5 py-0.5 rounded">createClient()</code> with your Vaultbrix URL and anon key. The client is fully compatible - no code changes required beyond the URL.
                </p>
              </div>

              {/* Installation */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-green-400" />
                  Installation
                </h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# npm
npm install @supabase/supabase-js

# pnpm
pnpm add @supabase/supabase-js

# yarn
yarn add @supabase/supabase-js`}</code>
                </pre>
              </div>

              {/* Basic Setup */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Basic Setup</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// lib/vaultbrix.ts
import { createClient } from '@supabase/supabase-js'

const vaultbrixUrl = 'https://YOUR_PROJECT_REF.vaultbrix.com'
const vaultbrixAnonKey = 'YOUR_ANON_KEY'

export const supabase = createClient(vaultbrixUrl, vaultbrixAnonKey)

// Usage
const { data, error } = await supabase
  .from('posts')
  .select('id, title, author:users(name)')
  .order('created_at', { ascending: false })
  .limit(10)`}</code>
                </pre>
              </div>

              {/* TypeScript Support */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-blue-400" />
                  TypeScript Support
                </h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// Generate types from your schema
npx supabase gen types typescript \\
  --project-id YOUR_PROJECT_REF \\
  --schema public > types/database.ts

// Use typed client
import { createClient } from '@supabase/supabase-js'
import type { Database } from './types/database'

export const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_VAULTBRIX_URL!,
  process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY!
)

// Now you get full autocomplete
const { data } = await supabase
  .from('posts')  // ← Autocompletes table names
  .select('*')    // ← Knows column types`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>

          {/* Doc 5: Next.js Integration */}
          <Card id="nextjs-integration" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Layers className="w-5 h-5 text-muted-foreground" />
                How do I integrate Vaultbrix with Next.js?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Use <code className="bg-slate-800 px-1.5 py-0.5 rounded">@supabase/ssr</code> for Server Components and Server Actions. Create separate browser and server clients to handle cookies properly. The setup is identical to Supabase - just change the URL.
                </p>
              </div>

              {/* Installation */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Installation</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`npm install @supabase/supabase-js @supabase/ssr`}</code>
                </pre>
              </div>

              {/* Environment Variables */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Environment Variables</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# .env.local
NEXT_PUBLIC_VAULTBRIX_URL=https://YOUR_PROJECT_REF.vaultbrix.com
NEXT_PUBLIC_VAULTBRIX_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
VAULTBRIX_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...`}</code>
                </pre>
              </div>

              {/* Browser Client */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Browser Client (Client Components)</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// lib/vaultbrix/client.ts
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_VAULTBRIX_URL!,
    process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY!
  )
}`}</code>
                </pre>
              </div>

              {/* Server Client */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Server Client (Server Components, Actions)</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// lib/vaultbrix/server.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_VAULTBRIX_URL!,
    process.env.NEXT_PUBLIC_VAULTBRIX_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from Server Component - ignore
          }
        },
      },
    }
  )
}`}</code>
                </pre>
              </div>

              {/* Usage Example */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Usage in Server Component</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// app/posts/page.tsx
import { createClient } from '@/lib/vaultbrix/server'

export default async function PostsPage() {
  const supabase = await createClient()

  const { data: posts } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <ul>
      {posts?.map(post => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  )
}`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* SECTION 2: Authentication & RLS */}
      <section id="auth-rls-section" className="py-12 sm:py-16 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-amber-500/20 rounded-lg flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-amber-400" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Authentication & Row Level Security</h2>
          </div>

          {/* Doc 6: GoTrue Authentication */}
          <Card id="gotrue-auth" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-400" />
                How does GoTrue authentication work in Vaultbrix?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  GoTrue is the authentication server that handles sign-up, sign-in, OAuth, Magic Links, and JWT issuance. It&apos;s identical to Supabase Auth - your existing auth code works unchanged. JWTs contain user claims that integrate directly with PostgreSQL RLS policies.
                </p>
              </div>

              {/* Auth Methods */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Supported Authentication Methods</h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-amber-400 font-medium">Email/Password</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Traditional signup with email confirmation</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-amber-400 font-medium">Magic Link</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Passwordless email login</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-amber-400 font-medium">OAuth Providers</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">GitHub, Google, GitLab, Azure, and more</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-amber-400 font-medium">Phone/SMS</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">OTP via SMS (requires Twilio)</p>
                  </div>
                </div>
              </div>

              {/* Examples */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-green-400" />
                  Authentication Examples
                </h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// Sign up with email/password
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'secure-password-123',
  options: {
    data: { full_name: 'John Doe' }  // Custom user metadata
  }
})

// Sign in
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'secure-password-123'
})

// Magic Link (passwordless)
const { error } = await supabase.auth.signInWithOtp({
  email: 'user@example.com',
  options: {
    emailRedirectTo: 'https://yourapp.com/auth/callback'
  }
})

// OAuth (GitHub)
const { error } = await supabase.auth.signInWithOAuth({
  provider: 'github',
  options: {
    redirectTo: 'https://yourapp.com/auth/callback'
  }
})`}</code>
                </pre>
              </div>

              {/* Vaultbrix-Specific */}
              <div className="bg-muted/30 border border-border rounded-lg p-4">
                <h4 className="text-foreground font-medium mb-2 flex items-center gap-2">
                  <Flag className="w-4 h-4 text-red-400" />
                  Vaultbrix-Specific: Swiss Data Storage
                </h4>
                <p className="text-muted-foreground text-sm">
                  All authentication data (user records, sessions, tokens) is stored in Swiss datacenters. Password hashes use bcrypt with configurable work factor. Session JWTs are signed with keys stored exclusively in Switzerland, not subject to US CLOUD Act.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Doc 7: Users & Sessions */}
          <Card id="user-sessions" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400" />
                How do I manage users and sessions?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Use <code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase.auth.getUser()</code> to get the current authenticated user and <code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase.auth.getSession()</code> for the JWT session. Listen to <code className="bg-slate-800 px-1.5 py-0.5 rounded">onAuthStateChange</code> for real-time auth events.
                </p>
              </div>

              {/* Session Management */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Session Management</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// Get current user (validates JWT with server)
const { data: { user }, error } = await supabase.auth.getUser()

if (user) {
  console.log('User ID:', user.id)
  console.log('Email:', user.email)
  console.log('Metadata:', user.user_metadata)
}

// Get session (local, doesn't call server)
const { data: { session } } = await supabase.auth.getSession()

if (session) {
  console.log('Access Token:', session.access_token)
  console.log('Expires at:', new Date(session.expires_at * 1000))
}

// Listen for auth changes
supabase.auth.onAuthStateChange((event, session) => {
  switch (event) {
    case 'SIGNED_IN':
      console.log('User signed in:', session?.user.email)
      break
    case 'SIGNED_OUT':
      console.log('User signed out')
      break
    case 'TOKEN_REFRESHED':
      console.log('Token refreshed')
      break
  }
})`}</code>
                </pre>
              </div>

              {/* User Management */}
              <div>
                <h4 className="text-foreground font-medium mb-3">User Management</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// Update user metadata
const { data, error } = await supabase.auth.updateUser({
  data: {
    full_name: 'Jane Doe',
    avatar_url: 'https://example.com/avatar.png'
  }
})

// Change password
const { error } = await supabase.auth.updateUser({
  password: 'new-secure-password'
})

// Sign out
await supabase.auth.signOut()

// Sign out from all devices (server-side with service role)
await adminClient.auth.admin.signOut(userId, 'global')`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>

          {/* Doc 8: What is RLS */}
          <Card id="what-is-rls" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Shield className="w-5 h-5 text-green-400" />
                What is Row Level Security (RLS)?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Row Level Security is a PostgreSQL feature that restricts which rows a user can access based on policies you define. When enabled, users can only see or modify rows that match their policy conditions - even if they try to bypass your application logic.
                </p>
              </div>

              {/* How It Works */}
              <div>
                <h4 className="text-foreground font-medium mb-3">How RLS Works</h4>
                <p className="text-muted-foreground text-sm mb-3">
                  RLS policies are SQL expressions evaluated for every row. PostgreSQL checks each row against the policy before returning results or allowing modifications.
                </p>
                <div className="bg-muted/30 p-4 rounded border border-border">
                  <pre className="text-muted-foreground text-xs sm:text-sm overflow-x-auto">{`SELECT * FROM posts WHERE user_id = 'alice';

-- Without RLS: Returns all posts where user_id = 'alice'
-- With RLS: Returns only rows where BOTH:
--   1. user_id = 'alice'
--   2. The current user's policy allows access`}</pre>
                </div>
              </div>

              {/* Why RLS */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Why Use RLS?</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Defense in depth</span>
                      <span className="text-muted-foreground/70"> - Security at the database level, not just application</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Can&apos;t be bypassed</span>
                      <span className="text-muted-foreground/70"> - Even direct SQL access respects policies</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Declarative</span>
                      <span className="text-muted-foreground/70"> - Security rules are explicit SQL, easy to audit</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Required for anon key</span>
                      <span className="text-muted-foreground/70"> - Client-side access depends entirely on RLS</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Vaultbrix Requirement */}
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
                <h4 className="text-amber-400 font-medium mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Vaultbrix Requirement
                </h4>
                <p className="text-muted-foreground text-sm">
                  Vaultbrix enforces RLS on all new tables by default. Tables without policies block all access from the anon key. This prevents accidental data exposure - you must explicitly define who can access what.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Doc 9: First RLS Policy */}
          <Card id="first-rls-policy" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <FileCode className="w-5 h-5 text-cyan-400" />
                How do I write my first RLS policy?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Enable RLS on your table with <code className="bg-slate-800 px-1.5 py-0.5 rounded">ALTER TABLE ... ENABLE ROW LEVEL SECURITY</code>, then create policies using <code className="bg-slate-800 px-1.5 py-0.5 rounded">CREATE POLICY</code>. Use <code className="bg-slate-800 px-1.5 py-0.5 rounded">auth.uid()</code> to reference the current user&apos;s ID from their JWT.
                </p>
              </div>

              {/* Basic Example */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Basic User-Owned Data Policy</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`-- 1. Create a table
CREATE TABLE posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable RLS (required!)
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Users can read their own posts
CREATE POLICY "Users can view own posts"
  ON posts FOR SELECT
  USING (auth.uid() = user_id);

-- 4. Policy: Users can create posts as themselves
CREATE POLICY "Users can create own posts"
  ON posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- 5. Policy: Users can update their own posts
CREATE POLICY "Users can update own posts"
  ON posts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 6. Policy: Users can delete their own posts
CREATE POLICY "Users can delete own posts"
  ON posts FOR DELETE
  USING (auth.uid() = user_id);`}</code>
                </pre>
              </div>

              {/* Key Concepts */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Key Concepts</h4>
                <div className="space-y-3">
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">USING</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Condition for SELECT, UPDATE (existing rows), DELETE</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">WITH CHECK</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Condition for INSERT, UPDATE (new values)</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">auth.uid()</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Returns the authenticated user&apos;s ID from the JWT</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-cyan-400 text-sm">auth.jwt()</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Returns the full JWT payload for custom claims</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Doc 10: Multi-Tenant RLS */}
          <Card id="multi-tenant-rls" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Layers className="w-5 h-5 text-violet-400" />
                How do I build multi-tenant SaaS with RLS?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Add a <code className="bg-slate-800 px-1.5 py-0.5 rounded">tenant_id</code> column to every table, store the tenant in user metadata or JWT claims, and create RLS policies that filter by tenant. Vaultbrix recommends using custom JWT claims set via database triggers for performance.
                </p>
              </div>

              {/* Schema Pattern */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Multi-Tenant Schema Pattern</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`-- Tenants (organizations)
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User-tenant memberships
CREATE TABLE tenant_members (
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  PRIMARY KEY (tenant_id, user_id)
);

-- Tenant-scoped data
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see projects in their tenants
CREATE POLICY "Tenant isolation"
  ON projects FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM tenant_members
      WHERE user_id = auth.uid()
    )
  );`}</code>
                </pre>
              </div>

              {/* Performance Tip */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <h4 className="text-blue-400 font-medium mb-2 flex items-center gap-2">
                  <Info className="w-4 h-4" />
                  Performance Tip
                </h4>
                <p className="text-muted-foreground text-sm">
                  For high-traffic apps, avoid subqueries in RLS policies. Instead, set the current tenant in the JWT claims using a login hook, then reference it with <code className="bg-slate-800 px-1.5 py-0.5 rounded">(auth.jwt() -&gt;&gt; &apos;tenant_id&apos;)::uuid</code>.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* SECTION 3: Operations */}
      <section id="operations-section" className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-violet-500/20 rounded-lg flex items-center justify-center">
              <GitBranch className="w-5 h-5 text-violet-400" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Operations & Migrations</h2>
          </div>

          {/* Doc 11: Service Role Keys */}
          <Card id="service-role-keys" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Lock className="w-5 h-5 text-red-400" />
                How do I use service role keys safely?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  The service role key bypasses all RLS policies - treat it like a root password. Store it in environment variables, never in client code. Use it only in backend code for admin operations, webhooks, and cron jobs. Rotate immediately if exposed.
                </p>
              </div>

              {/* Valid Use Cases */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Valid Use Cases</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Admin dashboards</span>
                      <span className="text-muted-foreground/70"> - Need to see all data across users</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Background jobs</span>
                      <span className="text-muted-foreground/70"> - Operate without user context (cron, queues)</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Webhooks</span>
                      <span className="text-muted-foreground/70"> - Process events from external systems (Stripe, etc.)</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Data migrations</span>
                      <span className="text-muted-foreground/70"> - Bulk operations across tables</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Never Do This */}
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <h4 className="text-red-400 font-medium mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Never Do This
                </h4>
                <ul className="text-muted-foreground text-sm space-y-1">
                  <li>• Use in client-side JavaScript (browsers)</li>
                  <li>• Embed in mobile apps</li>
                  <li>• Commit to Git repositories</li>
                  <li>• Share via Slack/email</li>
                  <li>• Log the full key value</li>
                </ul>
              </div>

              {/* Example */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Secure Usage Pattern</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// lib/vaultbrix-admin.ts (server-only!)
import { createClient } from '@supabase/supabase-js'

export function createAdminClient() {
  return createClient(
    process.env.VAULTBRIX_URL!,
    process.env.VAULTBRIX_SERVICE_ROLE_KEY!
  )
}

// app/api/admin/users/[id]/route.ts
import { createAdminClient } from '@/lib/vaultbrix-admin'
import { checkAdminAuth } from '@/lib/auth'

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  // Verify caller is admin FIRST
  const isAdmin = await checkAdminAuth(req)
  if (!isAdmin) {
    return new Response('Unauthorized', { status: 401 })
  }

  // NOW safe to use service role
  const admin = createAdminClient()
  await admin.from('profiles').delete().eq('id', params.id)
  await admin.auth.admin.deleteUser(params.id)

  return new Response('User deleted', { status: 200 })
}`}</code>
                </pre>
              </div>

              {/* Key Rotation */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-amber-400" />
                  Key Rotation
                </h4>
                <p className="text-muted-foreground text-sm mb-3">
                  Rotate your service role key immediately if compromised, and on a regular schedule (90 days recommended).
                </p>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# Using Vaultbrix CLI
vaultbrix projects rotate-key \\
  --project YOUR_PROJECT_REF \\
  --key-type service_role

# Old key invalidated within 60 seconds
# Update all backend services immediately`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>

          {/* Doc 12: Migrations */}
          <Card id="migrations" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Database className="w-5 h-5 text-cyan-400" />
                How do I run database migrations?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Use the Supabase CLI (<code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase migration new</code>) to create migration files, then <code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase db push</code> to apply them. Migrations are versioned SQL files tracked in your repository. For production, use <code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase db reset</code> on branches first.
                </p>
              </div>

              {/* CLI Setup */}
              <div>
                <h4 className="text-foreground font-medium mb-3">CLI Setup</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# Install Supabase CLI
npm install -g supabase

# Link to your Vaultbrix project
supabase login
supabase link --project-ref YOUR_PROJECT_REF

# Initialize local development
supabase init`}</code>
                </pre>
              </div>

              {/* Creating Migrations */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Creating Migrations</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# Create a new migration
supabase migration new add_posts_table

# This creates: supabase/migrations/20260209123456_add_posts_table.sql
# Edit the file with your SQL:

-- supabase/migrations/20260209123456_add_posts_table.sql
CREATE TABLE posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can CRUD own posts"
  ON posts FOR ALL
  USING (auth.uid() = user_id);`}</code>
                </pre>
              </div>

              {/* Applying Migrations */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Applying Migrations</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# Apply to local database
supabase db reset

# Apply to remote (Vaultbrix)
supabase db push

# Check migration status
supabase migration list`}</code>
                </pre>
              </div>

              {/* Best Practices */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <h4 className="text-blue-400 font-medium mb-2 flex items-center gap-2">
                  <Info className="w-4 h-4" />
                  Best Practices
                </h4>
                <ul className="text-muted-foreground text-sm space-y-1">
                  <li>• Always test migrations on a branch first</li>
                  <li>• Make migrations idempotent where possible</li>
                  <li>• Include RLS policies in the same migration as the table</li>
                  <li>• Never modify applied migrations - create new ones</li>
                  <li>• Back up before major schema changes</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Doc 13: Branching */}
          <Card id="branching" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-violet-400" />
                How does database branching work?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Database branching creates isolated copies of your schema and data for development, preview deployments, and testing. Branches are fast (copy-on-write), cheap, and disposable. Merge migrations back to production when ready.
                </p>
              </div>

              {/* Workflow */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Branching Workflow</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# Create a branch
vaultbrix branch create feature-auth

# Branch gets its own:
# - Full database copy (schema + data)
# - Unique connection string
# - Separate API keys

# Make changes safely
supabase migration new add_roles_table
supabase db push --db-url $BRANCH_DATABASE_URL

# Preview deployments connect to branch
# Test thoroughly without affecting production

# When ready, merge migrations
vaultbrix branch merge feature-auth

# Clean up
vaultbrix branch delete feature-auth`}</code>
                </pre>
              </div>

              {/* Use Cases */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Common Use Cases</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Feature development</span>
                      <span className="text-muted-foreground/70"> - Test schema changes before production</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Preview deployments</span>
                      <span className="text-muted-foreground/70"> - Each PR gets its own database</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">CI/CD testing</span>
                      <span className="text-muted-foreground/70"> - Run tests against realistic data</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Staging environments</span>
                      <span className="text-muted-foreground/70"> - Long-lived branch for QA</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pricing Note */}
              <div className="bg-muted/30 border border-border rounded-lg p-4">
                <h4 className="text-foreground font-medium mb-2">Availability</h4>
                <p className="text-muted-foreground text-sm">
                  Database branching is available on Pro tier and above. Branches are billed hourly while active. Free tier projects can use local development with <code className="bg-slate-800 px-1.5 py-0.5 rounded">supabase start</code>.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Doc 14: PITR & Backups */}
          <Card id="pitr-backups" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-400" />
                How do PITR and backups work?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  PITR (Point-in-Time Recovery) lets you restore your database to any second within the retention period. It uses continuous WAL archiving, not periodic snapshots. Daily backups are automatic on all plans; PITR retention varies by tier (7-30 days).
                </p>
              </div>

              {/* Backup Types */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Backup Types</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left text-muted-foreground py-2 pr-4">Type</th>
                        <th className="text-left text-muted-foreground py-2 pr-4">Frequency</th>
                        <th className="text-left text-muted-foreground py-2">Granularity</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-border">
                        <td className="text-foreground py-2 pr-4">Daily Snapshot</td>
                        <td className="text-muted-foreground py-2 pr-4">Every 24 hours</td>
                        <td className="text-muted-foreground py-2">Full database</td>
                      </tr>
                      <tr>
                        <td className="text-foreground py-2 pr-4">PITR (WAL)</td>
                        <td className="text-muted-foreground py-2 pr-4">Continuous</td>
                        <td className="text-muted-foreground py-2">1-second precision</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PITR by Plan */}
              <div>
                <h4 className="text-foreground font-medium mb-3">PITR Retention by Plan</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-muted-foreground font-medium">Free</span>
                    <p className="text-foreground text-lg">Daily only</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-amber-400 font-medium">Starter</span>
                    <p className="text-foreground text-lg">7 days</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-emerald-400 font-medium">Pro</span>
                    <p className="text-foreground text-lg">14 days</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-violet-400 font-medium">Business</span>
                    <p className="text-foreground text-lg">30 days</p>
                  </div>
                </div>
              </div>

              {/* Restore Commands */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Restoring from Backup</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`# List available restore points
vaultbrix backup list --project YOUR_PROJECT_REF

# Restore to specific point in time
vaultbrix backup restore \\
  --project YOUR_PROJECT_REF \\
  --target-time "2026-02-09T14:30:00Z"

# Restore to new branch (safer)
vaultbrix backup restore \\
  --project YOUR_PROJECT_REF \\
  --target-time "2026-02-09T14:30:00Z" \\
  --to-branch recovery-test`}</code>
                </pre>
              </div>

              {/* Swiss Storage */}
              <div className="bg-muted/30 border border-border rounded-lg p-4">
                <h4 className="text-foreground font-medium mb-2 flex items-center gap-2">
                  <Flag className="w-4 h-4 text-red-400" />
                  Swiss Data Residency
                </h4>
                <p className="text-muted-foreground text-sm">
                  All backups are stored in Swiss datacenters (Exoscale SOS, Geneva). WAL archives are encrypted with AES-256 at rest. Backup data never leaves Swiss jurisdiction, ensuring LPD compliance.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Doc 15: Migrate from Supabase */}
          <Card id="migrate-from-supabase" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <ArrowRight className="w-5 h-5 text-emerald-400" />
                How do I migrate from Supabase to Vaultbrix?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Export your Supabase database with <code className="bg-slate-800 px-1.5 py-0.5 rounded">pg_dump</code>, create a Vaultbrix project, import with <code className="bg-slate-800 px-1.5 py-0.5 rounded">psql</code>, migrate Storage files, and update your environment variables. Your application code requires zero changes - just swap the URL.
                </p>
              </div>

              {/* Migration Steps */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Migration Steps</h4>
                <div className="space-y-4">
                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">1</span>
                      Export from Supabase
                    </h5>
                    <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto ml-8">
                      <code className="text-muted-foreground">{`# Get your Supabase connection string from Settings > Database
pg_dump "postgresql://postgres:PASSWORD@db.xxxxx.supabase.co:5432/postgres" \\
  --clean --if-exists \\
  --exclude-schema=_supabase \\
  --exclude-schema=supabase_migrations \\
  > supabase_export.sql`}</code>
                    </pre>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">2</span>
                      Create Vaultbrix Project
                    </h5>
                    <p className="text-muted-foreground text-sm ml-8">
                      Create a new project at app.vaultbrix.com, select Swiss region (CH-GVA-2), and note your connection details.
                    </p>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">3</span>
                      Import to Vaultbrix
                    </h5>
                    <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto ml-8">
                      <code className="text-muted-foreground">{`psql "postgresql://postgres:PASSWORD@db.YOUR_PROJECT.vaultbrix.com:5432/postgres" \\
  < supabase_export.sql`}</code>
                    </pre>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2 flex items-center gap-2">
                      <span className="w-6 h-6 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 text-sm">4</span>
                      Update Environment Variables
                    </h5>
                    <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto ml-8">
                      <code className="text-muted-foreground">{`# Before (Supabase)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...

# After (Vaultbrix) - same variable names work!
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.vaultbrix.com
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...`}</code>
                    </pre>
                  </div>
                </div>
              </div>

              {/* What Migrates */}
              <div>
                <h4 className="text-foreground font-medium mb-3">What Migrates Automatically</h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      <span>Tables, views, functions</span>
                    </div>
                    <div className="flex items-center gap-2 text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      <span>RLS policies</span>
                    </div>
                    <div className="flex items-center gap-2 text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      <span>Indexes and constraints</span>
                    </div>
                    <div className="flex items-center gap-2 text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      <span>User data (auth.users)</span>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-amber-400">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Storage files (manual copy)</span>
                    </div>
                    <div className="flex items-center gap-2 text-amber-400">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Edge Functions (redeploy)</span>
                    </div>
                    <div className="flex items-center gap-2 text-amber-400">
                      <AlertTriangle className="w-4 h-4" />
                      <span>OAuth providers (reconfigure)</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* SECTION 4: AI & Compliance */}
      <section id="ai-compliance-section" className="py-12 sm:py-16 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-cyan-500/20 rounded-lg flex items-center justify-center">
              <Brain className="w-5 h-5 text-cyan-400" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">AI Features & Compliance</h2>
          </div>

          {/* Doc 16: What is MCP */}
          <Card id="what-is-mcp" className="bg-card/50 border-emerald-500/30 ring-1 ring-emerald-500/20 mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Bot className="w-5 h-5 text-emerald-400" />
                What is the MCP server and how does it work?
              </CardTitle>
              <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50 w-fit">Unique to Vaultbrix</Badge>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  MCP (Model Context Protocol) is a standardized way for AI assistants to interact with your database. Vaultbrix&apos;s MCP server lets Claude Code, Cursor, and other AI tools understand your schema, run queries, and manage your database - all governed by policies you control.
                </p>
              </div>

              {/* How It Works */}
              <div>
                <h4 className="text-foreground font-medium mb-3">How MCP Works</h4>
                <div className="bg-muted/30 p-4 rounded border border-border">
                  <pre className="text-muted-foreground text-xs sm:text-sm overflow-x-auto">{`AI Assistant (Claude/Cursor)
        │
        ▼
┌─────────────────────────────┐
│     Vaultbrix MCP Server    │
│  ─────────────────────────  │
│  • Schema introspection     │
│  • Query execution          │
│  • Context compression      │
│  • Policy enforcement       │
│  • Audit logging            │
└─────────────────────────────┘
        │
        ▼
   Your Database (RLS enforced)`}</pre>
                </div>
              </div>

              {/* Key Features */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Key Features</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">95% Context Compression</span>
                      <span className="text-muted-foreground/70"> - Snipara compresses 500K tokens to 5-15K</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Anti-Hallucination</span>
                      <span className="text-muted-foreground/70"> - Source-tagged facts prevent made-up data</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">RLS Enforcement</span>
                      <span className="text-muted-foreground/70"> - AI respects your security policies</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Audit Logging</span>
                      <span className="text-muted-foreground/70"> - Every AI operation is logged (Business+)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Available Tools */}
              <div>
                <h4 className="text-foreground font-medium mb-3">MCP Tools Available to AI</h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">rlm_context_query</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Full documentation/schema query</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">rlm_ask</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Quick query with predictable tokens</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">rlm_remember</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Store learnings and decisions</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <code className="text-emerald-400 text-sm">rlm_recall</code>
                    <p className="text-muted-foreground/70 text-xs mt-1">Retrieve relevant memories</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Doc 17: Agent Context Operations */}
          <Card id="agent-context-ops" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Brain className="w-5 h-5 text-blue-400" />
                What are Agent Context Operations?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Agent Context Operations are metered API calls that allow AI agents to query and understand your database schema through the MCP server. Each operation counts against your plan&apos;s monthly quota.
                </p>
              </div>

              {/* What Counts */}
              <div>
                <h4 className="text-foreground font-medium mb-3">What Counts as an Operation</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-blue-400 rounded-full mt-1.5"></div>
                    <span className="text-muted-foreground"><code className="text-blue-400">rlm_context_query</code> - Full schema/doc query</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-blue-400 rounded-full mt-1.5"></div>
                    <span className="text-muted-foreground"><code className="text-blue-400">rlm_ask</code> - Quick query</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-blue-400 rounded-full mt-1.5"></div>
                    <span className="text-muted-foreground"><code className="text-blue-400">rlm_search</code> - Pattern search</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-blue-400 rounded-full mt-1.5"></div>
                    <span className="text-muted-foreground"><code className="text-blue-400">rlm_multi_query</code> - Batch queries (counts as multiple)</span>
                  </div>
                </div>
              </div>

              {/* Quotas by Plan */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Monthly Quotas by Plan</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-muted-foreground text-xs">Free</span>
                    <p className="text-foreground text-lg font-medium">50</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-amber-400 text-xs">Starter</span>
                    <p className="text-foreground text-lg font-medium">2,000</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-emerald-400 text-xs">Pro</span>
                    <p className="text-foreground text-lg font-medium">10,000</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-violet-400 text-xs">Business</span>
                    <p className="text-foreground text-lg font-medium">50,000</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-cyan-400 text-xs">Enterprise</span>
                    <p className="text-foreground text-lg font-medium">Unlimited</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Doc 18: Agent Memory */}
          <Card id="agent-memory" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <HardDrive className="w-5 h-5 text-violet-400" />
                What is Persistent Agent Memory?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Persistent Agent Memory lets AI agents store and recall project-specific knowledge across sessions. This includes decisions, conventions, learned patterns, and context that persists between conversations.
                </p>
              </div>

              {/* Memory Types */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Memory Types</h4>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-violet-400 font-medium">decision</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Architectural choices, tech decisions</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-violet-400 font-medium">context</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Project conventions, patterns</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border">
                    <span className="text-violet-400 font-medium">learning</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Lessons learned, best practices</p>
                  </div>
                </div>
              </div>

              {/* Usage Example */}
              <div>
                <h4 className="text-foreground font-medium mb-3">How AI Uses Memory</h4>
                <pre className="bg-muted p-4 rounded-lg text-xs sm:text-sm overflow-x-auto">
                  <code className="text-muted-foreground">{`// AI stores a decision
rlm_remember({
  type: "decision",
  content: "Using Zustand for state management instead of Redux.
            Reasoning: simpler API, smaller bundle, sufficient for our needs.",
  ttl_days: 90
})

// Later session - AI recalls relevant memories
rlm_recall({ query: "state management" })
// Returns: "Using Zustand for state management..."

// AI now knows to use Zustand without asking again`}</code>
                </pre>
              </div>

              {/* Slots by Plan */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Memory Slots by Plan</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-muted-foreground text-xs">Free</span>
                    <p className="text-foreground text-lg font-medium">20</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-amber-400 text-xs">Starter</span>
                    <p className="text-foreground text-lg font-medium">200</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-emerald-400 text-xs">Pro</span>
                    <p className="text-foreground text-lg font-medium">1,000</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-violet-400 text-xs">Business</span>
                    <p className="text-foreground text-lg font-medium">Unlimited</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <span className="text-cyan-400 text-xs">Enterprise</span>
                    <p className="text-foreground text-lg font-medium">Unlimited</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Doc 19: Cursor/Claude Setup */}
          <Card id="cursor-claude-setup" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Terminal className="w-5 h-5 text-green-400" />
                How do I set up MCP for Cursor or Claude Code?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  Add the Vaultbrix MCP server to your IDE&apos;s configuration file. For Claude Code, edit <code className="bg-slate-800 px-1.5 py-0.5 rounded">~/.claude/mcp.json</code>. For Cursor, edit <code className="bg-slate-800 px-1.5 py-0.5 rounded">.cursor/mcp.json</code> in your project. Restart the IDE to connect.
                </p>
              </div>

              {/* Claude Code Setup */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Bot className="w-4 h-4 text-orange-400" />
                  Claude Code Setup
                </h4>
                <p className="text-muted-foreground text-sm mb-3">
                  Edit <code className="bg-muted px-2 py-0.5 rounded text-muted-foreground">~/.claude/mcp.json</code>:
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

              {/* Cursor Setup */}
              <div>
                <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                  <Code className="w-4 h-4 text-blue-400" />
                  Cursor Setup
                </h4>
                <p className="text-muted-foreground text-sm mb-3">
                  Create <code className="bg-muted px-2 py-0.5 rounded text-muted-foreground">.cursor/mcp.json</code> in your project root:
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

              {/* Verification */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Verify Connection</h4>
                <p className="text-muted-foreground text-sm mb-3">
                  After restarting your IDE, ask the AI assistant:
                </p>
                <div className="bg-muted/30 p-4 rounded border border-border">
                  <p className="text-muted-foreground text-sm italic">&quot;What tables exist in my database?&quot;</p>
                  <p className="text-muted-foreground/70 text-xs mt-2">The AI should list your actual tables from Vaultbrix.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Doc 20: Swiss Compliance */}
          <Card id="swiss-compliance" className="bg-card/50 border-border mb-8">
            <CardHeader>
              <CardTitle className="text-foreground text-xl flex items-center gap-2">
                <Flag className="w-5 h-5 text-red-400" />
                How does Swiss data residency and compliance work?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Short Answer */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                <h4 className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Short Answer
                </h4>
                <p className="text-muted-foreground text-sm">
                  All Vaultbrix data is stored exclusively in Swiss datacenters, subject to Swiss Federal Data Protection Act (LPD) and GDPR. Data is not subject to US CLOUD Act. Encryption at rest (AES-256), encryption in transit (TLS 1.3), and audit logging ensure compliance.
                </p>
              </div>

              {/* What This Means */}
              <div>
                <h4 className="text-foreground font-medium mb-3">What Swiss Jurisdiction Means</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Not subject to US CLOUD Act</span>
                      <span className="text-muted-foreground/70"> - US authorities cannot compel data access</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Swiss LPD compliance</span>
                      <span className="text-muted-foreground/70"> - Strict privacy law with data minimization</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">GDPR adequate</span>
                      <span className="text-muted-foreground/70"> - EU data protection standards met</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5"></div>
                    <div>
                      <span className="text-foreground">Political neutrality</span>
                      <span className="text-muted-foreground/70"> - Switzerland&apos;s longstanding data haven status</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Infrastructure */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Infrastructure Details</h4>
                <div className="bg-muted/30 p-4 rounded border border-border">
                  <div className="grid sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Primary Region</span>
                      <p className="text-foreground">CH-GVA-2 (Geneva, Switzerland)</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Provider</span>
                      <p className="text-foreground">Exoscale (Swiss company)</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Encryption at Rest</span>
                      <p className="text-foreground">AES-256</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Encryption in Transit</span>
                      <p className="text-foreground">TLS 1.3</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Backup Storage</span>
                      <p className="text-foreground">Exoscale SOS (Swiss S3)</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Data Never Leaves</span>
                      <p className="text-foreground">Swiss territory</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compliance Certifications */}
              <div>
                <h4 className="text-foreground font-medium mb-3">Compliance Framework</h4>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <Globe className="w-6 h-6 text-blue-400 mx-auto mb-2" />
                    <span className="text-foreground font-medium">GDPR</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">EU data protection</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <Flag className="w-6 h-6 text-red-400 mx-auto mb-2" />
                    <span className="text-foreground font-medium">Swiss LPD</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Federal Data Protection Act</p>
                  </div>
                  <div className="bg-muted/30 p-3 rounded border border-border text-center">
                    <Shield className="w-6 h-6 text-green-400 mx-auto mb-2" />
                    <span className="text-foreground font-medium">ISO 27001</span>
                    <p className="text-muted-foreground/70 text-xs mt-1">Infra provider certified</p>
                  </div>
                </div>
              </div>

              {/* GDPR Rights */}
              <div>
                <h4 className="text-foreground font-medium mb-3">GDPR Data Subject Rights</h4>
                <p className="text-muted-foreground text-sm mb-3">
                  Vaultbrix supports all GDPR rights through the dashboard and API:
                </p>
                <div className="grid sm:grid-cols-2 gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <span className="text-muted-foreground">Right to access (Article 15)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <span className="text-muted-foreground">Right to rectification (Article 16)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <span className="text-muted-foreground">Right to erasure (Article 17)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <span className="text-muted-foreground">Right to portability (Article 20)</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-12 sm:py-16 px-4 border-t border-border">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-foreground mb-4">Ready to get started?</h2>
          <p className="text-muted-foreground mb-6">
            Create your first Swiss-hosted, AI-native database in under 60 seconds.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/dashboard">
              <Button className="bg-emerald-600 hover:bg-emerald-700 px-8">
                Start Free
              </Button>
            </Link>
            <Link href="/docs">
              <Button variant="outline" className="border-slate-600 text-muted-foreground hover:bg-slate-800 px-8">
                <BookOpen className="w-4 h-4 mr-2" />
                Docs Overview
              </Button>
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
