import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Flag, Clock, AlertTriangle, CheckCircle } from "lucide-react";

export const metadata: Metadata = {
  title: "Service Level Agreement (SLA)",
  description:
    "Vaultbrix Service Level Agreement. 99.5% uptime commitment. Swiss infrastructure. Service credits for downtime.",
};

export default function SLAPage() {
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
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Service Level Agreement (SLA)</h1>
          <p className="text-muted-foreground">Last Modified: February 2026</p>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:text-foreground prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-xl prose-h3:mt-6 prose-h3:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-emerald-500 prose-a:no-underline hover:prose-a:underline prose-li:text-muted-foreground prose-strong:text-foreground">

          <h2>1. Agreement Overview</h2>
          <p>
            This Service Level Agreement (&quot;SLA&quot;) is between <strong>Starbox Group GmbH</strong> (&quot;Starbox&quot;, &quot;we&quot;, &quot;us&quot;) and you (&quot;Customer&quot;), and describes the service levels we commit to for the Vaultbrix database-as-a-service platform.
          </p>
          <p>
            This SLA applies to paid subscription plans (Starter, Pro, Business, Enterprise). Free tier accounts are provided on a best-effort basis without SLA guarantees.
          </p>

          <h2>2. Service Availability Commitment</h2>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" /> 99.5% Monthly Uptime Guarantee
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              We commit to 99.5% availability for Core Services during each calendar month, measured over all customers.
            </p>
          </div>

          <h3>2.1 Core Services Covered</h3>
          <ul>
            <li><strong>Database API (PostgREST):</strong> REST API access to your PostgreSQL database</li>
            <li><strong>Authentication (GoTrue):</strong> User authentication and session management</li>
            <li><strong>Realtime:</strong> WebSocket-based real-time subscriptions</li>
            <li><strong>Storage:</strong> S3-compatible object storage API</li>
            <li><strong>Edge Functions:</strong> Deno-based serverless function execution</li>
            <li><strong>AI Context Engine (MCP):</strong> Schema introspection and AI tool integration</li>
          </ul>

          <h3>2.2 Uptime Calculation</h3>
          <p>
            Monthly Uptime Percentage = ((Total Minutes in Month - Downtime Minutes) / Total Minutes in Month) × 100
          </p>
          <p>
            <strong>Downtime</strong> is defined as a period of 5 or more consecutive minutes where the Core Services are unavailable or return error rates exceeding 10% of requests.
          </p>

          <h2>3. Exclusions</h2>
          <p>The following are NOT counted as Downtime:</p>
          <ul>
            <li><strong>Scheduled Maintenance:</strong> Announced at least 48 hours in advance via email and status page</li>
            <li><strong>Emergency Maintenance:</strong> Critical security patches or infrastructure failures requiring immediate action</li>
            <li><strong>Customer Actions:</strong> Issues caused by your code, configuration, or excessive resource usage</li>
            <li><strong>Third-Party Failures:</strong> DNS, upstream internet connectivity, or third-party service outages</li>
            <li><strong>Force Majeure:</strong> Natural disasters, war, government actions, or other events beyond reasonable control</li>
            <li><strong>Free Tier Usage:</strong> No SLA guarantees for free tier accounts</li>
          </ul>

          <h2>4. Service Credits</h2>
          <p>
            If we fail to meet the 99.5% uptime commitment, eligible customers may request service credits.
          </p>

          <h3>4.1 Credit Schedule</h3>
          <div className="overflow-x-auto my-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Monthly Uptime</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Service Credit</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4">99.0% - 99.5%</td>
                  <td className="py-3 px-4 text-yellow-400">10% of monthly fee</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4">95.0% - 99.0%</td>
                  <td className="py-3 px-4 text-orange-400">25% of monthly fee</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4">90.0% - 95.0%</td>
                  <td className="py-3 px-4 text-red-400">50% of monthly fee</td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Below 90.0%</td>
                  <td className="py-3 px-4 text-red-500 font-medium">100% of monthly fee</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>4.2 Credit Request Process</h3>
          <ol>
            <li>Submit a credit request to <strong>support@starbox-group.com</strong> within 30 days of the incident</li>
            <li>Include your account ID, affected project(s), and dates/times of the outage</li>
            <li>We will verify the claim against our monitoring data within 5 business days</li>
            <li>Approved credits will be applied to your next invoice</li>
          </ol>

          <h3>4.3 Credit Limitations</h3>
          <ul>
            <li>Maximum credit per month: 100% of that month&apos;s fees</li>
            <li>Credits are non-transferable and have no cash value</li>
            <li>Credits cannot be used for overages or one-time fees</li>
            <li>Credits expire 12 months after issuance</li>
          </ul>

          <h2>5. Support Response Times</h2>

          <div className="overflow-x-auto my-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Plan</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Critical (P1)</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">High (P2)</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Normal (P3)</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Free</td>
                  <td className="py-3 px-4">Best effort</td>
                  <td className="py-3 px-4">Best effort</td>
                  <td className="py-3 px-4">Best effort</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Starter</td>
                  <td className="py-3 px-4">24 hours</td>
                  <td className="py-3 px-4">48 hours</td>
                  <td className="py-3 px-4">5 business days</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Pro</td>
                  <td className="py-3 px-4">8 hours</td>
                  <td className="py-3 px-4">24 hours</td>
                  <td className="py-3 px-4">3 business days</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Business</td>
                  <td className="py-3 px-4 text-emerald-400">4 hours</td>
                  <td className="py-3 px-4">8 hours</td>
                  <td className="py-3 px-4">24 hours</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-foreground">Enterprise</td>
                  <td className="py-3 px-4 text-emerald-400">1 hour</td>
                  <td className="py-3 px-4 text-emerald-400">4 hours</td>
                  <td className="py-3 px-4">8 hours</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>5.1 Priority Definitions</h3>
          <ul>
            <li><strong>P1 (Critical):</strong> Production system down, no workaround available</li>
            <li><strong>P2 (High):</strong> Major feature unavailable, significant business impact</li>
            <li><strong>P3 (Normal):</strong> Minor issues, questions, feature requests</li>
          </ul>

          <h3>5.2 Support Channels</h3>
          <ul>
            <li><strong>Free/Starter:</strong> Email (support@starbox-group.com), Community Discord</li>
            <li><strong>Pro:</strong> Priority email, Community Discord</li>
            <li><strong>Business:</strong> Priority email, Phone support, Dedicated Slack channel</li>
            <li><strong>Enterprise:</strong> All channels + Named account manager, On-call escalation</li>
          </ul>

          <h2>6. Maintenance Windows</h2>

          <h3>6.1 Scheduled Maintenance</h3>
          <div className="bg-card/50 border border-border rounded-lg p-4 my-4">
            <p className="text-foreground font-medium mb-2 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-400" /> Standard Maintenance Window
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              Tuesdays and Thursdays, 02:00 - 06:00 CET (Central European Time)
            </p>
          </div>
          <ul>
            <li>Announced at least 48 hours in advance</li>
            <li>Posted on <strong>status.vaultbrix.com</strong> and via email</li>
            <li>Typically less than 30 minutes of actual downtime</li>
            <li>Zero-downtime deployments used whenever possible</li>
          </ul>

          <h3>6.2 Emergency Maintenance</h3>
          <p>
            Emergency maintenance may be performed without advance notice for:
          </p>
          <ul>
            <li>Critical security vulnerabilities</li>
            <li>Infrastructure failures requiring immediate action</li>
            <li>Regulatory compliance requirements</li>
          </ul>
          <p>
            We will notify affected customers as soon as possible and provide post-incident reports within 48 hours.
          </p>

          <h2>7. Disaster Recovery</h2>

          <h3>7.1 Recovery Objectives</h3>
          <div className="overflow-x-auto my-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Metric</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Target</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">RPO</td>
                  <td className="py-3 px-4 text-emerald-400">1 hour</td>
                  <td className="py-3 px-4">Maximum data loss (Recovery Point Objective)</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-foreground">RTO</td>
                  <td className="py-3 px-4 text-emerald-400">4 hours</td>
                  <td className="py-3 px-4">Maximum recovery time (Recovery Time Objective)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>7.2 Backup Schedule</h3>
          <ul>
            <li><strong>Continuous:</strong> Write-ahead log (WAL) streaming for point-in-time recovery</li>
            <li><strong>Daily:</strong> Full database snapshots at 03:00 CET</li>
            <li><strong>Weekly:</strong> Off-site backup replication to secondary Swiss data center</li>
          </ul>

          <h3>7.3 PITR Retention by Plan</h3>
          <ul>
            <li><strong>Free:</strong> Daily backups, 7-day retention</li>
            <li><strong>Starter:</strong> PITR, 7-day retention</li>
            <li><strong>Pro:</strong> PITR, 14-day retention</li>
            <li><strong>Business:</strong> PITR, 30-day retention</li>
            <li><strong>Enterprise:</strong> PITR, 90-day retention (customizable)</li>
          </ul>

          <h2>8. Infrastructure</h2>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> Swiss Data Residency
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              All infrastructure is hosted exclusively in Switzerland at Infomaniak&apos;s Geneva data center (CH-GVA-2).
            </p>
          </div>

          <h3>8.1 Data Center Specifications</h3>
          <ul>
            <li><strong>Location:</strong> Geneva, Switzerland</li>
            <li><strong>Tier:</strong> Tier III+ equivalent</li>
            <li><strong>Power:</strong> Redundant power feeds, diesel generators, UPS</li>
            <li><strong>Cooling:</strong> N+1 cooling redundancy</li>
            <li><strong>Network:</strong> Multiple upstream providers, DDoS protection</li>
            <li><strong>Security:</strong> 24/7 on-site security, biometric access, CCTV</li>
            <li><strong>Certifications:</strong> ISO 27001, ISO 14001, 100% renewable energy</li>
          </ul>

          <h2>9. Monitoring and Status</h2>
          <p>
            Real-time service status is available at <strong>status.vaultbrix.com</strong>, including:
          </p>
          <ul>
            <li>Current service status for all components</li>
            <li>Incident history and post-mortems</li>
            <li>Scheduled maintenance announcements</li>
            <li>Uptime statistics (30/90/365 day)</li>
            <li>Subscribe to notifications via email, Slack, or webhooks</li>
          </ul>

          <h2>10. SLA Modifications</h2>
          <p>
            Vaultbrix may modify this SLA with 30 days written notice. Changes will not reduce service level commitments for existing contracts during their term.
          </p>

          <h2>11. Governing Law</h2>
          <p>
            This SLA is governed by Swiss law and forms part of the <Link href="/terms">Terms of Service</Link>. Disputes shall be resolved in the courts of Geneva, Switzerland.
          </p>

          <h2>12. Contact</h2>
          <p>
            For SLA inquiries or credit requests:<br />
            <strong>Email:</strong> support@starbox-group.com<br />
            <strong>Status Page:</strong> status.vaultbrix.com
          </p>

          <h2>13. Related Documents</h2>
          <ul>
            <li><Link href="/terms">Terms of Service</Link></li>
            <li><Link href="/privacy">Privacy Policy</Link></li>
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
