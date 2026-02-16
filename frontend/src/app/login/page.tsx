'use client';

import { signIn } from 'next-auth/react';
import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';

function LoginForm() {
  const [isLoading, setIsLoading] = useState<'github' | 'email' | null>(null);
  const [email, setEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard';
  const error = searchParams.get('error');

  const handleGitHubLogin = async () => {
    setIsLoading('github');
    await signIn('github', { callbackUrl });
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading('email');
    try {
      const result = await signIn('resend', {
        email,
        callbackUrl,
        redirect: false,
      });

      if (result?.ok) {
        setEmailSent(true);
      }
    } catch (err) {
      console.error('Email sign in error:', err);
    } finally {
      setIsLoading(null);
    }
  };

  // DEV ONLY: Direct login bypass (no email verification)
  const handleDevLogin = async () => {
    if (!email) return;
    setIsLoading('email');
    try {
      await signIn('dev-login', {
        email,
        callbackUrl,
      });
    } catch (err) {
      console.error('Dev login error:', err);
      setIsLoading(null);
    }
  };

  const isDev = process.env.NODE_ENV === 'development';

  // Show success message after email sent
  if (emailSent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-full max-w-md p-8">
          <div className="text-center mb-8">
            <Image
              src="/brand/icons/icon-master.png"
              alt="Vaultbrix"
              width={64}
              height={64}
              className="mx-auto mb-4 rounded-xl"
            />
            <p className="text-muted-foreground">The Swiss Database Vault</p>
          </div>

          <div className="bg-card border border-border rounded-xl p-6 text-center">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-foreground mb-2">Check your email</h2>
            <p className="text-muted-foreground mb-4">
              We sent a sign-in link to<br />
              <span className="text-foreground font-medium">{email}</span>
            </p>
            <p className="text-xs text-muted-foreground/70">
              Click the link in the email to sign in. The link expires in 24 hours.
            </p>
            <button
              onClick={() => setEmailSent(false)}
              className="mt-4 text-sm text-emerald-500 hover:underline"
            >
              Use a different email
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md p-8">
        {/* Logo */}
        <div className="text-center mb-8">
          <Image
            src="/brand/icons/icon-master.png"
            alt="Vaultbrix"
            width={64}
            height={64}
            className="mx-auto mb-4 rounded-xl"
          />
          <p className="text-muted-foreground">The Swiss Database Vault</p>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
            <p className="text-red-400 text-sm text-center">
              {error === 'OAuthAccountNotLinked'
                ? 'This email is already registered with a different provider.'
                : error === 'Verification'
                ? 'The sign-in link has expired. Please request a new one.'
                : 'An error occurred during sign in. Please try again.'}
            </p>
          </div>
        )}

        {/* Login Card */}
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-xl font-semibold text-foreground mb-6 text-center">
            Sign in to your account
          </h2>

          {/* Email Form */}
          <form onSubmit={handleEmailLogin} className="mb-4">
            <label htmlFor="email" className="block text-sm font-medium text-muted-foreground mb-2">
              Email address
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full px-4 py-3 bg-muted border border-border rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
            <button
              type="submit"
              disabled={isLoading !== null || !email}
              className="w-full mt-3 px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading === 'email' ? 'Sending link...' : 'Continue with Email'}
            </button>
          </form>

          {/* DEV ONLY: Direct login bypass */}
          {isDev && (
            <button
              onClick={handleDevLogin}
              disabled={isLoading !== null || !email}
              className="w-full px-4 py-3 bg-amber-600 hover:bg-amber-500 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              🔧 Dev Login (skip email)
            </button>
          )}

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-card text-muted-foreground">or continue with</span>
            </div>
          </div>

          {/* GitHub Button */}
          <button
            onClick={handleGitHubLogin}
            disabled={isLoading !== null}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-muted hover:bg-muted/80 border border-border rounded-lg text-foreground font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path
                fillRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                clipRule="evenodd"
              />
            </svg>
            {isLoading === 'github' ? 'Signing in...' : 'GitHub'}
          </button>

          {/* Terms */}
          <p className="text-xs text-muted-foreground text-center mt-6">
            By signing in, you agree to our{' '}
            <a href="/terms" className="text-emerald-500 hover:underline">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="/privacy" className="text-emerald-500 hover:underline">
              Privacy Policy
            </a>
          </p>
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

function LoginFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-md p-8">
        <div className="text-center mb-8">
          <Image
            src="/brand/icons/icon-master.png"
            alt="Vaultbrix"
            width={64}
            height={64}
            className="mx-auto mb-4 rounded-xl"
          />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </Suspense>
  );
}
