/**
 * NextAuth Base Configuration (Edge-compatible)
 * ==============================================
 * This config is used by Edge middleware - NO database adapter here.
 * IMPORTANT: Only include OAuth providers here, NOT email providers.
 * Email providers (Resend) require an adapter and are added in auth.ts.
 */

import GitHub from 'next-auth/providers/github';
import type { NextAuthConfig } from 'next-auth';

// Build providers array - ONLY OAuth providers for Edge compatibility
const providers: NextAuthConfig['providers'] = [];

// GitHub OAuth (Edge-compatible - no adapter needed)
if (process.env.GITHUB_ID && process.env.GITHUB_SECRET) {
  providers.push(
    GitHub({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
      authorization: {
        params: {
          scope: 'read:user user:email',
        },
      },
    })
  );
}

// NOTE: Resend provider is added in auth.ts (requires adapter)

/**
 * Determine if running in production (for cookie domain)
 */
const isProduction = process.env.NODE_ENV === 'production';

/**
 * Base auth configuration - Edge compatible (no adapter)
 * Used by middleware for route protection
 */
export const authConfig: NextAuthConfig = {
  providers,
  pages: {
    signIn: '/login',
    signOut: '/',
    error: '/login',
    verifyRequest: '/verify-email',
  },
  // Cookie configuration for cross-subdomain session sharing
  // In production, set domain to .vaultbrix.com so sessions work across www and app
  // Note: __Secure- prefix allows domain setting, __Host- prefix does not
  cookies: isProduction ? {
    sessionToken: {
      name: '__Secure-authjs.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: true,
        domain: '.vaultbrix.com',
      },
    },
    callbackUrl: {
      name: '__Secure-authjs.callback-url',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: true,
        domain: '.vaultbrix.com',
      },
    },
    csrfToken: {
      name: '__Secure-authjs.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: true,
        domain: '.vaultbrix.com',
      },
    },
    pkceCodeVerifier: {
      name: '__Secure-authjs.pkce.code_verifier',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: true,
        domain: '.vaultbrix.com',
        maxAge: 900, // 15 minutes
      },
    },
    state: {
      name: '__Secure-authjs.state',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: true,
        domain: '.vaultbrix.com',
        maxAge: 900, // 15 minutes
      },
    },
    nonce: {
      name: '__Secure-authjs.nonce',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: true,
        domain: '.vaultbrix.com',
      },
    },
  } : undefined,
  callbacks: {
    async signIn({ user, account }) {
      console.log(`[Auth] User ${user.email} signed in via ${account?.provider}`);
      return true;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
      }
      if (account) {
        token.accessToken = account.access_token;
        token.provider = account.provider;
      }
      return token;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const pathname = nextUrl.pathname;

      // Only protect dashboard routes - everything else is public
      if (pathname.startsWith('/dashboard')) {
        // Must be logged in for dashboard
        return isLoggedIn;
      }

      // All other routes are accessible
      return true;
    },
  },
  session: {
    strategy: 'jwt',
  },
  debug: process.env.NODE_ENV === 'development',
};

export default authConfig;
