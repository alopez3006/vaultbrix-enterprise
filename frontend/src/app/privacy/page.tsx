import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Flag } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Vaultbrix Privacy Policy. Learn how we protect your data under Swiss law (LPD) and GDPR. Data residency in Switzerland.",
};

export default function PrivacyPage() {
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
              <Link href="/terms" className="hover:text-foreground transition">Terms</Link>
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
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Privacy Policy</h1>
          <p className="text-muted-foreground">Last Modified: February 2026</p>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:text-foreground prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-xl prose-h3:mt-6 prose-h3:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-emerald-500 prose-a:no-underline hover:prose-a:underline prose-li:text-muted-foreground prose-strong:text-foreground">

          <h2>1. Introduction and Controller Information</h2>
          <p>
            This Privacy Policy explains how <strong>Starbox Group GmbH</strong> (&quot;Starbox&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;), a Swiss company, collects, uses, and protects your personal data when you use our Vaultbrix database-as-a-service platform. Vaultbrix is a branded application of Starbox Group GmbH.
          </p>
          <p>
            <strong>Data Controller:</strong><br />
            Starbox Group GmbH<br />
            1288 Geneva, Switzerland<br />
            CHE-XXX.XXX.XXX (UID)<br />
            Email: privacy@starbox-group.com
          </p>

          <h2>2. Data Residency and Sovereignty</h2>
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> Swiss Data Sovereignty
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              All customer data is hosted exclusively in Switzerland on Infomaniak infrastructure in Geneva. Your data never leaves Swiss jurisdiction - not for backups, not for disaster recovery, not for any reason.
            </p>
          </div>
          <p>
            As a Swiss company, Vaultbrix is subject to the Swiss Federal Act on Data Protection (nFADP) and is <strong>not subject to the US CLOUD Act</strong> or similar foreign data access laws. We are committed to GDPR compliance for EU customers.
          </p>

          <h2>3. Information We Collect</h2>

          <h3>3.1 Account Information</h3>
          <ul>
            <li>Email address</li>
            <li>Name and organization details</li>
            <li>Payment information (processed via Stripe)</li>
          </ul>

          <h3>3.2 Technical Information</h3>
          <ul>
            <li>IP addresses and access logs</li>
            <li>Browser and device information</li>
            <li>API usage logs</li>
          </ul>

          <h3>3.3 Analytics (Cookie-Free)</h3>
          <p>
            We use <strong>Umami</strong>, a privacy-focused analytics platform that does not use cookies or track personal data:
          </p>
          <ul>
            <li>Page views and referrers (aggregated, anonymized)</li>
            <li>Browser and device type (no fingerprinting)</li>
            <li>Country-level location (no IP storage)</li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Umami is GDPR compliant and does not require cookie consent as it does not store any personal identifiers.
          </p>

          <h3>3.4 Customer Data (Databases)</h3>
          <p>
            Customer databases are fully owned by the customer. We process this data solely to provide the service. This includes:
          </p>
          <ul>
            <li>Database contents stored in your schemas</li>
            <li>Object storage files</li>
            <li>Edge function code</li>
          </ul>

          <h3>3.5 AI Context Engine (Snipara) Data</h3>
          <p>
            Our AI Context Engine processes the following to enable AI-native features:
          </p>
          <ul>
            <li><strong>Schema metadata:</strong> Table names, column names, types, relationships, and indexes</li>
            <li><strong>Agent Memory:</strong> Persistent conventions and decisions stored by AI tools</li>
            <li><strong>Context queries:</strong> Requests from connected AI tools (Claude Code, Cursor, etc.)</li>
          </ul>
          <p>
            <strong>Important:</strong> The AI Context Engine does NOT access or process the actual data content in your tables - only structural metadata.
          </p>

          <h2>4. How We Use Your Information</h2>
          <ul>
            <li>Providing and maintaining the Vaultbrix platform</li>
            <li>Processing payments (via Stripe)</li>
            <li>AI Context Engine schema introspection and optimization</li>
            <li>Service improvements and analytics</li>
            <li>Security monitoring and fraud prevention</li>
            <li>Legal compliance</li>
          </ul>

          <h2>5. Legal Basis for Processing</h2>
          <p>Under Swiss LPD and EU GDPR, we process your data based on:</p>
          <ul>
            <li><strong>Contract performance:</strong> To provide the services you requested</li>
            <li><strong>Legitimate interests:</strong> For security, fraud prevention, and service improvement</li>
            <li><strong>Legal obligations:</strong> To comply with applicable laws</li>
            <li><strong>Consent:</strong> For optional features where applicable</li>
          </ul>

          <h2>6. Data Sharing</h2>

          <h3>6.1 Service Providers (Sub-Processors)</h3>
          <ul>
            <li><strong>Infomaniak:</strong> Swiss cloud infrastructure (Geneva) - Database hosting, backups</li>
            <li><strong>Stripe:</strong> Payment processing (PCI-DSS compliant, EU)</li>
            <li><strong>Resend:</strong> Transactional email delivery (EU)</li>
            <li><strong>Sentry:</strong> Error monitoring and performance (EU)</li>
            <li><strong>Umami:</strong> Privacy-focused analytics (EU) - No cookies, no personal data, anonymous page views only</li>
          </ul>
          <p className="text-sm">
            For a complete list of sub-processors and their data handling, see our <Link href="/docs/policies/dpa" className="text-emerald-500">Data Processing Agreement</Link>.
          </p>

          <h3>6.2 No Sale of Data</h3>
          <p>
            <strong>We do not sell, rent, or trade your personal data.</strong>
          </p>

          <h3>6.3 Legal Requirements</h3>
          <p>
            We may disclose data only in response to valid Swiss legal processes (Swiss court orders, regulatory requirements under Swiss law).
          </p>

          <h2>7. International Data Transfers</h2>
          <p>
            Customer database data is <strong>never transferred outside of Switzerland</strong>. Administrative data may be processed by service providers with appropriate safeguards (Standard Contractual Clauses where applicable).
          </p>

          <h2>8. Data Retention</h2>
          <ul>
            <li><strong>Account data:</strong> Duration of account plus 30 days after termination</li>
            <li><strong>Customer databases:</strong> During subscription, plus 30 days post-termination</li>
            <li><strong>Billing records:</strong> 10 years (Swiss tax law OR 958f)</li>
            <li><strong>Access logs:</strong> 90 days</li>
            <li><strong>Audit logs:</strong> 1 year (SOC 2 compliance)</li>
            <li><strong>Backups:</strong> According to your plan (7-90 days)</li>
          </ul>
          <p className="text-sm">
            For detailed retention periods by data category, see our <Link href="/docs/policies/data-retention" className="text-emerald-500">Data Retention Policy</Link>.
          </p>

          <h2>9. Security Measures</h2>
          <ul>
            <li>AES-256 encryption at rest</li>
            <li>TLS 1.3 encryption in transit</li>
            <li>Role-based access controls</li>
            <li>Regular security audits</li>
            <li>SOC 2 Type II certification (in progress)</li>
          </ul>

          <h2>10. Your Rights</h2>

          <h3>Under Swiss LPD:</h3>
          <ul>
            <li>Right to information about data processing</li>
            <li>Right to access your data</li>
            <li>Right to rectification</li>
            <li>Right to erasure</li>
            <li>Right to data portability</li>
            <li>Right to object to processing</li>
          </ul>

          <h3>Under EU GDPR (for EEA residents):</h3>
          <p>All rights above, plus the right to lodge a complaint with your national supervisory authority.</p>

          <p>To exercise your rights, contact us at <strong>privacy@starbox-group.com</strong>.</p>

          <h2>11. Cookies</h2>
          <p>
            We use essential cookies only for authentication and session management. We do not use advertising or tracking cookies.
          </p>

          <h2>12. Children&apos;s Privacy</h2>
          <p>
            Vaultbrix is not intended for users under 16 years of age. We do not knowingly collect data from children.
          </p>

          <h2>13. Changes to This Policy</h2>
          <p>
            We will notify you of material changes via email or through the Vaultbrix dashboard. Continued use after changes constitutes acceptance.
          </p>

          <h2>14. Supervisory Authority</h2>
          <p>
            <strong>Swiss:</strong> Federal Data Protection and Information Commissioner (FDPIC)<br />
            <strong>EU:</strong> Your relevant national data protection authority
          </p>

          <h2>15. Contact</h2>
          <p>
            For privacy inquiries:<br />
            <strong>Email:</strong> privacy@starbox-group.com<br />
            <strong>Address:</strong> Starbox Group GmbH, 1288 Geneva, Switzerland
          </p>

          <h2>16. Related Documents</h2>
          <ul>
            <li><Link href="/terms">Terms of Service</Link></li>
            <li><Link href="/docs/policies/dpa">Data Processing Agreement (DPA)</Link></li>
            <li><Link href="/docs/policies/data-retention">Data Retention Policy</Link></li>
            <li><Link href="/docs/policies/sla">Service Level Agreement (SLA)</Link></li>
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
            <Link href="/terms" className="hover:text-foreground transition">Terms</Link>
            <Link href="/docs" className="hover:text-foreground transition">Docs</Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
