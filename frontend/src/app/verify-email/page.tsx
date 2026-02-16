'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email');

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md p-8">
        {/* Logo */}
        <div className="text-center mb-8">
          <Image
            src="/brand/logo/vaultbrix-logo.svg"
            alt="VaultBrix"
            width={160}
            height={40}
            className="h-10 w-auto mx-auto hidden dark:block"
          />
          <Image
            src="/brand/logo/vaultbrix-logo-dark.svg"
            alt="VaultBrix"
            width={160}
            height={40}
            className="h-10 w-auto mx-auto dark:hidden"
          />
          <p className="text-muted-foreground mt-2">The Swiss Database Vault</p>
        </div>

        {/* Card */}
        <div className="bg-card border border-border rounded-xl p-6 text-center">
          {/* Email Icon */}
          <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-emerald-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          </div>

          <h2 className="text-xl font-semibold text-foreground mb-2">Check your email</h2>

          <p className="text-muted-foreground mb-4">
            We sent a sign-in link to
            {email && (
              <>
                <br />
                <span className="text-foreground font-medium">{email}</span>
              </>
            )}
          </p>

          <p className="text-sm text-muted-foreground/70 mb-6">
            Click the link in the email to sign in to your account. The link expires in 24 hours.
          </p>

          {/* Divider */}
          <div className="border-t border-border my-6"></div>

          {/* Tips */}
          <div className="text-left space-y-3">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              Didn&apos;t receive the email?
            </p>
            <ul className="text-sm text-muted-foreground space-y-2">
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 mt-0.5">•</span>
                Check your spam or junk folder
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 mt-0.5">•</span>
                Make sure you entered the correct email
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 mt-0.5">•</span>
                Wait a few minutes and check again
              </li>
            </ul>
          </div>

          {/* Back to login */}
          <Link
            href="/login"
            className="inline-block mt-6 text-sm text-emerald-500 hover:underline"
          >
            ← Back to sign in
          </Link>
        </div>

        {/* Swiss hosting badge */}
        <div className="mt-6 text-center">
          <p className="text-xs text-muted-foreground/70">
            Hosted in Switzerland - GDPR & LPD Compliant
          </p>
        </div>
      </div>
    </div>
  );
}

function VerifyEmailFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md p-8">
        <div className="text-center mb-8">
          <Image
            src="/brand/logo/vaultbrix-logo.svg"
            alt="VaultBrix"
            width={160}
            height={40}
            className="h-10 w-auto mx-auto hidden dark:block"
          />
          <Image
            src="/brand/logo/vaultbrix-logo-dark.svg"
            alt="VaultBrix"
            width={160}
            height={40}
            className="h-10 w-auto mx-auto dark:hidden"
          />
          <p className="text-muted-foreground mt-2">Loading...</p>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifyEmailFallback />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
