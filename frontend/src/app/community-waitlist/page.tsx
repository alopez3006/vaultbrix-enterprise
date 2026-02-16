"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, ArrowLeft, CheckCircle2, Loader2, Users } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";

export default function CommunityWaitlistPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyJoined, setAlreadyJoined] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_URL}/api/v1/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          feature: "discord",
          source: "community-waitlist",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to join waitlist");
      }

      setSuccess(true);
      setAlreadyJoined(data.alreadyJoined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/brand/icons/icon-master.png"
              alt="Vaultbrix"
              width={32}
              height={32}
              className="rounded"
            />
            <span className="font-semibold text-foreground">Vaultbrix</span>
          </Link>
          <Link href="/docs">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Docs
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 py-12 sm:py-20">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-violet-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <MessageCircle className="w-8 h-8 text-violet-400" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
            Join the Vaultbrix Community
          </h1>
          <p className="text-lg text-muted-foreground max-w-lg mx-auto">
            Be the first to know when our Discord community launches. Connect with other developers,
            get early access to features, and shape the future of Vaultbrix.
          </p>
        </div>

        <Card className="bg-card/50 border-border">
          <CardHeader className="text-center">
            <CardTitle className="text-foreground">
              {success ? (alreadyJoined ? "Already on the list!" : "You're on the list!") : "Join the Waitlist"}
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              {success
                ? "We'll notify you as soon as the community opens."
                : "Enter your email to be notified when we launch."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {success ? (
              <div className="text-center py-6">
                <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <p className="text-muted-foreground mb-6">
                  {alreadyJoined
                    ? "You've already signed up with this email. We'll be in touch soon!"
                    : "Thanks for joining! We'll send you an email when the community is ready."}
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link href="/docs">
                    <Button variant="outline">
                      Explore Documentation
                    </Button>
                  </Link>
                  <Link href="/support">
                    <Button variant="outline">
                      Get Support
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Input
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="bg-background border-border"
                    disabled={loading}
                  />
                </div>
                {error && (
                  <p className="text-sm text-red-400">{error}</p>
                )}
                <Button
                  type="submit"
                  className="w-full bg-violet-600 hover:bg-violet-700"
                  disabled={loading || !email}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Joining...
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Join Waitlist
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Benefits */}
        <div className="mt-12 grid sm:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center mx-auto mb-3">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <h3 className="font-medium text-foreground mb-1">Connect</h3>
            <p className="text-sm text-muted-foreground">
              Meet other developers building with Vaultbrix
            </p>
          </div>
          <div className="text-center">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center mx-auto mb-3">
              <Badge className="bg-emerald-500/20 text-emerald-400 border-0">Beta</Badge>
            </div>
            <h3 className="font-medium text-foreground mb-1">Early Access</h3>
            <p className="text-sm text-muted-foreground">
              Get early access to new features and updates
            </p>
          </div>
          <div className="text-center">
            <div className="w-10 h-10 bg-amber-500/20 rounded-lg flex items-center justify-center mx-auto mb-3">
              <MessageCircle className="w-5 h-5 text-amber-400" />
            </div>
            <h3 className="font-medium text-foreground mb-1">Direct Support</h3>
            <p className="text-sm text-muted-foreground">
              Get help directly from the Vaultbrix team
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-6 px-4 mt-12">
        <div className="max-w-4xl mx-auto flex justify-between items-center text-sm text-muted-foreground">
          <span>&copy; {new Date().getFullYear()} Vaultbrix</span>
          <div className="flex gap-4">
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
