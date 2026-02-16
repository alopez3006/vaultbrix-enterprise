import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Flag, Database, Clock, Trash2, Archive } from "lucide-react";

export const metadata: Metadata = {
  title: "Data Retention Policy",
  description:
    "Vaultbrix Data Retention Policy. Clear retention periods for all data types. Swiss law compliance. GDPR data minimization.",
};

export default function DataRetentionPage() {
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
            <div className="flex items-center gap-4 text-muted-foreground text-sm">
              <Link href="/" className="hover:text-foreground transition">Home</Link>
              <Link href="/docs" className="hover:text-foreground transition">Docs</Link>
              <Link href="/terms" className="hover:text-foreground transition">Terms</Link>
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
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Data Retention Policy</h1>
          <p className="text-muted-foreground">Last Modified: February 2026</p>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:text-foreground prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-xl prose-h3:mt-6 prose-h3:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-emerald-500 prose-a:no-underline hover:prose-a:underline prose-li:text-muted-foreground prose-strong:text-foreground">

          <h2>1. Purpose</h2>
          <p>
            This Data Retention Policy describes how <strong>Starbox Group GmbH</strong> (&quot;Starbox&quot;, &quot;we&quot;, &quot;us&quot;) retains and deletes data across our Vaultbrix database-as-a-service platform. This policy ensures compliance with:
          </p>
          <ul>
            <li>Swiss Federal Act on Data Protection (nFADP/LPD)</li>
            <li>EU General Data Protection Regulation (GDPR) - data minimization principle</li>
            <li>Swiss tax and commercial law (OR 958f)</li>
            <li>SOC 2 Type II requirements</li>
          </ul>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Database className="w-4 h-4" /> Data Minimization Principle
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              We retain data only as long as necessary for the stated purpose or legal obligation. When retention periods expire, data is securely deleted.
            </p>
          </div>

          <h2>2. Retention Schedule Overview</h2>

          <div className="overflow-x-auto my-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Data Category</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Retention Period</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Legal Basis</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Customer Databases</td>
                  <td className="py-3 px-4">Subscription + 30 days</td>
                  <td className="py-3 px-4">Contract</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Account Information</td>
                  <td className="py-3 px-4">Account active + 30 days</td>
                  <td className="py-3 px-4">Contract</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Billing Records</td>
                  <td className="py-3 px-4 text-amber-400">10 years</td>
                  <td className="py-3 px-4">Swiss OR 958f</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Database Backups</td>
                  <td className="py-3 px-4">Per plan (7-90 days)</td>
                  <td className="py-3 px-4">Contract/SLA</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Access Logs</td>
                  <td className="py-3 px-4">90 days</td>
                  <td className="py-3 px-4">Security/Legit Interest</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Audit Logs</td>
                  <td className="py-3 px-4 text-amber-400">1 year</td>
                  <td className="py-3 px-4">SOC 2 Compliance</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Security Incident Logs</td>
                  <td className="py-3 px-4 text-amber-400">3 years</td>
                  <td className="py-3 px-4">Legal/Forensics</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Support Tickets</td>
                  <td className="py-3 px-4">2 years</td>
                  <td className="py-3 px-4">Service Quality</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-foreground">AI Agent Memory</td>
                  <td className="py-3 px-4">Subscription + 30 days</td>
                  <td className="py-3 px-4">Contract</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2>3. Customer Data</h2>

          <h3>3.1 Databases and Storage</h3>
          <div className="bg-card/50 border border-border rounded-lg p-4 my-4">
            <p className="text-foreground font-medium mb-2 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-400" /> Retention: Subscription Duration + 30 Days
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              Your databases, storage buckets, and edge functions are retained for the duration of your subscription plus a 30-day grace period.
            </p>
          </div>
          <ul>
            <li><strong>Active subscription:</strong> Data retained indefinitely</li>
            <li><strong>Subscription cancelled:</strong> 30-day export window</li>
            <li><strong>After 30 days:</strong> Permanent deletion from active systems</li>
            <li><strong>Backups purged:</strong> Within 60 days of termination</li>
          </ul>

          <h3>3.2 Backup Retention by Plan</h3>
          <div className="overflow-x-auto my-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Plan</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Backup Type</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Retention</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Free</td>
                  <td className="py-3 px-4">Daily snapshots</td>
                  <td className="py-3 px-4">7 days</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Starter</td>
                  <td className="py-3 px-4">PITR (Point-in-Time Recovery)</td>
                  <td className="py-3 px-4">7 days</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Pro</td>
                  <td className="py-3 px-4">PITR</td>
                  <td className="py-3 px-4 text-emerald-400">14 days</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Business</td>
                  <td className="py-3 px-4">PITR</td>
                  <td className="py-3 px-4 text-emerald-400">30 days</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-foreground">Enterprise</td>
                  <td className="py-3 px-4">PITR</td>
                  <td className="py-3 px-4 text-emerald-400">90 days (customizable)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>3.3 AI Context Engine Data</h3>
          <ul>
            <li><strong>Schema metadata:</strong> Retained while subscription is active, deleted with account</li>
            <li><strong>Agent Memory (decisions, learnings):</strong> Retained per subscription + 30 days</li>
            <li><strong>Context query logs:</strong> 30 days for debugging, then deleted</li>
          </ul>

          <h2>4. Account and Administrative Data</h2>

          <h3>4.1 Account Information</h3>
          <ul>
            <li><strong>Email, name, organization:</strong> Duration of account + 30 days</li>
            <li><strong>Authentication data:</strong> Deleted immediately upon account closure</li>
            <li><strong>OAuth tokens:</strong> Revoked and deleted upon disconnection</li>
          </ul>

          <h3>4.2 Billing Records</h3>
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 my-4">
            <p className="text-amber-400 font-medium mb-2 flex items-center gap-2">
              <Archive className="w-4 h-4" /> Legal Retention: 10 Years
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              Swiss commercial law (OR 958f) requires retention of financial records for 10 years from the end of the fiscal year.
            </p>
          </div>
          <ul>
            <li><strong>Invoices:</strong> 10 years</li>
            <li><strong>Payment records:</strong> 10 years</li>
            <li><strong>Credit notes:</strong> 10 years</li>
            <li><strong>Tax documentation:</strong> 10 years</li>
          </ul>
          <p>
            <strong>Note:</strong> Payment card data is not stored by Vaultbrix - it is processed directly by Stripe (PCI-DSS Level 1 certified).
          </p>

          <h2>5. Logs and Monitoring</h2>

          <h3>5.1 Access Logs</h3>
          <ul>
            <li><strong>API request logs:</strong> 90 days</li>
            <li><strong>Authentication logs:</strong> 90 days</li>
            <li><strong>IP addresses:</strong> 90 days</li>
          </ul>
          <p>
            Access logs are used for security monitoring, debugging, and abuse prevention.
          </p>

          <h3>5.2 Audit Logs</h3>
          <ul>
            <li><strong>Administrative actions:</strong> 1 year</li>
            <li><strong>Database DDL changes:</strong> 1 year</li>
            <li><strong>Permission changes:</strong> 1 year</li>
            <li><strong>Project creation/deletion:</strong> 1 year</li>
          </ul>
          <p>
            Audit logs support SOC 2 compliance and security investigations.
          </p>

          <h3>5.3 Security Incident Logs</h3>
          <ul>
            <li><strong>Incident reports:</strong> 3 years</li>
            <li><strong>Forensic data:</strong> 3 years (or longer if legal proceedings)</li>
            <li><strong>Breach notifications:</strong> 3 years</li>
          </ul>

          <h2>6. Communications</h2>

          <h3>6.1 Support Tickets</h3>
          <ul>
            <li><strong>Ticket content:</strong> 2 years from closure</li>
            <li><strong>Associated files:</strong> 2 years from closure</li>
          </ul>

          <h3>6.2 Marketing Communications</h3>
          <ul>
            <li><strong>Consent records:</strong> Duration of consent + 3 years</li>
            <li><strong>Unsubscribe requests:</strong> Permanently maintained</li>
          </ul>

          <h2>7. Data Deletion Procedures</h2>

          <h3>7.1 Automatic Deletion</h3>
          <p>
            Data is automatically deleted when retention periods expire. Deletion jobs run daily at 04:00 CET.
          </p>

          <h3>7.2 Secure Deletion Methods</h3>
          <div className="bg-card/50 border border-border rounded-lg p-4 my-4">
            <p className="text-foreground font-medium mb-2 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-red-400" /> Secure Erasure Standards
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              All deletions follow NIST SP 800-88 guidelines for media sanitization.
            </p>
          </div>
          <ul>
            <li><strong>Database data:</strong> PostgreSQL TRUNCATE with WAL cleanup</li>
            <li><strong>Object storage:</strong> S3 object deletion with bucket lifecycle policies</li>
            <li><strong>Backups:</strong> Encrypted backup files deleted from storage</li>
            <li><strong>Logs:</strong> Log rotation and secure deletion</li>
          </ul>

          <h3>7.3 Deletion Verification</h3>
          <ul>
            <li>Automated verification jobs confirm deletion completion</li>
            <li>Deletion logs maintained for audit purposes (1 year)</li>
            <li>Upon request, we can provide deletion confirmation certificates</li>
          </ul>

          <h2>8. Data Subject Rights</h2>

          <h3>8.1 Right to Erasure (Right to be Forgotten)</h3>
          <p>
            You may request deletion of your data at any time. To exercise this right:
          </p>
          <ol>
            <li>Email <strong>privacy@starbox-group.com</strong> with your request</li>
            <li>We will verify your identity</li>
            <li>Eligible data will be deleted within 30 days</li>
            <li>You will receive confirmation of deletion</li>
          </ol>

          <h3>8.2 Exceptions to Erasure</h3>
          <p>Certain data cannot be deleted immediately due to legal obligations:</p>
          <ul>
            <li>Billing records (10-year Swiss tax requirement)</li>
            <li>Security incident records (if under investigation)</li>
            <li>Data subject to legal hold or litigation</li>
          </ul>

          <h3>8.3 Data Portability</h3>
          <p>
            Before account deletion, you can export your data via:
          </p>
          <ul>
            <li>Dashboard export feature</li>
            <li>PostgreSQL pg_dump via connection string</li>
            <li>Storage bucket download via S3 API</li>
          </ul>

          <h2>9. Legal Holds</h2>
          <p>
            When litigation or regulatory investigation is anticipated:
          </p>
          <ul>
            <li>Relevant data is placed on legal hold</li>
            <li>Normal deletion procedures are suspended for that data</li>
            <li>Hold is maintained until legal matter is resolved</li>
            <li>You will be notified if your data is subject to legal hold (unless prohibited by law)</li>
          </ul>

          <h2>10. Data Location</h2>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> Swiss Data Residency
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              All customer data, backups, and logs are stored exclusively in Switzerland at Infomaniak&apos;s Geneva data center.
            </p>
          </div>

          <h2>11. Policy Updates</h2>
          <p>
            This policy may be updated periodically. Material changes will be communicated via email with 30 days notice. The current version is always available at this URL.
          </p>

          <h2>12. Contact</h2>
          <p>
            For questions about data retention or deletion requests:<br />
            <strong>Email:</strong> privacy@starbox-group.com<br />
            <strong>Address:</strong> Starbox Group GmbH, 1288 Geneva, Switzerland
          </p>

          <h2>13. Related Documents</h2>
          <ul>
            <li><Link href="/terms">Terms of Service</Link></li>
            <li><Link href="/privacy">Privacy Policy</Link></li>
            <li><Link href="/docs/policies/sla">Service Level Agreement (SLA)</Link></li>
            <li><Link href="/docs/policies/dpa">Data Processing Agreement (DPA)</Link></li>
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
            <Link href="/privacy" className="hover:text-foreground transition">Privacy</Link>
            <Link href="/docs" className="hover:text-foreground transition">Docs</Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
