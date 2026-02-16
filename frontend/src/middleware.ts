/**
 * NextAuth Middleware with Domain-Based Routing
 * ================================================
 * Handles routing between www and app subdomains:
 * - www.vaultbrix.com → Marketing pages (blocks dashboard)
 * - app.vaultbrix.com → Dashboard application
 * - localhost → No restrictions (all routes accessible)
 *
 * Auth protection is handled by the `authorized` callback in auth.config.ts
 */

import NextAuth from 'next-auth';
import { authConfig } from '@/lib/auth/auth.config';
import { NextResponse } from 'next/server';

const { auth } = NextAuth(authConfig);

/**
 * Determine if running in development environment
 */
function isDevelopment(hostname: string): boolean {
  return hostname.includes('localhost') || hostname.includes('127.0.0.1');
}

/**
 * Determine if this is the www (marketing) subdomain
 */
function isWwwSubdomain(hostname: string): boolean {
  return hostname.startsWith('www.') || hostname === 'vaultbrix.com';
}

/**
 * Determine if this is the app (dashboard) subdomain
 */
function isAppSubdomain(hostname: string): boolean {
  return hostname.startsWith('app.');
}

/**
 * Get the base domain from hostname
 */
function getBaseDomain(hostname: string): string {
  // Remove port if present
  const host = hostname.split(':')[0];
  // Extract domain (e.g., vaultbrix.com from app.vaultbrix.com)
  const parts = host.split('.');
  if (parts.length >= 2) {
    return parts.slice(-2).join('.');
  }
  return host;
}

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const hostname = req.headers.get('host') || '';

  // Development: no subdomain restrictions
  if (isDevelopment(hostname)) {
    return NextResponse.next();
  }

  const baseDomain = getBaseDomain(hostname);

  // WWW subdomain: redirect dashboard and admin routes to app subdomain
  if (isWwwSubdomain(hostname)) {
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) {
      const appUrl = `https://app.${baseDomain}${pathname}${req.nextUrl.search}`;
      return NextResponse.redirect(new URL(appUrl));
    }
    // Allow all other routes on www
    return NextResponse.next();
  }

  // APP subdomain: redirect root to dashboard
  if (isAppSubdomain(hostname)) {
    // Root path → redirect to dashboard overview
    if (pathname === '/') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }

    // Marketing-only pages → redirect to www (landing page)
    // Note: Keep /docs, /support, /privacy, /terms accessible from app subdomain
    // Only the landing page (/) should redirect

    // Allow all other routes on app
    return NextResponse.next();
  }

  // Bare domain (vaultbrix.com without www) → redirect to www
  if (hostname === baseDomain && !hostname.includes('localhost')) {
    const wwwUrl = `https://www.${baseDomain}${pathname}${req.nextUrl.search}`;
    return NextResponse.redirect(new URL(wwwUrl));
  }

  return NextResponse.next();
});

export const config = {
  // Run middleware on these routes for domain-based routing
  matcher: [
    // Root path (for app subdomain redirect)
    '/',
    // Dashboard routes (for www → app redirect and auth protection)
    '/dashboard/:path*',
    // Admin routes (for www → app redirect)
    '/admin/:path*',
  ],
};
