import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Flag,
  Shield,
  ExternalLink,
  Mail,
  Globe,
  Server,
  CreditCard,
  MailIcon,
  Activity,
  Brain,
  Code,
  ArrowLeft,
  BarChart3,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Sub-processors | Vaultbrix Security",
  description:
    "List of Vaultbrix sub-processors and third-party service providers. GDPR compliant data processing.",
};

const subprocessors = [
  {
    name: "Infomaniak",
    icon: Server,
    location: "Switzerland",
    locationFlag: "🇨🇭",
    category: "Infrastructure",
    purpose: "Cloud infrastructure, database hosting, backups, DNS",
    dataProcessed: "All customer data (databases, storage, functions)",
    certifications: ["ISO 27001", "ISO 14001"],
    link: "https://www.infomaniak.com",
  },
  {
    name: "Stripe",
    icon: CreditCard,
    location: "Ireland (EU)",
    locationFlag: "🇮🇪",
    category: "Payments",
    purpose: "Payment processing, subscription management, invoicing",
    dataProcessed: "Billing information, payment methods",
    certifications: ["PCI-DSS Level 1", "SOC 2"],
    link: "https://stripe.com",
  },
  {
    name: "Resend",
    icon: MailIcon,
    location: "EU",
    locationFlag: "🇪🇺",
    category: "Communications",
    purpose: "Transactional email delivery (verification, notifications)",
    dataProcessed: "Email addresses, email content",
    certifications: ["SOC 2"],
    link: "https://resend.com",
  },
  {
    name: "Sentry",
    icon: Activity,
    location: "EU",
    locationFlag: "🇪🇺",
    category: "Monitoring",
    purpose: "Error monitoring, performance tracking, debugging",
    dataProcessed: "Error logs, stack traces, performance metrics",
    certifications: ["SOC 2", "GDPR compliant"],
    link: "https://sentry.io",
  },
  {
    name: "Snipara",
    icon: Brain,
    location: "EU",
    locationFlag: "🇪🇺",
    category: "AI Context",
    purpose: "AI Context Engine for schema introspection and MCP server",
    dataProcessed: "Schema metadata only (table names, columns, types) - no actual data content",
    certifications: ["GDPR compliant"],
    link: "https://snipara.com",
  },
  {
    name: "GitHub",
    icon: Code,
    location: "USA (SCCs)",
    locationFlag: "🇺🇸",
    category: "Development",
    purpose: "Source code hosting, CI/CD (internal use only)",
    dataProcessed: "No customer data - source code only",
    certifications: ["SOC 2", "ISO 27001"],
    link: "https://github.com",
  },
  {
    name: "Umami Cloud",
    icon: BarChart3,
    location: "EU",
    locationFlag: "🇪🇺",
    category: "Analytics",
    purpose: "Privacy-focused website analytics - no cookies, no personal data",
    dataProcessed: "Anonymous page views, referrers, browser info (no IP tracking, no cookies)",
    certifications: ["GDPR compliant", "Cookie-free"],
    link: "https://umami.is",
  },
];

export default function SubprocessorsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Navigation */}
      <nav className="border-b border-border sticky top-0 z-50 bg-background/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/">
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
            <div className="flex items-center gap-4 text-muted-foreground text-sm">
              <Link href="/" className="hover:text-foreground transition">
                Home
              </Link>
              <Link href="/security" className="hover:text-foreground transition">
                Security
              </Link>
              <Link href="/privacy" className="hover:text-foreground transition">
                Privacy
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-12 sm:py-16">
        {/* Back link */}
        <Link
          href="/security"
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Security
        </Link>

        <div className="mb-8">
          <Badge
            variant="outline"
            className="border-emerald-500/50 text-emerald-400 bg-emerald-500/10 mb-4"
          >
            <Shield className="w-3 h-3 mr-1" />
            Security
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
            Sub-processors
          </h1>
          <p className="text-muted-foreground">
            Last Updated: February 2026
          </p>
        </div>

        {/* Introduction */}
        <div className="prose prose-slate dark:prose-invert max-w-none mb-12">
          <p className="text-muted-foreground">
            This page lists the third-party service providers (sub-processors) that
            Vaultbrix uses to deliver our services. All sub-processors are bound by
            Data Processing Agreements that ensure GDPR and Swiss LPD compliance.
          </p>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-6">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> Swiss Data Residency
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              Customer database content is processed exclusively by Infomaniak in
              Switzerland. Other sub-processors handle only administrative data
              (billing, emails, monitoring) and do not access your database content.
            </p>
          </div>
        </div>

        {/* Sub-processor List */}
        <div className="space-y-6">
          {subprocessors.map((sp) => (
            <div
              key={sp.name}
              className="bg-card border border-border rounded-xl p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-muted rounded-lg flex items-center justify-center">
                    <sp.icon className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{sp.name}</h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{sp.locationFlag}</span>
                      <span>{sp.location}</span>
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs">
                  {sp.category}
                </Badge>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Purpose:</span>{" "}
                  <span className="text-foreground">{sp.purpose}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Data Processed:</span>{" "}
                  <span className="text-foreground">{sp.dataProcessed}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-muted-foreground">Certifications:</span>
                  {sp.certifications.map((cert) => (
                    <Badge
                      key={cert}
                      variant="outline"
                      className="text-xs border-emerald-500/30 text-emerald-400"
                    >
                      {cert}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-border">
                <a
                  href={sp.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                >
                  Visit website
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Notification Process */}
        <div className="mt-12 bg-card border border-border rounded-xl p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Sub-processor Change Notifications
          </h2>
          <p className="text-muted-foreground text-sm mb-4">
            We will notify customers at least <strong>30 days in advance</strong>{" "}
            before adding a new sub-processor that processes customer data. You may
            object to the addition by contacting us within the notice period.
          </p>
          <div className="flex flex-wrap gap-4">
            <Button variant="outline" size="sm" asChild>
              <Link href="mailto:legal@starbox-group.com">
                <Mail className="w-4 h-4 mr-2" />
                Subscribe to Updates
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/docs/policies/dpa">
                View Full DPA
                <ExternalLink className="w-3 h-3 ml-2" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Contact */}
        <div className="mt-12 text-center">
          <p className="text-muted-foreground text-sm mb-4">
            Questions about our sub-processors or data processing?
          </p>
          <Button asChild>
            <Link href="mailto:privacy@starbox-group.com">
              <Mail className="w-4 h-4 mr-2" />
              Contact Privacy Team
            </Link>
          </Button>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <Link href="/">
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
          <div className="flex items-center gap-4 text-muted-foreground/70 text-sm">
            <Link href="/security" className="hover:text-foreground transition">
              Security
            </Link>
            <Link href="/privacy" className="hover:text-foreground transition">
              Privacy
            </Link>
            <Link href="/docs/policies/dpa" className="hover:text-foreground transition">
              DPA
            </Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
