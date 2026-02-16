"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { X, Cookie, Shield } from "lucide-react";

const COOKIE_CONSENT_KEY = "vaultbrix-cookie-consent";

export function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    // Check if user has already consented
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!consent) {
      // Small delay to prevent flash on page load
      const timer = setTimeout(() => setShowBanner(true), 500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({
      essential: true,
      analytics: false, // We don't use analytics cookies
      timestamp: new Date().toISOString(),
    }));
    setShowBanner(false);
  };

  const handleDecline = () => {
    // Even when declining, essential cookies are required
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({
      essential: true,
      analytics: false,
      timestamp: new Date().toISOString(),
    }));
    setShowBanner(false);
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 animate-in slide-in-from-bottom duration-300">
      <div className="max-w-4xl mx-auto bg-card border border-border rounded-lg shadow-lg">
        <div className="p-4 sm:p-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <Cookie className="w-5 h-5 text-emerald-500" />
              <h3 className="font-semibold text-foreground">Cookie Notice</h3>
            </div>
            <button
              onClick={handleDecline}
              className="text-muted-foreground hover:text-foreground transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="text-sm text-muted-foreground mb-4">
            <p className="mb-2">
              Vaultbrix uses <strong>essential cookies only</strong> for authentication and session management.
              We do not use advertising, tracking, or analytics cookies.
            </p>

            {showDetails && (
              <div className="mt-4 p-3 bg-muted/50 rounded-md space-y-3">
                <div className="flex items-start gap-2">
                  <Shield className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-foreground">Essential Cookies</p>
                    <p className="text-xs text-muted-foreground">
                      Required for authentication, session management, and security. Cannot be disabled.
                    </p>
                    <ul className="text-xs text-muted-foreground mt-1 list-disc list-inside">
                      <li><code>next-auth.session-token</code> - Login session</li>
                      <li><code>next-auth.csrf-token</code> - CSRF protection</li>
                      <li><code>vaultbrix-cookie-consent</code> - Your cookie preferences</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="underline hover:text-foreground transition"
              >
                {showDetails ? "Hide details" : "Show details"}
              </button>
              <span>|</span>
              <Link href="/privacy" className="underline hover:text-foreground transition">
                Privacy Policy
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDecline}
                className="text-sm"
              >
                Decline optional
              </Button>
              <Button
                size="sm"
                onClick={handleAccept}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm"
              >
                Accept essential
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
