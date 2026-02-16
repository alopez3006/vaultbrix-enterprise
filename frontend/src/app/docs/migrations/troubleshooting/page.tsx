import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Key,
  Link2,
  Lock,
  Server,
  Shield,
  Wifi,
  Database,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Migration Troubleshooting - Vaultbrix Docs",
  description:
    "Troubleshoot common migration issues when importing databases from Supabase, Neon, PlanetScale, AWS RDS, Railway, and other providers to Vaultbrix.",
};

function CopyableCode({ children, className = "" }: { children: string; className?: string }) {
  return (
    <code className={`bg-muted px-2 py-0.5 rounded text-sm font-mono ${className}`}>
      {children}
    </code>
  );
}

export default function MigrationTroubleshootingPage() {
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
            <div className="flex items-center gap-4">
              <Link href="/docs" className="text-muted-foreground hover:text-foreground transition hidden sm:block">
                Documentation
              </Link>
              <Link href="/dashboard/migrations">
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  Back to Migrations
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Breadcrumb */}
      <div className="border-b border-border bg-muted/30">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link href="/docs" className="hover:text-foreground transition">Docs</Link>
            <span>/</span>
            <Link href="/dashboard/migrations" className="hover:text-foreground transition">Migrations</Link>
            <span>/</span>
            <span className="text-foreground">Troubleshooting</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
        {/* Header */}
        <div className="mb-8">
          <Badge variant="outline" className="border-orange-500/50 text-orange-400 bg-orange-500/10 mb-4">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Troubleshooting
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
            Migration Troubleshooting Guide
          </h1>
          <p className="text-lg text-muted-foreground">
            Resolve common issues when importing databases from Supabase, Neon, PlanetScale, AWS RDS, Railway, and other providers.
          </p>
        </div>

        {/* Quick Reference Table */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-blue-400" />
              Quick Reference
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 pr-4 text-foreground font-medium">Error</th>
                    <th className="text-left py-2 pr-4 text-muted-foreground font-medium">Cause</th>
                    <th className="text-left py-2 text-muted-foreground font-medium">Solution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="py-3 pr-4">
                      <a href="#connection-failed" className="text-emerald-400 hover:underline">Connection failed</a>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">Network/firewall blocking</td>
                    <td className="py-3 text-muted-foreground">Whitelist Vaultbrix IP</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4">
                      <a href="#authentication-failed" className="text-emerald-400 hover:underline">Authentication failed</a>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">Wrong credentials</td>
                    <td className="py-3 text-muted-foreground">Verify connection string</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4">
                      <a href="#ssl-connection-error" className="text-emerald-400 hover:underline">SSL connection error</a>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">SSL requirements</td>
                    <td className="py-3 text-muted-foreground">Configure SSL settings</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4">
                      <a href="#database-not-found" className="text-emerald-400 hover:underline">Database not found</a>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">Wrong database name</td>
                    <td className="py-3 text-muted-foreground">Check database name</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4">
                      <a href="#invalid-connection-string" className="text-emerald-400 hover:underline">Invalid connection string</a>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">Format error</td>
                    <td className="py-3 text-muted-foreground">Fix connection string format</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Vaultbrix IP Banner */}
        <Alert className="mb-8 border-emerald-500/50 bg-emerald-500/10">
          <Server className="h-4 w-4 text-emerald-400" />
          <AlertTitle className="text-emerald-400">Vaultbrix VPS IP Address</AlertTitle>
          <AlertDescription className="text-muted-foreground">
            When configuring network restrictions, whitelist this IP:
            <div className="mt-2 flex items-center gap-2">
              <code className="bg-background px-3 py-1 rounded font-mono text-foreground">84.234.19.42</code>
              <span className="text-muted-foreground/70">CIDR: 84.234.19.42/32</span>
            </div>
          </AlertDescription>
        </Alert>

        {/* Connection Failed */}
        <section id="connection-failed" className="mb-12 scroll-mt-20">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Wifi className="w-5 h-5 text-red-400" />
                Connection Failed
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm font-mono text-red-400">
                  Connection failed<br />
                  Unable to connect to source database. Please check the connection string and ensure the database is accessible.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-2">Cause</h4>
                <p className="text-muted-foreground text-sm">
                  The Vaultbrix migration service cannot reach your source database. This is typically due to:
                </p>
                <ul className="text-muted-foreground text-sm mt-2 space-y-1">
                  <li>• <strong className="text-foreground">Network restrictions</strong> - Your source database blocks connections from unknown IPs</li>
                  <li>• <strong className="text-foreground">Firewall rules</strong> - Your database is behind a firewall</li>
                  <li>• <strong className="text-foreground">Wrong hostname</strong> - The database hostname is incorrect or unresolvable</li>
                </ul>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-3">Solution by Provider</h4>

                {/* Supabase */}
                <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 bg-emerald-500 rounded flex items-center justify-center text-white text-xs font-bold">S</span>
                    Supabase
                  </h5>
                  <ol className="text-muted-foreground text-sm space-y-1 list-decimal list-inside">
                    <li>Go to <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">Supabase Dashboard</a></li>
                    <li>Select your source project</li>
                    <li>Navigate to <strong>Project Settings</strong> → <strong>Database</strong> → <strong>Network Restrictions</strong></li>
                    <li>Add the Vaultbrix IP: <CopyableCode>84.234.19.42</CopyableCode></li>
                    <li>Save changes and wait 1-2 minutes</li>
                    <li>Retry the migration</li>
                  </ol>
                </div>

                {/* Neon */}
                <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-500 rounded flex items-center justify-center text-white text-xs font-bold">N</span>
                    Neon
                  </h5>
                  <ol className="text-muted-foreground text-sm space-y-1 list-decimal list-inside">
                    <li>Go to <a href="https://console.neon.tech" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">Neon Console</a></li>
                    <li>Select your project</li>
                    <li>Go to <strong>Settings</strong> → <strong>IP Allow</strong></li>
                    <li>Add: <CopyableCode>84.234.19.42</CopyableCode></li>
                  </ol>
                </div>

                {/* AWS RDS */}
                <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 bg-yellow-500 rounded flex items-center justify-center text-white text-xs font-bold">A</span>
                    AWS RDS
                  </h5>
                  <ol className="text-muted-foreground text-sm space-y-1 list-decimal list-inside">
                    <li>Go to <a href="https://console.aws.amazon.com/rds" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">AWS RDS Console</a></li>
                    <li>Select your database</li>
                    <li>Click on the <strong>Security Group</strong></li>
                    <li>Edit <strong>Inbound Rules</strong></li>
                    <li>Add rule: Type: PostgreSQL, Port: 5432, Source: <CopyableCode>84.234.19.42/32</CopyableCode></li>
                  </ol>
                </div>

                {/* Railway */}
                <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 bg-purple-500 rounded flex items-center justify-center text-white text-xs font-bold">R</span>
                    Railway
                  </h5>
                  <ol className="text-muted-foreground text-sm space-y-1 list-decimal list-inside">
                    <li>Go to <a href="https://railway.app/dashboard" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">Railway Dashboard</a></li>
                    <li>Select your project</li>
                    <li>Go to database service → <strong>Settings</strong> → <strong>Networking</strong></li>
                    <li>Enable <strong>Public Networking</strong></li>
                    <li>Use the public connection string</li>
                  </ol>
                </div>

                {/* Render */}
                <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center text-white text-xs font-bold">R</span>
                    Render
                  </h5>
                  <ol className="text-muted-foreground text-sm space-y-1 list-decimal list-inside">
                    <li>Go to <a href="https://dashboard.render.com" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">Render Dashboard</a></li>
                    <li>Select your database</li>
                    <li>Go to <strong>Access Control</strong></li>
                    <li>Add IP: <CopyableCode>84.234.19.42</CopyableCode></li>
                  </ol>
                </div>

                {/* Self-Hosted */}
                <div className="p-4 bg-muted/50 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2 flex items-center gap-2">
                    <Database className="w-5 h-5 text-blue-400" />
                    Self-Hosted PostgreSQL
                  </h5>
                  <p className="text-muted-foreground text-sm mb-2">Update your pg_hba.conf:</p>
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                    <code className="text-muted-foreground">{`# Add this line to pg_hba.conf
host    all    all    84.234.19.42/32    scram-sha-256

# Reload PostgreSQL
sudo systemctl reload postgresql`}</code>
                  </pre>
                  <p className="text-muted-foreground text-sm mt-3 mb-2">Or update your firewall:</p>
                  <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                    <code className="text-muted-foreground">{`# UFW
sudo ufw allow from 84.234.19.42 to any port 5432

# iptables
sudo iptables -A INPUT -p tcp -s 84.234.19.42 --dport 5432 -j ACCEPT`}</code>
                  </pre>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Authentication Failed */}
        <section id="authentication-failed" className="mb-12 scroll-mt-20">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Key className="w-5 h-5 text-amber-400" />
                Authentication Failed
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm font-mono text-red-400">
                  Authentication failed<br />
                  Database credentials are incorrect. Please verify the username and password in your connection string.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-2">Cause</h4>
                <p className="text-muted-foreground text-sm">
                  The username or password in your connection string is incorrect.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-3">Solution</h4>

                <div className="space-y-4">
                  <div>
                    <h5 className="text-foreground font-medium mb-2">1. Verify credentials are correct</h5>
                    <ul className="text-muted-foreground text-sm space-y-1">
                      <li>• Copy the password directly from your provider&apos;s dashboard</li>
                      <li>• Don&apos;t manually type the password (may introduce typos)</li>
                      <li>• Check for special characters that need URL encoding</li>
                    </ul>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2">2. URL-encode special characters</h5>
                    <p className="text-muted-foreground text-sm mb-3">
                      If your password contains special characters, they must be URL-encoded:
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left py-2 pr-4 text-foreground font-medium">Character</th>
                            <th className="text-left py-2 text-foreground font-medium">URL-Encoded</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-muted-foreground">
                          <tr><td className="py-2 pr-4"><code>@</code></td><td className="py-2"><code>%40</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>:</code></td><td className="py-2"><code>%3A</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>/</code></td><td className="py-2"><code>%2F</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>?</code></td><td className="py-2"><code>%3F</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>#</code></td><td className="py-2"><code>%23</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>%</code></td><td className="py-2"><code>%25</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>&</code></td><td className="py-2"><code>%26</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>=</code></td><td className="py-2"><code>%3D</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>+</code></td><td className="py-2"><code>%2B</code></td></tr>
                          <tr><td className="py-2 pr-4"><code>(space)</code></td><td className="py-2"><code>%20</code></td></tr>
                        </tbody>
                      </table>
                    </div>
                    <p className="text-muted-foreground text-sm mt-3">
                      <strong>Example:</strong> Password <code className="bg-muted px-1 rounded">P@ss:word/123</code> becomes <code className="bg-muted px-1 rounded">P%40ss%3Aword%2F123</code>
                    </p>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2">3. Provider-specific tips</h5>
                    <ul className="text-muted-foreground text-sm space-y-2">
                      <li>
                        <strong className="text-foreground">Supabase:</strong> Use the <em>database password</em> (not the project API key). Find it in: Project Settings → Database → Database Password
                      </li>
                      <li>
                        <strong className="text-foreground">Neon:</strong> Use the password from Connection Details in your project dashboard
                      </li>
                      <li>
                        <strong className="text-foreground">Heroku:</strong> Get credentials from your Heroku app Config Vars (DATABASE_URL)
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* SSL Connection Error */}
        <section id="ssl-connection-error" className="mb-12 scroll-mt-20">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-400" />
                SSL Connection Error
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm font-mono text-red-400">
                  SSL connection error<br />
                  SSL/TLS connection failed. The source database may require specific SSL settings.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-2">Cause</h4>
                <p className="text-muted-foreground text-sm">
                  The database requires SSL but the connection isn&apos;t configured correctly.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-3">Solution</h4>

                <div className="space-y-4">
                  <div>
                    <h5 className="text-foreground font-medium mb-2">Add SSL parameter to connection string</h5>

                    <p className="text-muted-foreground text-sm mb-2"><strong>For PostgreSQL:</strong></p>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto mb-3">
                      <code className="text-muted-foreground">postgresql://user:password@host:5432/database?sslmode=require</code>
                    </pre>

                    <p className="text-muted-foreground text-sm mb-2">SSL modes:</p>
                    <ul className="text-muted-foreground text-sm space-y-1 mb-4">
                      <li>• <code className="bg-muted px-1 rounded">sslmode=require</code> - Require SSL (recommended)</li>
                      <li>• <code className="bg-muted px-1 rounded">sslmode=verify-ca</code> - Verify CA certificate</li>
                      <li>• <code className="bg-muted px-1 rounded">sslmode=verify-full</code> - Verify CA + hostname</li>
                    </ul>

                    <p className="text-muted-foreground text-sm mb-2"><strong>For MySQL:</strong></p>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                      <code className="text-muted-foreground">{`mysql://user:password@host:3306/database?ssl={"rejectUnauthorized":true}`}</code>
                    </pre>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2">Provider-specific SSL settings</h5>
                    <div className="space-y-3">
                      <div className="p-3 bg-muted/50 rounded">
                        <p className="text-sm"><strong className="text-foreground">Supabase:</strong> SSL is required by default</p>
                        <code className="text-xs text-muted-foreground">postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?sslmode=require</code>
                      </div>
                      <div className="p-3 bg-muted/50 rounded">
                        <p className="text-sm"><strong className="text-foreground">Neon:</strong> SSL is required by default</p>
                        <code className="text-xs text-muted-foreground">postgresql://[user]:[password]@[endpoint].neon.tech/[database]?sslmode=require</code>
                      </div>
                      <div className="p-3 bg-muted/50 rounded">
                        <p className="text-sm"><strong className="text-foreground">PlanetScale:</strong> SSL is required</p>
                        <code className="text-xs text-muted-foreground">{`mysql://[user]:[password]@[host]/[database]?ssl={"rejectUnauthorized":true}`}</code>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Database Not Found */}
        <section id="database-not-found" className="mb-12 scroll-mt-20">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Database className="w-5 h-5 text-purple-400" />
                Database Not Found
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm font-mono text-red-400">
                  Database not found<br />
                  The specified database does not exist. Please check the database name in your connection string.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-2">Cause</h4>
                <p className="text-muted-foreground text-sm">
                  The database name in your connection string doesn&apos;t exist on the server.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-3">Solution</h4>

                <div className="space-y-4">
                  <div>
                    <h5 className="text-foreground font-medium mb-2">1. Verify the database name</h5>
                    <ul className="text-muted-foreground text-sm space-y-1">
                      <li>• Check your provider&apos;s dashboard for the exact database name</li>
                      <li>• Database names are case-sensitive</li>
                    </ul>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2">2. Common database names by provider</h5>
                    <ul className="text-muted-foreground text-sm space-y-1">
                      <li>• <strong className="text-foreground">Supabase:</strong> <code className="bg-muted px-1 rounded">postgres</code></li>
                      <li>• <strong className="text-foreground">Neon:</strong> Project-specific (check dashboard)</li>
                      <li>• <strong className="text-foreground">Railway:</strong> <code className="bg-muted px-1 rounded">railway</code></li>
                      <li>• <strong className="text-foreground">Render:</strong> Check in dashboard</li>
                      <li>• <strong className="text-foreground">Heroku:</strong> Long random string (check DATABASE_URL)</li>
                    </ul>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2">3. List available databases</h5>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                      <code className="text-muted-foreground">{`# PostgreSQL
