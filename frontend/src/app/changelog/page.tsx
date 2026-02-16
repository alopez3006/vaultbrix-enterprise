import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Shield,
  Palette,
  Plug,
  Server,
  Database,
  GitBranch,
  ArrowLeft,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Changelog - Vaultbrix",
  description: "See what's new in Vaultbrix. Latest updates, features, and security improvements.",
};

interface ChangelogEntry {
  date: string;
  version?: string;
  title: string;
  type: "feature" | "security" | "fix" | "improvement";
  summary: string;
  highlights: string[];
  icon: React.ReactNode;
}

const changelog: ChangelogEntry[] = [
  {
    date: "2026-02-15",
    title: "SOC 2 Security Retest - All Clear",
    type: "security",
    summary: "External security retest by OpenClaw confirms 87.5% remediation rate. All HIGH and MEDIUM findings resolved. Ready for SOC 2 Type II audit.",
    highlights: [
      "Kong fingerprinting headers removed from API responses",
      "SPF DNS record added for email authentication",
      "HSTS preload accepted by Chrome/Firefox/Safari",
      "TLS 1.3 verified across all domains",
      "Security headers consistent across all subdomains",
    ],
    icon: <Shield className="h-5 w-5" />,
  },
  {
    date: "2026-02-14",
    title: "SOC 2 Security Audit",
    type: "security",
    summary: "Comprehensive security audit by OpenClaw. Score improved from 72/100 to 94/100 with same-day remediation.",
    highlights: [
      "HSTS header with includeSubDomains and preload",
      "Content Security Policy (CSP) implemented",
      "security.txt RFC 9116 compliant",
      "CAA DNS records for certificate control",
      "Permissions-Policy for privacy protection",
    ],
    icon: <Shield className="h-5 w-5" />,
  },
  {
    date: "2026-02-11",
    title: "Security Audit Fixes",
    type: "security",
    summary: "Addressed critical security findings from comprehensive audit including SQL injection prevention and rate limiting improvements.",
    highlights: [
      "SQL injection protection via orderBy parameter validation",
      "Redis-backed rate limiting for persistence across deploys",
      "Query validation with 25+ blocked dangerous patterns",
      "System schema access detection and blocking",
    ],
    icon: <Shield className="h-5 w-5" />,
  },
  {
    date: "2026-02-09",
    title: "UI Theme Consistency",
    type: "improvement",
    summary: "Complete audit and fix of hardcoded dark-mode colors. All pages now properly support light and dark themes.",
    highlights: [
      "Migrated 10+ pages to theme variables",
      "Fixed light mode appearance issues",
      "Consistent color mapping across all components",
      "Brand color alignment (indigo → emerald)",
    ],
    icon: <Palette className="h-5 w-5" />,
  },
  {
    date: "2026-02-09",
    title: "Production Readiness Audit",
    type: "feature",
    summary: "Comprehensive wiring of frontend to real backend APIs. All dashboard pages now use live data instead of mocks.",
    highlights: [
      "Stripe billing integration with real checkout flow",
      "Dashboard KPIs from real usage metrics",
      "Team invitation emails via Resend",
      "Real pg_dump backups with compression",
    ],
    icon: <Plug className="h-5 w-5" />,
  },
  {
    date: "2026-02-08",
    title: "Frontend API Integration",
    type: "feature",
    summary: "Complete React hooks for all dashboard operations with real-time data fetching.",
    highlights: [
      "useDatabase() - Table CRUD, SQL execution",
      "useStorage() - Bucket management",
      "useFunctions() - Edge function deployment",
      "useAuthSettings() - OAuth provider configuration",
    ],
    icon: <Database className="h-5 w-5" />,
  },
  {
    date: "2026-02-08",
    title: "Production Hardening",
    type: "security",
    summary: "Core security infrastructure for production deployment.",
    highlights: [
      "JWT authentication middleware",
      "CORS and security headers",
      "Rate limiting per plan tier",
      "RLS policies for tenant isolation",
    ],
    icon: <Shield className="h-5 w-5" />,
  },
  {
    date: "2026-02-08",
    title: "Advanced Features",
    type: "feature",
    summary: "Enterprise-grade features for production workloads.",
    highlights: [
      "Custom domains with automatic SSL",
      "Database branching for dev/staging",
      "Point-in-time recovery (PITR)",
      "Scale-to-zero for cost optimization",
    ],
    icon: <GitBranch className="h-5 w-5" />,
  },
  {
    date: "2026-02-08",
    title: "Multi-Tenant Control Plane",
    type: "feature",
    summary: "Schema-per-tenant architecture with full API coverage.",
    highlights: [
      "Tenant provisioning in <10 seconds",
      "Control Plane API (Hono/Bun)",
      "Storage, Functions, Database, Auth APIs",
      "Stripe billing integration",
    ],
    icon: <Server className="h-5 w-5" />,
  },
];

