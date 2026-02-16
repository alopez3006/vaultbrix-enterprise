import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Flag,
  Shield,
  Lock,
  Server,
  FileCheck,
  CheckCircle2,
  ExternalLink,
  Download,
  Mail,
  Database,
  Key,
  Eye,
  Globe,
  Clock,
  Users,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Security | Vaultbrix Trust Center",
  description:
    "Vaultbrix Security & Trust Center. SOC 2 ready, Swiss data residency, GDPR compliant. Enterprise-grade security for your data.",
};

const securityFeatures = [
  {
    icon: Flag,
    iconColor: "text-red-400",
    title: "Swiss Data Residency",
    description:
      "All data hosted exclusively in Geneva, Switzerland. Protected by Swiss privacy laws, not subject to US CLOUD Act.",
  },
  {
    icon: Lock,
    iconColor: "text-emerald-400",
    title: "Encryption Everywhere",
    description:
      "TLS 1.3 in transit, AES-256 at rest. All database content, backups, and files are fully encrypted.",
  },
  {
    icon: Database,
    iconColor: "text-blue-400",
    title: "Tenant Isolation",
    description:
      "Row-Level Security (RLS) enforced on all tables. Schema-based isolation prevents cross-tenant data access.",
  },
  {
    icon: Key,
    iconColor: "text-yellow-400",
    title: "Access Controls",
    description:
      "MFA required for all accounts. Role-based access control (RBAC) with principle of least privilege.",
  },
  {
    icon: Eye,
    iconColor: "text-purple-400",
    title: "Audit Logging",
    description:
      "Comprehensive audit trails for all administrative actions. 1-year retention for compliance.",
  },
  {
    icon: Clock,
    iconColor: "text-orange-400",
    title: "Backup & Recovery",
    description:
      "Point-in-time recovery up to 30 days. Automated backups with off-site replication in Switzerland.",
  },
];

const complianceItems = [
  {
    status: "ready",
    label: "SOC 2 Type I",
    detail: "Controls implemented, audit Q2 2026",
  },
  {
    status: "compliant",
    label: "GDPR",
    detail: "EU data protection compliant",
  },
  {
    status: "compliant",
    label: "Swiss LPD",
    detail: "Swiss Federal Data Protection Act",
  },
  {
    status: "active",
    label: "HSTS Preload",
    detail: "Submitted to browser preload lists",
  },
];

const securityHeaders = [
  { header: "Strict-Transport-Security", status: "HSTS with preload" },
  { header: "Content-Security-Policy", status: "Strict CSP enabled" },
  { header: "X-Frame-Options", status: "DENY (clickjacking protection)" },
  { header: "X-Content-Type-Options", status: "nosniff" },
  { header: "Permissions-Policy", status: "Restrictive policy" },
  { header: "Referrer-Policy", status: "strict-origin-when-cross-origin" },
];

