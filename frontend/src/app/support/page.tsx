import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Mail,
  MessageCircle,
  FileText,
  HelpCircle,
  Book,
  Clock,
  Shield,
  Zap,
  ExternalLink,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Support",
  description:
    "Get help with Vaultbrix. Contact support, browse documentation, and find answers to common questions.",
};

export default function SupportPage() {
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
            <div className="flex items-center gap-4">
              <Link href="/docs" className="text-muted-foreground hover:text-foreground transition hidden sm:block">
                Docs
              </Link>
              <Link href="/dashboard">
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="py-12 sm:py-16 md:py-20 px-4 border-b border-border">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="border-emerald-500/50 text-emerald-400 bg-emerald-500/10 mb-4">
            Support
          </Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            How can we help?
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Get the support you need to build with Vaultbrix. Browse our docs, check FAQs, or contact our team.
          </p>
        </div>
      </section>

      {/* Contact Options */}
      <section className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-6 sm:mb-8">Contact Us</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {/* Email Support */}
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                    <Mail className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <CardTitle className="text-foreground text-lg">Email Support</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      Get help via email
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Send us an email and we&apos;ll get back to you within 24 hours (business days).
                </p>
                <a href="mailto:support@starbox-group.com">
                  <Button variant="outline" className="w-full">
                    <Mail className="w-4 h-4 mr-2" />
                    support@starbox-group.com
                  </Button>
                </a>
              </CardContent>
            </Card>

            {/* Documentation */}
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <Book className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <CardTitle className="text-foreground text-lg">Documentation</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      Self-service guides
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Browse our comprehensive documentation for guides, tutorials, and API references.
                </p>
                <Link href="/docs">
                  <Button variant="outline" className="w-full">
                    <FileText className="w-4 h-4 mr-2" />
                    View Documentation
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Community Waitlist */}
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-violet-500/20 rounded-lg flex items-center justify-center">
                    <MessageCircle className="w-5 h-5 text-violet-400" />
                  </div>
                  <div>
                    <CardTitle className="text-foreground text-lg">Community</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      Join the conversation
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Connect with other Vaultbrix users and our team on Discord. Join the waitlist to be notified when we launch.
                </p>
                <Link href="/community-waitlist">
                  <Button variant="outline" className="w-full">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Join Waitlist
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-12 sm:py-16 px-4 bg-muted/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-6 sm:mb-8 flex items-center gap-3">
            <HelpCircle className="w-6 h-6 text-amber-400" />
            Frequently Asked Questions
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">What is Vaultbrix?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  Vaultbrix is the first European AI-native DBaaS platform. Built on a Supabase fork with pgvector and Snipara Context Engineering, hosted on Swiss infrastructure. Every project includes an AI context engine that allows any LLM to natively understand your schema.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">Is my data stored in Switzerland?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  Yes. All data is stored exclusively in Switzerland (Geneva region), ensuring GDPR and Swiss LPD compliance. We use Infomaniak Swiss Cloud infrastructure with no data transfers outside of Switzerland.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">Is Vaultbrix compatible with Supabase?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  Yes. Vaultbrix is built on a Supabase fork and maintains full API compatibility. You can use the official Supabase client libraries and migrate existing Supabase projects with minimal changes.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">What is the AI Context Engine?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  Every Vaultbrix project includes Snipara - an AI context engine that allows any LLM (Claude, GPT, etc.) to understand your schema without manual context assembly. It compresses 500K tokens to 5-15K while preventing hallucinations.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">How do I connect my AI tools?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  Add the Vaultbrix MCP server to your <code className="bg-muted px-1 py-0.5 rounded text-xs">~/.claude/mcp.json</code> or <code className="bg-muted px-1 py-0.5 rounded text-xs">.cursor/mcp.json</code> config file. See our{" "}
                  <Link href="/docs#ai-context-engine" className="text-emerald-400 hover:underline">
                    documentation
                  </Link>{" "}
                  for detailed setup instructions.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">What payment methods do you accept?</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">
                  We accept all major credit cards (Visa, MasterCard, American Express) through Stripe. Enterprise customers can also pay via invoice with NET-30 terms.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mt-8 text-center">
            <Link href="/docs/q&a">
              <Button variant="outline">
                View All Q&A
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Support Tiers */}
      <section className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-6 sm:mb-8">Support by Plan</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground">Free & Starter</CardTitle>
                  <Badge variant="outline" className="border-slate-600">Community</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2 text-sm">
                  <Clock className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <span className="text-muted-foreground">48h email response time</span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <Book className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <span className="text-muted-foreground">Full documentation access</span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <MessageCircle className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <span className="text-muted-foreground">Community Discord (coming soon)</span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-emerald-500/50 ring-1 ring-emerald-500/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground">Pro</CardTitle>
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50">Priority</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2 text-sm">
                  <Zap className="w-4 h-4 text-emerald-400 mt-0.5" />
                  <span className="text-muted-foreground">24h priority email response</span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <Book className="w-4 h-4 text-emerald-400 mt-0.5" />
                  <span className="text-muted-foreground">Full documentation access</span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <Shield className="w-4 h-4 text-emerald-400 mt-0.5" />
                  <span className="text-muted-foreground">Direct support channel</span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-foreground">Enterprise</CardTitle>
                  <Badge variant="outline" className="border-amber-500/50 text-amber-400">Dedicated</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2 text-sm">
                  <Zap className="w-4 h-4 text-amber-400 mt-0.5" />
                  <span className="text-muted-foreground">4h SLA response time</span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <Shield className="w-4 h-4 text-amber-400 mt-0.5" />
                  <span className="text-muted-foreground">Dedicated support engineer</span>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <MessageCircle className="w-4 h-4 text-amber-400 mt-0.5" />
                  <span className="text-muted-foreground">Slack/Teams integration</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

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
            <Link href="/terms" className="hover:text-foreground transition">Terms</Link>
            <span>© 2026 Starbox Group GmbH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