const typeColors: Record<ChangelogEntry["type"], string> = {
  feature: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  security: "bg-red-500/10 text-red-500 border-red-500/20",
  fix: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  improvement: "bg-blue-500/10 text-blue-500 border-blue-500/20",
};

const typeLabels: Record<ChangelogEntry["type"], string> = {
  feature: "Feature",
  security: "Security",
  fix: "Bug Fix",
  improvement: "Improvement",
};

export default function ChangelogPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Navigation */}
      <nav className="border-b border-border sticky top-0 z-50 bg-background/90 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2">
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
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <Link href="/login">
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Header */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <h1 className="text-4xl font-bold text-foreground mb-4">Changelog</h1>
        <p className="text-lg text-muted-foreground">
          Stay up to date with the latest updates, features, and security improvements to Vaultbrix.
        </p>
      </div>

      {/* Timeline */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-[19px] top-0 bottom-0 w-px bg-border" />

          {/* Entries */}
          <div className="space-y-8">
            {changelog.map((entry, index) => (
              <div key={index} className="relative pl-12">
                {/* Timeline dot */}
                <div className="absolute left-0 top-1 w-10 h-10 rounded-full bg-card border border-border flex items-center justify-center text-muted-foreground">
                  {entry.icon}
                </div>

                {/* Content */}
                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    <time className="text-sm text-muted-foreground font-mono">
                      {entry.date}
                    </time>
                    <Badge
                      variant="outline"
                      className={typeColors[entry.type]}
                    >
                      {typeLabels[entry.type]}
                    </Badge>
                    {entry.version && (
                      <Badge variant="outline" className="font-mono">
                        {entry.version}
                      </Badge>
                    )}
                  </div>

                  <h2 className="text-xl font-semibold text-foreground mb-2">
                    {entry.title}
                  </h2>

                  <p className="text-muted-foreground mb-4">
                    {entry.summary}
                  </p>

                  <ul className="space-y-2">
                    {entry.highlights.map((highlight, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-muted-foreground"
                      >
                        <span className="text-emerald-500 mt-1">•</span>
                        {highlight}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Earlier versions note */}
        <div className="mt-12 text-center text-muted-foreground">
          <p>
            Looking for earlier changes? Check our{" "}
            <a
              href="https://github.com/alopez3006/vaultbrix/commits/main"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-500 hover:underline"
            >
              commit history
            </a>
            .
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Image
                src="/brand/icons/icon-master.png"
                alt="Vaultbrix"
                width={20}
                height={20}
                className="rounded"
              />
              <span>© 2026 Starbox Group GmbH. Swiss-hosted.</span>
            </div>
            <div className="flex items-center gap-6 text-sm">
              <Link href="/docs" className="text-muted-foreground hover:text-foreground transition">
                Docs
              </Link>
              <Link href="/privacy" className="text-muted-foreground hover:text-foreground transition">
                Privacy
              </Link>
              <Link href="/terms" className="text-muted-foreground hover:text-foreground transition">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