export default function SecurityPage() {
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
              <Link href="/docs" className="hover:text-foreground transition">
                Docs
              </Link>
              <Link href="/privacy" className="hover:text-foreground transition">
                Privacy
              </Link>
              <Link href="/login" className="hover:text-foreground transition">
                Login
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="py-16 sm:py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <Badge
            variant="outline"
            className="border-emerald-500/50 text-emerald-400 bg-emerald-500/10 mb-6"
          >
            <Shield className="w-3 h-3 mr-1" />
            Trust Center
          </Badge>
          <h1 className="text-4xl sm:text-5xl font-bold text-foreground mb-6">
            Security at Vaultbrix
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Enterprise-grade security built on Swiss infrastructure. Your data is
            protected by industry-leading encryption and strict access controls.
          </p>

          {/* Trust Badges */}
          <div className="flex flex-wrap justify-center gap-4 mb-12">
            <div className="flex items-center gap-2 bg-card/50 border border-border rounded-lg px-4 py-2">
              <Flag className="w-4 h-4 text-red-400" />
              <span className="text-sm text-foreground">Swiss Hosted</span>
            </div>
            <div className="flex items-center gap-2 bg-card/50 border border-border rounded-lg px-4 py-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span className="text-sm text-foreground">SOC 2 Ready</span>
            </div>
            <div className="flex items-center gap-2 bg-card/50 border border-border rounded-lg px-4 py-2">
              <Globe className="w-4 h-4 text-blue-400" />
              <span className="text-sm text-foreground">GDPR Compliant</span>
            </div>
            <div className="flex items-center gap-2 bg-card/50 border border-border rounded-lg px-4 py-2">
              <Lock className="w-4 h-4 text-yellow-400" />
              <span className="text-sm text-foreground">TLS 1.3</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild>
              <Link href="/.well-known/security.txt">
                <FileCheck className="w-4 h-4 mr-2" />
                security.txt
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="mailto:security@starbox-group.com">
                <Mail className="w-4 h-4 mr-2" />
                Report Vulnerability
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Security Features */}
      <section className="py-16 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-12">
            Security Measures
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {securityFeatures.map((feature) => (
              <div
                key={feature.title}
                className="bg-card/50 border border-border rounded-xl p-6"
              >
                <feature.icon className={`w-8 h-8 ${feature.iconColor} mb-4`} />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground text-sm">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compliance Status */}
      <section className="py-16 px-4 border-t border-border bg-muted/20">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-4">
            Compliance Status
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            We maintain rigorous compliance standards to protect your data and meet
            regulatory requirements.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            {complianceItems.map((item) => (
              <div
                key={item.label}
                className="bg-card border border-border rounded-lg p-4 flex items-start gap-4"
              >
                {item.status === "compliant" ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0" />
                ) : item.status === "ready" ? (
                  <Shield className="w-6 h-6 text-blue-400 flex-shrink-0" />
                ) : (
                  <Clock className="w-6 h-6 text-yellow-400 flex-shrink-0" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {item.label}
                    </span>
                    {item.status === "ready" && (
                      <Badge
                        variant="outline"
                        className="text-xs border-blue-500/50 text-blue-400"
                      >
                        Ready
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security Headers */}
      <section className="py-16 px-4 border-t border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-4">
            Security Headers
          </h2>
          <p className="text-muted-foreground text-center mb-8">
            All Vaultbrix services implement comprehensive HTTP security headers.
          </p>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">
                    Header
                  </th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {securityHeaders.map((item, i) => (
                  <tr
                    key={item.header}
                    className={i !== securityHeaders.length - 1 ? "border-b border-border/50" : ""}
                  >
                    <td className="py-3 px-4 font-mono text-xs text-foreground">
                      {item.header}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      {item.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Infrastructure */}
      <section className="py-16 px-4 border-t border-border bg-muted/20">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-12">
            Infrastructure
          </h2>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-card border border-border rounded-xl p-6">
              <Server className="w-8 h-8 text-emerald-400 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-3">
                Infomaniak Geneva
              </h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ISO 27001 certified datacenter
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  100% renewable energy
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  24/7 physical security
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Redundant power and cooling
                </li>
              </ul>
            </div>

            <div className="bg-card border border-border rounded-xl p-6">
              <Users className="w-8 h-8 text-blue-400 mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-3">
                Sub-processors
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                We use a limited set of trusted service providers, all bound by
                strict data protection agreements.
              </p>
              <Button variant="outline" size="sm" asChild>
                <Link href="/security/subprocessors">
                  View Sub-processors
                  <ExternalLink className="w-3 h-3 ml-2" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Documents */}
      <section className="py-16 px-4 border-t border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-4">
            Security Documentation
          </h2>
          <p className="text-muted-foreground text-center mb-12">
            Access our security and compliance documentation.
          </p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Link
              href="/docs/policies/dpa"
              className="bg-card border border-border rounded-lg p-4 hover:border-emerald-500/50 transition group"
            >
              <FileCheck className="w-6 h-6 text-emerald-400 mb-2" />
              <h3 className="font-semibold text-foreground group-hover:text-emerald-400 transition">
                Data Processing Agreement
              </h3>
              <p className="text-sm text-muted-foreground">GDPR & LPD compliant DPA</p>
            </Link>

            <Link
              href="/privacy"
              className="bg-card border border-border rounded-lg p-4 hover:border-emerald-500/50 transition group"
            >
              <Lock className="w-6 h-6 text-blue-400 mb-2" />
              <h3 className="font-semibold text-foreground group-hover:text-emerald-400 transition">
                Privacy Policy
              </h3>
              <p className="text-sm text-muted-foreground">How we handle your data</p>
            </Link>

            <Link
              href="/docs/policies/sla"
              className="bg-card border border-border rounded-lg p-4 hover:border-emerald-500/50 transition group"
            >
              <Clock className="w-6 h-6 text-yellow-400 mb-2" />
              <h3 className="font-semibold text-foreground group-hover:text-emerald-400 transition">
                Service Level Agreement
              </h3>
              <p className="text-sm text-muted-foreground">Uptime and support guarantees</p>
            </Link>

            <Link
              href="/security/subprocessors"
              className="bg-card border border-border rounded-lg p-4 hover:border-emerald-500/50 transition group"
            >
              <Users className="w-6 h-6 text-purple-400 mb-2" />
              <h3 className="font-semibold text-foreground group-hover:text-emerald-400 transition">
                Sub-processor List
              </h3>
              <p className="text-sm text-muted-foreground">Third-party service providers</p>
            </Link>

            <Link
              href="/docs/policies/data-retention"
              className="bg-card border border-border rounded-lg p-4 hover:border-emerald-500/50 transition group"
            >
              <Database className="w-6 h-6 text-orange-400 mb-2" />
              <h3 className="font-semibold text-foreground group-hover:text-emerald-400 transition">
                Data Retention Policy
              </h3>
              <p className="text-sm text-muted-foreground">How long we keep data</p>
            </Link>

            <Link
              href="/.well-known/security.txt"
              className="bg-card border border-border rounded-lg p-4 hover:border-emerald-500/50 transition group"
            >
              <Shield className="w-6 h-6 text-red-400 mb-2" />
              <h3 className="font-semibold text-foreground group-hover:text-emerald-400 transition">
                security.txt
              </h3>
              <p className="text-sm text-muted-foreground">Vulnerability disclosure</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="py-16 px-4 border-t border-border bg-emerald-500/5">
        <div className="max-w-2xl mx-auto text-center">
          <Shield className="w-12 h-12 text-emerald-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-foreground mb-4">
            Security Questions?
          </h2>
          <p className="text-muted-foreground mb-6">
            Our security team is available to answer your questions and provide
            additional documentation for enterprise customers.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild>
              <Link href="mailto:security@starbox-group.com">
                <Mail className="w-4 h-4 mr-2" />
                security@starbox-group.com
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="mailto:legal@starbox-group.com">
                Request Security Whitepaper
              </Link>
            </Button>
          </div>
        </div>
      </section>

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
            <Link href="/terms" className="hover:text-foreground transition">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-foreground transition">
              Privacy
            </Link>
            <Link href="/docs" className="hover:text-foreground transition">
              Docs
            </Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
