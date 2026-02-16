import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Flag } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Vaultbrix Terms of Service. Governed by Swiss law. Courts of Geneva, Switzerland.",
};

export default function TermsPage() {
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
            <div className="flex items-center gap-4 text-muted-foreground text-sm">
              <Link href="/" className="hover:text-foreground transition">Home</Link>
              <Link href="/docs" className="hover:text-foreground transition">Docs</Link>
              <Link href="/privacy" className="hover:text-foreground transition">Privacy</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-12 sm:py-16">
        <div className="mb-8">
          <Badge variant="outline" className="border-emerald-500/50 text-emerald-400 bg-emerald-500/10 mb-4">
            Legal
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Terms of Service</h1>
          <p className="text-muted-foreground">Last Modified: February 2026</p>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:text-foreground prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-xl prose-h3:mt-6 prose-h3:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-emerald-500 prose-a:no-underline hover:prose-a:underline prose-li:text-muted-foreground prose-strong:text-foreground">

          <h2>1. Introduction</h2>
          <p>
            These Terms of Service (&quot;Terms&quot;) govern your use of the Vaultbrix database-as-a-service platform operated by <strong>Starbox Group GmbH</strong>, a company incorporated under Swiss law with its registered office in 1288 Geneva, Switzerland (CHE-XXX.XXX.XXX). Vaultbrix is a branded application of Starbox Group GmbH.
          </p>
          <p>
            By accessing or using Vaultbrix, you agree to be bound by these Terms. If you do not agree, do not use the Service.
          </p>

          <h2>2. Definitions</h2>
          <ul>
            <li><strong>&quot;Service&quot;</strong> - The Vaultbrix platform, including databases, APIs, AI Context Engine, storage, and related features</li>
            <li><strong>&quot;Customer&quot;</strong> or <strong>&quot;You&quot;</strong> - The individual or entity using the Service</li>
            <li><strong>&quot;Customer Data&quot;</strong> - All data stored in your databases, storage buckets, and edge functions</li>
            <li><strong>&quot;AI Context Engine&quot;</strong> - The Snipara-powered schema introspection and context optimization system</li>
            <li><strong>&quot;MCP Endpoint&quot;</strong> - The Model Context Protocol endpoint for AI tool integration</li>
          </ul>

          <h2>3. Service Description</h2>
          <p>Vaultbrix provides:</p>
          <ul>
            <li>PostgreSQL 17 database hosting with pgvector</li>
            <li>Authentication services (GoTrue)</li>
            <li>REST API (PostgREST) and GraphQL</li>
            <li>Realtime subscriptions</li>
            <li>S3-compatible object storage</li>
            <li>Edge Functions (Deno runtime)</li>
            <li>AI Context Engine (Snipara integration)</li>
            <li>MCP endpoints for AI assistants</li>
            <li>Database branching and point-in-time recovery</li>
          </ul>

          <h2>4. Account Registration</h2>

          <h3>4.1 Eligibility</h3>
          <p>You must be at least 16 years old and capable of entering into a binding contract to use the Service.</p>

          <h3>4.2 Account Security</h3>
          <p>
            You are responsible for maintaining the security of your account credentials, API keys, and database connection strings. Notify us immediately of any unauthorized access.
          </p>

          <h2>5. Acceptable Use</h2>
          <p>You agree NOT to:</p>
          <ul>
            <li>Use the Service for illegal activities</li>
            <li>Store or transmit malicious code</li>
            <li>Attempt to gain unauthorized access to systems</li>
            <li>Interfere with or disrupt the Service</li>
            <li>Violate third-party intellectual property rights</li>
            <li>Use the Service for cryptocurrency mining</li>
            <li>Exceed rate limits or abuse resources</li>
            <li>Resell the Service without authorization</li>
          </ul>

          <h2>6. Customer Data</h2>

          <h3>6.1 Ownership</h3>
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2">You Own Your Data</p>
            <p className="text-muted-foreground text-sm mb-0">
              You retain full ownership of all Customer Data. Vaultbrix claims no ownership rights over your data.
            </p>
          </div>

          <h3>6.2 License to Process</h3>
          <p>
            You grant Vaultbrix a limited license to process Customer Data solely to provide the Service, including schema introspection for the AI Context Engine.
          </p>

          <h3>6.3 Data Portability</h3>
          <p>
            You may export your data at any time using standard PostgreSQL tools (pg_dump) or our dashboard export features.
          </p>

          <h3>6.4 Data Location</h3>
          <p>
            All Customer Data is stored exclusively in Switzerland (Geneva data center). Data never leaves Swiss jurisdiction.
          </p>

          <h2>7. AI Context Engine</h2>

          <h3>7.1 Service Description</h3>
          <p>
            The AI Context Engine analyzes your database schema (table names, columns, relationships, indexes) to enable AI tools to understand your data structure.
          </p>

          <h3>7.2 Consent</h3>
          <p>
            By using the Service, you consent to schema analysis for AI context features. You may disable AI Context features in your project settings.
          </p>

          <h3>7.3 Limitations</h3>
          <p>
            AI-generated outputs may contain errors. You are responsible for verifying any AI-assisted operations before applying them to production data.
          </p>

          <h2>8. Fees and Payment</h2>

          <h3>8.1 Pricing Tiers</h3>
          <ul>
            <li><strong>Free:</strong> €0/month - 1 database, 500 MB storage, 50 Agent Context Operations</li>
            <li><strong>Starter:</strong> €39/month - 2 databases, 5 GB storage, 2,000 Agent Context Operations</li>
            <li><strong>Pro:</strong> €79/month - 5 databases, 20 GB storage, 10,000 Agent Context Operations</li>
            <li><strong>Business:</strong> €149/month - 10 databases, 100 GB storage, 50,000 Agent Context Operations</li>
            <li><strong>Enterprise:</strong> Custom pricing - Unlimited databases, custom storage, unlimited operations</li>
          </ul>
          <p className="text-sm">
            For detailed feature comparison, see our <Link href="/pricing" className="text-emerald-500">Pricing Page</Link>.
          </p>

          <h3>8.2 Payment Terms</h3>
          <p>
            Payments are processed monthly via Stripe. All prices are in EUR and exclude applicable taxes (VAT where required). Enterprise plans may be invoiced annually.
          </p>

          <h3>8.3 Refunds</h3>
          <p>
            Digital services are generally non-refundable. However, we offer a 14-day money-back guarantee for first-time paid subscribers. Contact support@starbox-group.com within 14 days of your first payment.
          </p>

          <h2>9. Service Level Agreement</h2>

          <h3>9.1 Availability Commitment</h3>
          <p>
            We commit to 99.5% monthly uptime for Core Services (Database API, Authentication, Storage). Scheduled maintenance windows (announced 48h in advance) are excluded.
          </p>

          <h3>9.2 Service Credits</h3>
          <p>
            If we fail to meet our uptime commitment, paid customers are eligible for service credits:
          </p>
          <ul>
            <li>99.0% - 99.5%: 10% credit</li>
            <li>95.0% - 99.0%: 25% credit</li>
            <li>Below 95.0%: 50% credit</li>
          </ul>
          <p className="text-sm">
            Full SLA terms available at <Link href="/docs/policies/sla" className="text-emerald-500">Service Level Agreement</Link>.
          </p>

          <h3>9.3 Support Response Times</h3>
          <ul>
            <li><strong>Free:</strong> Community support, best effort</li>
            <li><strong>Starter:</strong> Email support, 48h response</li>
            <li><strong>Pro:</strong> Email support, 24h response</li>
            <li><strong>Business:</strong> Priority support, 8h response, phone access</li>
            <li><strong>Enterprise:</strong> Dedicated support, 4h response, named account manager</li>
          </ul>

          <h2>10. Intellectual Property</h2>

          <h3>10.1 Vaultbrix IP</h3>
          <p>
            The Vaultbrix platform, software, documentation, and trademarks are owned by Starbox Group GmbH.
          </p>

          <h3>10.2 Customer IP</h3>
          <p>
            You retain all intellectual property rights in your applications, code, and data.
          </p>

          <h2>11. Warranties and Disclaimers</h2>
          <p>
            THE SERVICE IS PROVIDED &quot;AS IS&quot; WITHOUT WARRANTY OF ANY KIND. TO THE MAXIMUM EXTENT PERMITTED BY SWISS LAW, WE DISCLAIM ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE.
          </p>

          <h2>12. Limitation of Liability</h2>
          <p>
            TO THE MAXIMUM EXTENT PERMITTED BY SWISS LAW:
          </p>
          <ul>
            <li>We are not liable for indirect, incidental, special, or consequential damages</li>
            <li>Our total liability shall not exceed the fees paid by you in the 12 months preceding the claim</li>
            <li>These limitations do not apply to gross negligence or intentional misconduct</li>
          </ul>

          <h2>13. Indemnification</h2>
          <p>
            You agree to indemnify and hold harmless Vaultbrix from claims arising from your use of the Service, violation of these Terms, or infringement of third-party rights.
          </p>

          <h2>14. Term and Termination</h2>

          <h3>14.1 Term</h3>
          <p>
            These Terms remain in effect until terminated. Paid plans renew automatically unless cancelled.
          </p>

          <h3>14.2 Termination by You</h3>
          <p>
            You may cancel your account at any time through the dashboard. Upon cancellation, you have 30 days to export your data.
          </p>

          <h3>14.3 Termination by Us</h3>
          <p>
            We may suspend or terminate your account for material breach, non-payment, or illegal activity.
          </p>

          <h3>14.4 Effect of Termination</h3>
          <p>
            Upon termination, your data will be deleted within 60 days unless legally required to retain it.
          </p>

          <h2>15. Governing Law and Disputes</h2>
          <div className="bg-card/50 border border-border rounded-lg p-4 my-4">
            <p className="text-foreground font-medium mb-2 flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> Swiss Law Governs
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              These Terms are governed by Swiss law, excluding its conflict of laws rules and the UN Convention on Contracts for the International Sale of Goods (CISG).
            </p>
          </div>
          <p>
            <strong>Jurisdiction:</strong> Any disputes shall be resolved exclusively by the courts of Geneva, Switzerland.
          </p>

          <h2>16. General Provisions</h2>

          <h3>16.1 Entire Agreement</h3>
          <p>
            These Terms, together with our Privacy Policy, constitute the entire agreement between you and Vaultbrix.
          </p>

          <h3>16.2 Amendments</h3>
          <p>
            We may modify these Terms with 30 days notice. Continued use after modifications constitutes acceptance.
          </p>

          <h3>16.3 Severability</h3>
          <p>
            If any provision is held invalid, the remaining provisions remain in effect.
          </p>

          <h3>16.4 Assignment</h3>
          <p>
            You may not assign these Terms without our consent. We may assign them in connection with a merger or acquisition.
          </p>

          <h3>16.5 Force Majeure</h3>
          <p>
            Neither party is liable for delays caused by events beyond reasonable control.
          </p>

          <h2>17. Contact</h2>
          <p>
            For questions about these Terms:<br />
            <strong>Email:</strong> legal@starbox-group.com<br />
            <strong>Address:</strong> Starbox Group GmbH, 1288 Geneva, Switzerland
          </p>

          <h2>18. Related Documents</h2>
          <ul>
            <li><Link href="/privacy">Privacy Policy</Link></li>
            <li><Link href="/docs/policies/sla">Service Level Agreement (SLA)</Link></li>
            <li><Link href="/docs/policies/dpa">Data Processing Agreement (DPA)</Link></li>
            <li><Link href="/docs/policies/data-retention">Data Retention Policy</Link></li>
          </ul>

        </div>
      </main>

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
            <Link href="/docs" className="hover:text-foreground transition">Docs</Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
