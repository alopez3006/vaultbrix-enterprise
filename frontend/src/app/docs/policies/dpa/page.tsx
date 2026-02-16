import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Flag, Shield, Lock, Users } from "lucide-react";

export const metadata: Metadata = {
  title: "Data Processing Agreement (DPA)",
  description:
    "Vaultbrix Data Processing Agreement. GDPR and Swiss LPD compliant. Standard Contractual Clauses included.",
};

export default function DPAPage() {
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
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Data Processing Agreement (DPA)</h1>
          <p className="text-muted-foreground">Last Modified: February 2026</p>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:text-foreground prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-xl prose-h3:mt-6 prose-h3:mb-3 prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-emerald-500 prose-a:no-underline hover:prose-a:underline prose-li:text-muted-foreground prose-strong:text-foreground">

          <h2>1. Introduction</h2>
          <p>
            This Data Processing Agreement (&quot;DPA&quot;) forms part of the Terms of Service between <strong>Starbox Group GmbH</strong> (&quot;Processor&quot;, &quot;Starbox&quot;, &quot;we&quot;, &quot;us&quot;) and you (&quot;Controller&quot;, &quot;Customer&quot;, &quot;you&quot;) and governs the processing of personal data by Starbox Group GmbH on your behalf through its Vaultbrix platform.
          </p>
          <p>
            This DPA complies with the EU General Data Protection Regulation (GDPR), the Swiss Federal Act on Data Protection (nFADP/LPD), and applicable data protection laws.
          </p>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Shield className="w-4 h-4" /> Automatic Application
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              This DPA automatically applies to all customers. No separate signature is required unless you need a countersigned copy for your records (contact legal@starbox-group.com).
            </p>
          </div>

          <h2>2. Definitions</h2>
          <ul>
            <li><strong>&quot;Personal Data&quot;</strong>: Any information relating to an identified or identifiable natural person stored in your Vaultbrix databases</li>
            <li><strong>&quot;Processing&quot;</strong>: Any operation performed on Personal Data (storage, retrieval, transmission, deletion, etc.)</li>
            <li><strong>&quot;Data Subject&quot;</strong>: An identified or identifiable natural person whose Personal Data is processed</li>
            <li><strong>&quot;Sub-processor&quot;</strong>: A third party engaged by Vaultbrix to process Personal Data on your behalf</li>
            <li><strong>&quot;Controller&quot;</strong>: The entity (you) that determines the purposes and means of Processing</li>
            <li><strong>&quot;Processor&quot;</strong>: The entity (Vaultbrix) that processes Personal Data on behalf of the Controller</li>
            <li><strong>&quot;Security Incident&quot;</strong>: A breach of security leading to accidental or unlawful destruction, loss, alteration, or unauthorized disclosure of Personal Data</li>
          </ul>

          <h2>3. Scope of Processing</h2>

          <h3>3.1 Subject Matter</h3>
          <p>
            Vaultbrix processes Personal Data that you store in your databases, storage buckets, and edge functions as part of providing the Vaultbrix platform services.
          </p>

          <h3>3.2 Nature and Purpose</h3>
          <p>Processing is limited to:</p>
          <ul>
            <li>Hosting and storing data in PostgreSQL databases</li>
            <li>Providing API access (REST, GraphQL, Realtime)</li>
            <li>Authentication and session management</li>
            <li>Object storage for files and media</li>
            <li>Executing Edge Functions on your behalf</li>
            <li>AI Context Engine schema introspection (metadata only, not data content)</li>
            <li>Backup and disaster recovery operations</li>
          </ul>

          <h3>3.3 Duration</h3>
          <p>
            Processing continues for the duration of your subscription, plus a 30-day grace period for data export, plus any legally required retention periods.
          </p>

          <h3>3.4 Types of Personal Data</h3>
          <p>
            The categories of Personal Data processed depend entirely on what you choose to store. Common categories include:
          </p>
          <ul>
            <li>Names, email addresses, phone numbers</li>
            <li>User account information</li>
            <li>Authentication credentials (hashed)</li>
            <li>IP addresses and access logs</li>
            <li>Any other personal data you store in your databases</li>
          </ul>

          <h3>3.5 Categories of Data Subjects</h3>
          <p>
            Data Subjects are determined by you and may include your customers, employees, contractors, or any individuals whose data you store.
          </p>

          <h2>4. Obligations of Vaultbrix (Processor)</h2>

          <h3>4.1 Processing Instructions</h3>
          <p>
            We will process Personal Data only in accordance with your documented instructions, including those in the Terms of Service, this DPA, and through your use of the platform. We will inform you if we believe an instruction violates applicable data protection laws.
          </p>

          <h3>4.2 Confidentiality</h3>
          <p>
            All Vaultbrix personnel with access to Personal Data are subject to confidentiality obligations and have received appropriate training on data protection.
          </p>

          <h3>4.3 Security Measures</h3>
          <div className="bg-card/50 border border-border rounded-lg p-4 my-4">
            <p className="text-foreground font-medium mb-2 flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" /> Technical and Organizational Measures
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              See Annex 1 for detailed security measures implemented by Vaultbrix.
            </p>
          </div>
          <p>We implement appropriate technical and organizational measures including:</p>
          <ul>
            <li>AES-256 encryption at rest for all database data</li>
            <li>TLS 1.3 encryption for all data in transit</li>
            <li>Role-based access controls (RBAC)</li>
            <li>Row Level Security (RLS) enforcement</li>
            <li>Network isolation and firewalls</li>
            <li>Regular security audits and penetration testing</li>
            <li>SOC 2 Type II certification (in progress)</li>
            <li>24/7 infrastructure monitoring</li>
          </ul>

          <h3>4.4 Sub-processor Management</h3>
          <p>
            You authorize us to engage Sub-processors listed in Annex 2. We will:
          </p>
          <ul>
            <li>Maintain a current list of Sub-processors</li>
            <li>Notify you at least 30 days before adding new Sub-processors</li>
            <li>Ensure Sub-processors are bound by equivalent data protection obligations</li>
            <li>Remain liable for Sub-processor compliance</li>
          </ul>

          <h3>4.5 Assistance Rights</h3>
          <p>We will assist you in:</p>
          <ul>
            <li>Responding to Data Subject requests (access, rectification, erasure, portability)</li>
            <li>Conducting Data Protection Impact Assessments (DPIAs)</li>
            <li>Consulting with supervisory authorities</li>
            <li>Meeting security obligations under GDPR Articles 32-34</li>
          </ul>

          <h3>4.6 Security Incident Notification</h3>
          <p>
            In the event of a Security Incident affecting your Personal Data:
          </p>
          <ul>
            <li>We will notify you within <strong>72 hours</strong> of becoming aware</li>
            <li>Notification will include: nature of the incident, categories of data affected, likely consequences, and remediation measures</li>
            <li>We will cooperate with your incident response and regulatory notification obligations</li>
          </ul>

          <h3>4.7 Data Return and Deletion</h3>
          <p>Upon termination of your subscription:</p>
          <ul>
            <li>You have 30 days to export your data via dashboard or API</li>
            <li>After 30 days, we will delete all Personal Data from active systems</li>
            <li>Backup copies will be purged according to retention schedules (maximum 90 days)</li>
            <li>We will provide written confirmation of deletion upon request</li>
          </ul>

          <h2>5. Obligations of Customer (Controller)</h2>

          <h3>5.1 Lawful Basis</h3>
          <p>
            You are responsible for ensuring you have a valid lawful basis (consent, contract, legitimate interest, etc.) for processing Personal Data stored on Vaultbrix.
          </p>

          <h3>5.2 Data Subject Rights</h3>
          <p>
            You are responsible for responding to Data Subject requests. We provide tools (API, dashboard) to help you fulfill these requests.
          </p>

          <h3>5.3 Instructions</h3>
          <p>
            You are responsible for ensuring your processing instructions comply with applicable data protection laws.
          </p>

          <h2>6. International Data Transfers</h2>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 my-4">
            <p className="text-emerald-400 font-medium mb-2 flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> No Transfers Outside Switzerland
            </p>
            <p className="text-muted-foreground text-sm mb-0">
              Customer database data is stored and processed exclusively in Switzerland. No international transfers of database content occur.
            </p>
          </div>

          <h3>6.1 Administrative Data</h3>
          <p>
            Limited administrative data (account information, billing) may be processed by Sub-processors in the EU/EEA. Such transfers are protected by:
          </p>
          <ul>
            <li>EU-Switzerland adequacy decision</li>
            <li>Standard Contractual Clauses (SCCs) where required</li>
          </ul>

          <h3>6.2 Standard Contractual Clauses</h3>
          <p>
            Where SCCs are required, we incorporate the EU Commission&apos;s Standard Contractual Clauses (Module 2: Controller to Processor) as adopted by Decision 2021/914.
          </p>

          <h2>7. Audits</h2>
          <p>
            You may audit our compliance with this DPA subject to:
          </p>
          <ul>
            <li>30 days written notice</li>
            <li>Reasonable scope and duration</li>
            <li>Confidentiality obligations regarding information accessed</li>
            <li>Audit costs borne by you, unless non-compliance is found</li>
          </ul>
          <p>
            Alternatively, we provide:
          </p>
          <ul>
            <li>SOC 2 Type II audit reports (upon request under NDA)</li>
            <li>Security questionnaire responses</li>
            <li>Penetration test summaries</li>
          </ul>

          <h2>Annex 1: Technical and Organizational Measures</h2>

          <h3>A1.1 Access Control</h3>
          <ul>
            <li>Multi-factor authentication (MFA) for all staff</li>
            <li>Principle of least privilege</li>
            <li>Regular access reviews (quarterly)</li>
            <li>Automatic session timeouts</li>
            <li>Unique user accounts (no shared credentials)</li>
          </ul>

          <h3>A1.2 Encryption</h3>
          <ul>
            <li>AES-256 encryption at rest (database, storage, backups)</li>
            <li>TLS 1.3 for all data in transit</li>
            <li>Key management using HSM-backed systems</li>
            <li>Regular key rotation</li>
          </ul>

          <h3>A1.3 Network Security</h3>
          <ul>
            <li>Firewalls and network segmentation</li>
            <li>DDoS protection (Cloudflare/Caddy)</li>
            <li>Intrusion detection systems (IDS)</li>
            <li>VPN for administrative access</li>
          </ul>

          <h3>A1.4 Physical Security</h3>
          <ul>
            <li>ISO 27001 certified data center (Infomaniak, Geneva)</li>
            <li>24/7 on-site security</li>
            <li>Biometric access controls</li>
            <li>CCTV surveillance</li>
          </ul>

          <h3>A1.5 Business Continuity</h3>
          <ul>
            <li>Automated backups with point-in-time recovery</li>
            <li>RPO: 1 hour, RTO: 4 hours</li>
            <li>Off-site backup replication</li>
            <li>Documented disaster recovery procedures</li>
            <li>Annual DR testing</li>
          </ul>

          <h3>A1.6 Monitoring and Logging</h3>
          <ul>
            <li>Centralized logging (90-day retention)</li>
            <li>Audit logs for administrative actions (1-year retention)</li>
            <li>Real-time alerting for security events</li>
            <li>Regular log reviews</li>
          </ul>

          <h2>Annex 2: Authorized Sub-processors</h2>

          <div className="overflow-x-auto my-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Sub-processor</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Location</th>
                  <th className="text-left py-3 px-4 text-foreground font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Infomaniak</td>
                  <td className="py-3 px-4 flex items-center gap-1"><Flag className="w-3 h-3 text-red-400" /> Switzerland</td>
                  <td className="py-3 px-4">Cloud infrastructure, database hosting, backups</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Stripe</td>
                  <td className="py-3 px-4">Ireland (EU)</td>
                  <td className="py-3 px-4">Payment processing</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Resend</td>
                  <td className="py-3 px-4">EU</td>
                  <td className="py-3 px-4">Transactional email delivery</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 font-medium text-foreground">Sentry</td>
                  <td className="py-3 px-4">EU</td>
                  <td className="py-3 px-4">Error monitoring, performance tracking</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-foreground">Snipara</td>
                  <td className="py-3 px-4">EU</td>
                  <td className="py-3 px-4">AI Context Engine (schema metadata only)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-sm">
            <strong>Updates:</strong> Subscribe to Sub-processor updates at <strong>legal@starbox-group.com</strong> or check this page regularly.
          </p>

          <h2>8. Contact</h2>
          <p>
            For DPA inquiries or to request a countersigned copy:<br />
            <strong>Email:</strong> legal@starbox-group.com<br />
            <strong>Data Protection:</strong> privacy@starbox-group.com<br />
            <strong>Address:</strong> Starbox Group GmbH, 1288 Geneva, Switzerland
          </p>

          <h2>9. Related Documents</h2>
          <ul>
            <li><Link href="/terms">Terms of Service</Link></li>
            <li><Link href="/privacy">Privacy Policy</Link></li>
            <li><Link href="/docs/policies/sla">Service Level Agreement (SLA)</Link></li>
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