psql "postgresql://user:password@host:5432/postgres" -c "\\l"

# MySQL
mysql -h host -u user -p -e "SHOW DATABASES;"`}</code>
                    </pre>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Invalid Connection String */}
        <section id="invalid-connection-string" className="mb-12 scroll-mt-20">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Link2 className="w-5 h-5 text-cyan-400" />
                Invalid Connection String
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm font-mono text-red-400">
                  Invalid connection string format
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-2">Cause</h4>
                <p className="text-muted-foreground text-sm">
                  The connection string format is incorrect.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-foreground mb-3">Solution</h4>

                <div className="space-y-4">
                  <div>
                    <h5 className="text-foreground font-medium mb-2">PostgreSQL Format</h5>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto mb-3">
                      <code className="text-muted-foreground">{`postgresql://[user]:[password]@[host]:[port]/[database]
postgres://[user]:[password]@[host]:[port]/[database]  # Also valid`}</code>
                    </pre>

                    <p className="text-muted-foreground text-sm mb-2">Examples by provider:</p>
                    <div className="space-y-2 text-xs">
                      <div className="p-2 bg-muted/50 rounded">
                        <p className="text-muted-foreground"><strong>Supabase:</strong></p>
                        <code className="text-muted-foreground/70">postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres</code>
                      </div>
                      <div className="p-2 bg-muted/50 rounded">
                        <p className="text-muted-foreground"><strong>Neon:</strong></p>
                        <code className="text-muted-foreground/70">postgresql://[user]:[password]@[endpoint-id].neon.tech/[database]?sslmode=require</code>
                      </div>
                      <div className="p-2 bg-muted/50 rounded">
                        <p className="text-muted-foreground"><strong>Railway:</strong></p>
                        <code className="text-muted-foreground/70">postgresql://postgres:[password]@[host].railway.app:5432/railway</code>
                      </div>
                      <div className="p-2 bg-muted/50 rounded">
                        <p className="text-muted-foreground"><strong>AWS RDS:</strong></p>
                        <code className="text-muted-foreground/70">postgresql://[user]:[password]@[instance].rds.amazonaws.com:5432/[database]</code>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h5 className="text-foreground font-medium mb-2">MySQL Format</h5>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto mb-3">
                      <code className="text-muted-foreground">mysql://[user]:[password]@[host]:[port]/[database]</code>
                    </pre>

                    <div className="space-y-2 text-xs">
                      <div className="p-2 bg-muted/50 rounded">
                        <p className="text-muted-foreground"><strong>PlanetScale:</strong></p>
                        <code className="text-muted-foreground/70">{`mysql://[user]:[password]@[host].connect.psdb.cloud/[database]?ssl={"rejectUnauthorized":true}`}</code>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Common Mistakes */}
        <section id="common-mistakes" className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                Common Mistakes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <h5 className="text-foreground font-medium mb-2">1. Using API Key Instead of Database Password</h5>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded">
                      <p className="text-xs text-red-400 mb-1">Wrong:</p>
                      <code className="text-xs text-muted-foreground">postgresql://postgres:eyJhbGciOiJIUzI1NiIs...@host/database</code>
                    </div>
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded">
                      <p className="text-xs text-emerald-400 mb-1">Correct:</p>
                      <code className="text-xs text-muted-foreground">postgresql://postgres:ActualDatabasePassword123@host/database</code>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-xs mt-2">API keys (JWTs) are for the Supabase client, not database connections.</p>
                </div>

                <div>
                  <h5 className="text-foreground font-medium mb-2">2. Missing Port Number</h5>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded">
                      <p className="text-xs text-red-400 mb-1">Wrong:</p>
                      <code className="text-xs text-muted-foreground">postgresql://user:password@host/database</code>
                    </div>
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded">
                      <p className="text-xs text-emerald-400 mb-1">Correct:</p>
                      <code className="text-xs text-muted-foreground">postgresql://user:password@host:5432/database</code>
                    </div>
                  </div>
                </div>

                <div>
                  <h5 className="text-foreground font-medium mb-2">3. Wrong Port for Pooler vs Direct</h5>
                  <div className="space-y-2">
                    <div className="p-3 bg-muted/50 rounded">
                      <p className="text-xs text-muted-foreground"><strong>Supabase Pooler (Transaction mode):</strong> Port <code className="bg-muted px-1 rounded">6543</code></p>
                    </div>
                    <div className="p-3 bg-muted/50 rounded">
                      <p className="text-xs text-muted-foreground"><strong>Supabase Direct:</strong> Port <code className="bg-muted px-1 rounded">5432</code></p>
                    </div>
                  </div>
                </div>

                <div>
                  <h5 className="text-foreground font-medium mb-2">4. Spaces in Connection String</h5>
                  <p className="text-muted-foreground text-xs mb-2">Connection strings cannot contain unencoded spaces.</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded">
                      <p className="text-xs text-red-400 mb-1">Wrong:</p>
                      <code className="text-xs text-muted-foreground">postgresql://user:my password@host/database</code>
                    </div>
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded">
                      <p className="text-xs text-emerald-400 mb-1">Correct:</p>
                      <code className="text-xs text-muted-foreground">postgresql://user:my%20password@host/database</code>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Still Having Issues */}
        <section id="support" className="mb-12">
          <Card className="border-blue-500/30 bg-blue-500/5">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-blue-400" />
                Still Having Issues?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h5 className="text-foreground font-medium mb-2">1. Test Connection Locally</h5>
                <p className="text-muted-foreground text-sm mb-2">Before using Vaultbrix migration, test your connection string locally:</p>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                  <code className="text-muted-foreground">{`# PostgreSQL
psql "postgresql://user:password@host:5432/database"

# MySQL
mysql -h host -P 3306 -u user -p database`}</code>
                </pre>
              </div>

              <div>
                <h5 className="text-foreground font-medium mb-2">2. Check Provider Status</h5>
                <div className="flex flex-wrap gap-2">
                  <a href="https://status.supabase.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-emerald-400 hover:underline">
                    Supabase Status <ExternalLink className="w-3 h-3" />
                  </a>
                  <a href="https://neonstatus.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-emerald-400 hover:underline">
                    Neon Status <ExternalLink className="w-3 h-3" />
                  </a>
                  <a href="https://health.aws.amazon.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-emerald-400 hover:underline">
                    AWS Status <ExternalLink className="w-3 h-3" />
                  </a>
                  <a href="https://status.railway.app" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-emerald-400 hover:underline">
                    Railway Status <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div>
                <h5 className="text-foreground font-medium mb-2">3. Contact Support</h5>
                <p className="text-muted-foreground text-sm mb-3">If you&apos;ve tried all the above and still have issues:</p>
                <div className="flex flex-wrap gap-3">
                  <a href="https://github.com/alopez3006/vaultbrix/issues" target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      GitHub Issues
                    </Button>
                  </a>
                  <a href="mailto:support@vaultbrix.com">
                    <Button variant="outline" size="sm">
                      Email Support
                    </Button>
                  </a>
                </div>
                <p className="text-muted-foreground text-xs mt-3">
                  When contacting support, include: source provider, error message (redact credentials), and steps you&apos;ve already tried.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Back to Migrations */}
        <div className="flex justify-center">
          <Link href="/dashboard/migrations">
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Migrations
            </Button>
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4 mt-12">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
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
            <span>&copy; 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
