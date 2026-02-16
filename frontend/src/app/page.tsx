import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Menu,
  Flag,
  Landmark,
  Brain,
  Zap,
  Lock,
  GitBranch,
  Clock,
  ShieldCheck,
  Globe,
  Bot,
  Shield,
  ClipboardList,
  Building2,
} from "lucide-react";
import { RiPulseLine } from "react-icons/ri";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Vaultbrix - The Swiss Vault for Your Data",
  description:
    "The first European AI-native database platform. Swiss-hosted PostgreSQL with AI context engineering. Migrate from Supabase, Neon, PlanetScale in minutes. GDPR & LPD compliant.",
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Navigation */}
      <nav className="border-b border-border sticky top-0 z-50 bg-background/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/">
              {/* Light mode: light SVG, Dark mode: dark SVG */}
              <Image
                src="/brand/logo/vaultbrix-logo-light.svg"
                alt="VaultBrix"
                width={160}
                height={40}
                className="h-9 w-auto dark:hidden"
              />
              <Image
                src="/brand/logo/vaultbrix-logo.svg"
                alt="VaultBrix"
                width={160}
                height={40}
                className="h-9 w-auto hidden dark:block"
              />
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden sm:flex items-center gap-4">
              <Link href="/docs" className="text-muted-foreground hover:text-foreground transition">
                Docs
              </Link>
              <Link href="#pricing" className="text-muted-foreground hover:text-foreground transition">
                Pricing
              </Link>
              <Link href="/changelog" className="text-muted-foreground hover:text-foreground transition">
                Changelog
              </Link>
              <ThemeToggle />
              <Link href="/login">
                <Button variant="outline">
                  Sign In
                </Button>
              </Link>
              <Link href="/login">
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  Get Started
                </Button>
              </Link>
            </div>

            {/* Mobile Navigation */}
            <div className="flex sm:hidden items-center gap-2">
              <ThemeToggle />
              <Link href="/login">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                  Get Started
                </Button>
              </Link>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="text-muted-foreground">
                    <Menu className="h-6 w-6" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-64 bg-card border-border">
                  <nav className="flex flex-col gap-4 mt-8">
                    <Link href="/docs" className="text-muted-foreground hover:text-foreground transition py-2">
                      Documentation
                    </Link>
                    <Link href="#pricing" className="text-muted-foreground hover:text-foreground transition py-2">
                      Pricing
                    </Link>
                    <Link href="/changelog" className="text-muted-foreground hover:text-foreground transition py-2">
                      Changelog
                    </Link>
                    <Link href="#features" className="text-muted-foreground hover:text-foreground transition py-2">
                      Features
                    </Link>
                    <Link href="#comparison" className="text-muted-foreground hover:text-foreground transition py-2">
                      Compare
                    </Link>
                    <hr className="border-border my-2" />
                    <Link href="/login">
                      <Button variant="outline" className="w-full">
                        Sign In
                      </Button>
                    </Link>
                  </nav>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-12 sm:py-16 md:py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            <Badge variant="outline" className="border-red-500/50 text-red-400 bg-red-500/10">
              <Flag className="w-3 h-3 mr-1" /> Swiss Hosted
            </Badge>
            <Badge variant="outline" className="border-amber-500/50 text-amber-400 bg-amber-500/10">
              <Landmark className="w-3 h-3 mr-1" /> LPD Compliant
            </Badge>
            <Badge variant="outline" className="border-blue-500/50 text-blue-400 bg-blue-500/10">
              <Brain className="w-3 h-3 mr-1" /> AI-Native
            </Badge>
            <Badge variant="outline" className="border-purple-500/50 text-purple-400 bg-purple-500/10">
              <Zap className="w-3 h-3 mr-1" /> 9+ Provider Migration
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 sm:mb-6 leading-tight">
            Your Data Deserves
            <span className="text-emerald-500"> Swiss Banking Protection</span>
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground mb-6 sm:mb-8 max-w-2xl mx-auto">
            The only database platform where your AI natively understands your schema.
            Swiss jurisdiction. Not subject to US CLOUD Act.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4">
            <Link href="/login">
              <Button size="lg" className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-base sm:text-lg px-6 sm:px-8">
                Start Free in Switzerland
              </Button>
            </Link>
            <Link href="#migration">
              <Button size="lg" variant="outline" className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8">
                Migrate from Supabase/Neon
              </Button>
            </Link>
          </div>
          <p className="text-muted-foreground/70 mt-4 text-sm">
            No credit card required. Free tier includes 50 Agent Context Operations/month via MCP.
          </p>
        </div>
      </section>

      {/* Trust Badges */}
      <section className="py-8 sm:py-12 border-y border-border bg-muted/30">
        <div className="max-w-5xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-8 text-center">
            <div>
              <div className="flex justify-center mb-2">
                <Flag className="w-7 h-7 sm:w-8 sm:h-8 text-red-400" />
              </div>
              <div className="text-foreground font-medium text-sm sm:text-base">Swiss Hosted</div>
              <div className="text-muted-foreground text-xs sm:text-sm">Geneva Data Center</div>
            </div>
            <div>
              <div className="flex justify-center mb-2">
                <Lock className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-400" />
              </div>
              <div className="text-foreground font-medium text-sm sm:text-base">GDPR & LPD</div>
              <div className="text-muted-foreground text-xs sm:text-sm">Fully Compliant</div>
            </div>
            <div>
              <div className="flex justify-center mb-2">
                <Brain className="w-7 h-7 sm:w-8 sm:h-8 text-blue-400" />
              </div>
              <div className="text-foreground font-medium text-sm sm:text-base">Snipara Engine</div>
              <div className="text-muted-foreground text-xs sm:text-sm">95% Context Compression</div>
            </div>
            <div>
              <div className="flex justify-center mb-2">
                <Zap className="w-7 h-7 sm:w-8 sm:h-8 text-yellow-400" />
              </div>
              <div className="text-foreground font-medium text-sm sm:text-base">Supabase API</div>
              <div className="text-muted-foreground text-xs sm:text-sm">Drop-in Compatible</div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="py-12 sm:py-16 md:py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-3 sm:mb-4">
            Compliance-Grade Infrastructure, Developer-Friendly Pricing
          </h2>
          <p className="text-muted-foreground text-center mb-8 sm:mb-12 max-w-2xl mx-auto text-sm sm:text-base">
            Everything you need to build production-ready applications with AI superpowers.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {/* Database Branching */}
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-2">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-violet-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <GitBranch className="w-5 h-5 sm:w-6 sm:h-6 text-violet-400" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Git-like Database Branching</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Create isolated branches for development, testing, and PR previews.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1">
                  <li>• Instant branch creation</li>
                  <li>• Schema diff visualization</li>
                  <li>• Safe merge with conflict detection</li>
                </ul>
              </CardContent>
            </Card>

            {/* Point-in-Time Recovery */}
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-2">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-cyan-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Point-in-Time Recovery</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Restore your database to any second in time, not just daily backups.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1">
                  <li>• Restore to any second</li>
                  <li>• Restore to isolated branch</li>
                  <li>• Up to 30-day retention</li>
                </ul>
              </CardContent>
            </Card>

            {/* Swiss Backups */}
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-2">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-green-400" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Geneva-Stored Backups</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Automated backup schedules. Your backups never leave Swiss jurisdiction.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1">
                  <li>• Hourly, daily, weekly schedules</li>
                  <li>• AES-256 encryption at rest</li>
                  <li>• Infomaniak Swiss Cloud</li>
                </ul>
              </CardContent>
            </Card>

            {/* Custom Domains */}
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-2">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-orange-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Globe className="w-5 h-5 sm:w-6 sm:h-6 text-orange-400" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Custom Domains + Auto-SSL</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Use your own domain for API endpoints. Automatic SSL certificates.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1">
                  <li>• api.yourdomain.com ready in minutes</li>
                  <li>• Automatic certificate renewal</li>
                  <li>• Multiple domains per project</li>
                </ul>
              </CardContent>
            </Card>

            {/* Edge Functions */}
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-2">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-400" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Geneva Edge Functions</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Deploy serverless TypeScript/Deno functions within Swiss jurisdiction.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1">
                  <li>• Deno runtime (TypeScript native)</li>
                  <li>• Version history + rollback</li>
                  <li>• Sub-100ms cold starts</li>
                </ul>
              </CardContent>
            </Card>

            {/* MCP Management Server - Highlighted */}
            <Card className="bg-card/50 border-emerald-500/50 ring-2 ring-emerald-500/30 relative mt-3">
              <div className="absolute -top-3 left-4">
                <Badge className="bg-emerald-600 text-xs">Unique to Vaultbrix</Badge>
              </div>
              <CardHeader className="pb-2">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">MCP Management Server</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  A control plane that makes AI usage safe, auditable, and predictable.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1">
                  <li>• 40+ MCP tools for AI agents</li>
                  <li>• Works with Claude Code, Cursor</li>
                  <li>• Safe confirmation for dangerous ops</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Competitor Comparison */}
      <section id="comparison" className="py-12 sm:py-16 md:py-24 px-4 bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-3 sm:mb-4">
            Why Teams Switch from Supabase and Neon
          </h2>
          <p className="text-muted-foreground text-center mb-8 sm:mb-12 max-w-2xl mx-auto text-sm sm:text-base">
            Same developer experience. Different jurisdiction. AI superpowers.
          </p>

          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 sm:py-4 text-muted-foreground font-medium text-sm">Feature</th>
                  <th className="py-3 sm:py-4 text-center">
                    <span className="text-emerald-500 font-bold text-sm sm:text-base">Vaultbrix</span>
                  </th>
                  <th className="py-3 sm:py-4 text-center text-muted-foreground text-sm">Supabase</th>
                  <th className="py-3 sm:py-4 text-center text-muted-foreground text-sm">Neon</th>
                </tr>
              </thead>
              <tbody className="text-xs sm:text-sm">
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Data Residency</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500 flex items-center justify-center gap-1">
                    <Flag className="w-4 h-4 text-red-400" /> Switzerland
                  </td>
                  <td className="py-3 sm:py-4 text-center text-muted-foreground">AWS US/EU</td>
                  <td className="py-3 sm:py-4 text-center text-muted-foreground">AWS Regions</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Swiss Jurisdiction (LPD)</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">✓</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Not Subject to US CLOUD Act</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">✓</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Native AI Context Engine</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">Snipara (95%)</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">MCP for AI Agents</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">40+ tools</td>
                  <td className="py-3 sm:py-4 text-center text-muted-foreground">Limited</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Database Branching</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">Schema + Data</td>
                  <td className="py-3 sm:py-4 text-center text-muted-foreground">Schema only</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">Copy-on-write</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Anti-Hallucination Layer</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">Source-tagged</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Persistent Agent Memory</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">✓</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">✗</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 sm:py-4 text-foreground font-medium">Migration Automation</td>
                  <td className="py-3 sm:py-4 text-center text-emerald-500">9 providers</td>
                  <td className="py-3 sm:py-4 text-center text-red-400">Manual</td>
                  <td className="py-3 sm:py-4 text-center text-muted-foreground">Import only</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Migration CTA Section */}
      <section id="migration" className="py-12 sm:py-16 md:py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 items-center">
            {/* Left: Migration Sources */}
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 sm:mb-4">
                Migrate in Minutes, Not Days
              </h2>
              <p className="text-muted-foreground mb-6 sm:mb-8 text-sm sm:text-base">
                Automated migration from 9+ providers. We analyze your source database,
                estimate migration time, and handle schema + data transfer.
              </p>

              {/* Provider Grid */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-6 sm:mb-8">
                {['Neon', 'Supabase', 'PlanetScale', 'AWS RDS', 'Railway',
                  'Render', 'Heroku', 'PostgreSQL', 'MySQL'].map((provider) => (
                  <div key={provider} className="bg-card/50 p-2 sm:p-3 rounded-lg
                       border border-border text-center text-foreground text-xs sm:text-sm">
                    {provider}
                  </div>
                ))}
              </div>

              <Link href="/login">
                <Button size="lg" className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700">
                  Start Migration Analysis
                </Button>
              </Link>
            </div>

            {/* Right: Migration Process */}
            <div className="bg-card/50 p-4 sm:p-8 rounded-lg border border-border">
              <h3 className="text-lg sm:text-xl font-bold text-foreground mb-4 sm:mb-6">How it works</h3>

              <div className="space-y-4 sm:space-y-6">
                <div className="flex gap-3 sm:gap-4">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-emerald-500/20 rounded-full flex items-center
                       justify-center text-emerald-500 font-bold shrink-0 text-sm">1</div>
                  <div>
                    <div className="text-foreground font-medium text-sm sm:text-base">Paste Connection String</div>
                    <div className="text-muted-foreground text-xs sm:text-sm">
                      We analyze your source database and estimate migration time
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 sm:gap-4">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-emerald-500/20 rounded-full flex items-center
                       justify-center text-emerald-500 font-bold shrink-0 text-sm">2</div>
                  <div>
                    <div className="text-foreground font-medium text-sm sm:text-base">Review & Configure</div>
                    <div className="text-muted-foreground text-xs sm:text-sm">
                      Choose tables, set RLS policies, configure auth
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 sm:gap-4">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-emerald-500/20 rounded-full flex items-center
                       justify-center text-emerald-500 font-bold shrink-0 text-sm">3</div>
                  <div>
                    <div className="text-foreground font-medium text-sm sm:text-base">One-Click Migration</div>
                    <div className="text-muted-foreground text-xs sm:text-sm">
                      Schema + data transfer with real-time progress logs
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 sm:gap-4">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-emerald-500/20 rounded-full flex items-center
                       justify-center text-emerald-500 font-bold shrink-0 text-sm">4</div>
                  <div>
                    <div className="text-foreground font-medium text-sm sm:text-base">AI Context Sync</div>
                    <div className="text-muted-foreground text-xs sm:text-sm">
                      Your schema is automatically indexed - AI understands your data instantly
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Security Ribbon */}
      <section className="py-6 sm:py-8 bg-muted/50 border-y border-border">
        <div className="max-w-6xl mx-auto px-4">
          <Link href="/security" className="block group">
            <div className="flex flex-wrap justify-center gap-4 sm:gap-8 items-center text-xs sm:text-sm">
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition">
                <Lock className="w-4 h-4" />
                <span>AES-256 Encryption</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition">
                <Shield className="w-4 h-4" />
                <span>SOC 2 Ready <span className="text-amber-500">(Audit Pending)</span></span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition">
                <ClipboardList className="w-4 h-4" />
                <span>GDPR Compliant</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition">
                <Flag className="w-4 h-4 text-red-500" />
                <span>Swiss LPD</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition">
                <Building2 className="w-4 h-4" />
                <span>Geneva Data Center</span>
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground/60 mt-2 group-hover:text-muted-foreground transition">
              View our Trust Center →
            </p>
          </Link>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="py-12 sm:py-16 md:py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-3 sm:mb-4">
            Why Vaultbrix?
          </h2>
          <p className="text-muted-foreground text-center mb-8 sm:mb-12 max-w-2xl mx-auto text-sm sm:text-base">
            Built for European companies who need data sovereignty and AI superpowers.
          </p>
          <div className="grid md:grid-cols-3 gap-4 sm:gap-8">
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Landmark className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-500" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Swiss Vault Security</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Your data is protected by Swiss privacy law - the world&apos;s strongest.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1 sm:space-y-2">
                  <li>• Geneva data centers (Exoscale)</li>
                  <li>• LPD (Swiss data protection) compliant</li>
                  <li>• <strong className="text-foreground">Not subject to US CLOUD Act</strong></li>
                  <li>• Data never leaves Swiss jurisdiction</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border ring-2 ring-emerald-500/50">
              <CardHeader>
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Brain className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Native AI Intelligence</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Connect Claude Code or Cursor in 30 seconds. Your AI understands your entire schema.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1 sm:space-y-2">
                  <li>• 95% context compression (Snipara)</li>
                  <li>• <strong className="text-foreground">Hallucination-resistant</strong> (source-tagged facts)</li>
                  <li>• Persistent Agent Memory</li>
                  <li>• MCP endpoint for all major AI tools</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-500/20 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
                  <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-purple-500" />
                </div>
                <CardTitle className="text-foreground text-base sm:text-lg">Zero Learning Curve</CardTitle>
                <CardDescription className="text-muted-foreground text-sm">
                  Same APIs you know. Same client libraries. Different jurisdiction.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs sm:text-sm">
                <ul className="space-y-1 sm:space-y-2">
                  <li>• Drop-in Supabase compatibility</li>
                  <li>• PostgREST, GoTrue, Realtime, Storage</li>
                  <li>• supabase-js works out of the box</li>
                  <li>• Migrate existing projects in minutes</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-12 sm:py-16 md:py-24 px-4 bg-muted/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-3 sm:mb-4">
            Simple, Transparent Pricing
          </h2>
          <p className="text-muted-foreground text-center mb-4 text-sm sm:text-base">
            Start free, scale as you grow. All plans include Swiss-hosted infrastructure.
          </p>
          <p className="text-xs sm:text-sm text-center text-emerald-500/80 mb-8 sm:mb-12 max-w-2xl mx-auto">
            All AI features are governed through our MCP server to ensure safety, auditability, and hallucination-resistant operations.
          </p>

          {/* Main Plans Grid - 2 rows */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
            {/* Free - MCP Discovery */}
            <Card className="bg-card/50 border-border flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground text-lg">Free</CardTitle>
                  <Badge variant="outline" className="text-xs border-muted-foreground/30">MCP Discovery</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-foreground">€0</span>
                  <span className="text-muted-foreground text-sm">/month</span>
                </div>
                <CardDescription className="text-muted-foreground text-xs">
                  Test MCP, connect Cursor/Claude, see value without risk.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col flex-1 pt-0">
                <ul className="space-y-2 text-muted-foreground text-xs flex-1">
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 1 database
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 500 MB storage
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> MCP read-only <span className="text-muted-foreground/70">(schema inspection)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 50 Agent Context Ops/mo
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 20 Memory Slots
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Daily backups
                  </li>
                </ul>
                <Link href="/login" className="mt-4">
                  <Button variant="outline" className="w-full border-border text-foreground hover:bg-muted text-sm">
                    Get Started Free
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Starter - MCP for Builders */}
            <Card className="bg-card/50 border-border flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground text-lg">Starter</CardTitle>
                  <Badge variant="outline" className="text-xs border-blue-500/50 text-blue-400">MCP for Builders</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-foreground">€39</span>
                  <span className="text-muted-foreground text-sm">/month</span>
                </div>
                <CardDescription className="text-muted-foreground text-xs">
                  Full MCP access with confirmations. Supabase compatible.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col flex-1 pt-0">
                <ul className="space-y-2 text-muted-foreground text-xs flex-1">
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 2 databases
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 5 GB storage
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> MCP full (with confirmations)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 2,000 Agent Context Ops/mo
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 200 Memory Slots
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> PITR 7 days
                  </li>
                </ul>
                <Link href="/login" className="mt-4">
                  <Button variant="outline" className="w-full border-border text-foreground hover:bg-muted text-sm">
                    Start Building
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Pro - Agent-Driven Production */}
            <Card className="bg-card/50 border-emerald-500 ring-2 ring-emerald-500/50 relative flex flex-col">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-emerald-600 text-xs">Most Popular</Badge>
              </div>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground text-lg">Pro</CardTitle>
                  <Badge variant="outline" className="text-xs border-emerald-500/50 text-emerald-400">Agent-Driven</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-foreground">€79</span>
                  <span className="text-muted-foreground text-sm">/month</span>
                </div>
                <CardDescription className="text-muted-foreground text-xs">
                  MCP autonomous mode. Production-ready AI workflows.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col flex-1 pt-0">
                <ul className="space-y-2 text-muted-foreground text-xs flex-1">
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 5 databases
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 20 GB storage
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> <strong className="text-foreground">MCP autonomous mode</strong>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 10,000 Agent Context Ops/mo
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 1,000 Memory Slots
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Database branching
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Custom domains • PITR 14d
                  </li>
                </ul>
                <Link href="/login" className="mt-4">
                  <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-sm">
                    Start Pro Trial
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Business & Enterprise Row */}
          <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
            {/* Business */}
            <Card className="bg-card/50 border-border flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground text-lg">Business</CardTitle>
                  <Badge variant="outline" className="text-xs border-purple-500/50 text-purple-400">Policy Controls</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-foreground">€149</span>
                  <span className="text-muted-foreground text-sm">/month</span>
                </div>
                <CardDescription className="text-muted-foreground text-xs">
                  MCP policy controls, audit logs, SSO for teams.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col flex-1 pt-0">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-muted-foreground text-xs flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 10 databases
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 100 GB storage
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> 50,000 Context Ops/mo
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Unlimited Memory Slots
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> MCP policy controls
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Audit logs
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> SSO / SAML
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> PITR 30 days
                  </div>
                </div>
                <Link href="/login" className="mt-4">
                  <Button variant="outline" className="w-full border-border text-foreground hover:bg-muted text-sm">
                    Contact Sales
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Enterprise */}
            <Card className="bg-card/50 border-border flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground text-lg">Enterprise</CardTitle>
                  <Badge variant="outline" className="text-xs border-amber-500/50 text-amber-400">Dedicated</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-bold text-foreground">Custom</span>
                </div>
                <CardDescription className="text-muted-foreground text-xs">
                  Dedicated infrastructure, BYOK, custom SLA.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col flex-1 pt-0">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-muted-foreground text-xs flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Unlimited databases
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Custom storage
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Unlimited Context Ops
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Unlimited Memory
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Dedicated infra
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> BYOK encryption
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Custom SLA
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span> Priority support
                  </div>
                </div>
                <Button variant="outline" className="w-full mt-4 border-border text-foreground hover:bg-muted text-sm">
                  Contact Sales
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Quota Explanation */}
          <div className="mt-8 p-4 bg-muted/30 rounded-lg border border-border">
            <div className="grid md:grid-cols-2 gap-4 text-xs text-muted-foreground">
              <div>
                <span className="text-foreground font-medium">Agent Context Operations:</span>
                <p className="mt-1">Each operation allows an AI agent to understand part of your schema or data context through the MCP server.</p>
              </div>
              <div>
                <span className="text-foreground font-medium">Persistent Memory Slots:</span>
                <p className="mt-1">Memory slots store long-term knowledge used by AI agents (schemas, decisions, migrations).</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 sm:py-16 md:py-24 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 sm:mb-4">
            Ready to get started?
          </h2>
          <p className="text-muted-foreground mb-6 sm:mb-8 text-sm sm:text-base">
            Connect your AI to your database in 30 seconds. No credit card required.
          </p>
          <Link href="/login">
            <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 text-base sm:text-lg px-8 sm:px-12">
              Create Your First Project
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 sm:py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-8">
            <div>
              <h4 className="text-foreground font-medium mb-3 sm:mb-4 text-sm sm:text-base">Product</h4>
              <ul className="space-y-2 text-muted-foreground text-xs sm:text-sm">
                <li><Link href="#features" className="hover:text-foreground transition">Features</Link></li>
                <li><Link href="#pricing" className="hover:text-foreground transition">Pricing</Link></li>
                <li><Link href="/docs" className="hover:text-foreground transition">Documentation</Link></li>
                <li>
                  <a href="https://status.vaultbrix.com" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition inline-flex items-center gap-1">
                    <RiPulseLine className="w-3 h-3" /> Status
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-foreground font-medium mb-3 sm:mb-4 text-sm sm:text-base">Migrate From</h4>
              <ul className="space-y-2 text-muted-foreground text-xs sm:text-sm">
                <li><Link href="#migration" className="hover:text-foreground transition">Supabase</Link></li>
                <li><Link href="#migration" className="hover:text-foreground transition">Neon</Link></li>
                <li><Link href="#migration" className="hover:text-foreground transition">PlanetScale</Link></li>
                <li><Link href="#migration" className="hover:text-foreground transition">AWS RDS</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-foreground font-medium mb-3 sm:mb-4 text-sm sm:text-base">Legal & Security</h4>
              <ul className="space-y-2 text-muted-foreground text-xs sm:text-sm">
                <li><Link href="/security" className="hover:text-foreground transition">Trust Center</Link></li>
                <li><Link href="/privacy" className="hover:text-foreground transition">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-foreground transition">Terms of Service</Link></li>
                <li><Link href="/docs/policies/dpa" className="hover:text-foreground transition">DPA</Link></li>
                <li><Link href="/security/subprocessors" className="hover:text-foreground transition">Sub-processors</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-foreground font-medium mb-3 sm:mb-4 text-sm sm:text-base">Compliance</h4>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="text-muted-foreground border-border text-xs">GDPR</Badge>
                <Badge variant="outline" className="text-muted-foreground border-border text-xs">LPD</Badge>
              </div>
              <div className="mt-2">
                <Link href="/security" className="group">
                  <Badge variant="outline" className="text-emerald-500 border-emerald-600/50 text-xs group-hover:bg-emerald-500/10 transition">
                    <Shield className="w-3 h-3 mr-1" /> SOC 2 Ready
                  </Badge>
                </Link>
              </div>
              <div className="mt-3 sm:mt-4">
                <Badge className="bg-red-500/20 text-red-400 border-red-500/50 text-xs flex items-center gap-1 w-fit">
                  <Flag className="w-3 h-3" /> Swiss Made Software
                </Badge>
              </div>
            </div>
          </div>

          <div className="pt-6 sm:pt-8 border-t border-border">
            <p className="text-xs text-muted-foreground/60 text-center mb-4 max-w-xl mx-auto">
              Designed for long-term production workloads in regulated European environments.
            </p>
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <Link href="/">
                {/* Light mode: light SVG, Dark mode: dark SVG */}
                <Image
                  src="/brand/logo/vaultbrix-logo-light.svg"
                  alt="VaultBrix"
                  width={120}
                  height={28}
                  className="h-7 w-auto dark:hidden"
                />
                <Image
                  src="/brand/logo/vaultbrix-logo.svg"
                  alt="VaultBrix"
                  width={120}
                  height={28}
                  className="h-7 w-auto hidden dark:block"
                />
              </Link>
              <div className="text-muted-foreground/70 text-xs sm:text-sm text-center sm:text-right">
                © 2026 Starbox Group GmbH, 1288 Geneva, Switzerland
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
