/**
 * NextAuth Full Configuration (with Database Adapter)
 * ====================================================
 * This config includes the PostgreSQL adapter for storing verification tokens.
 * Used by route handlers (NOT Edge middleware - use auth.config.ts for that).
 *
 * IMPORTANT: Email providers (Resend) are added HERE, not in auth.config.ts,
 * because they require the database adapter for verification tokens.
 */

import NextAuth from 'next-auth';
import PostgresAdapter from '@auth/pg-adapter';
import Resend from 'next-auth/providers/resend';
import Credentials from 'next-auth/providers/credentials';
import { Pool } from 'pg';
import { authConfig } from './auth.config';

// Brand configuration for email templates
const BRAND_NAME = 'Vaultbrix';
const BRAND_TAGLINE = 'The Swiss Database Vault';
const BRAND_COLOR = '#6366f1'; // Indigo-500

/**
 * Custom email template for magic link authentication
 */
function generateMagicLinkEmail({ url, email }: { url: string; email: string }): {
  html: string;
  text: string;
} {
  const escapedEmail = email.replace(/\./g, '&#8203;.');

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign in to ${BRAND_NAME}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #09090b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #18181b; border-radius: 12px; border: 1px solid #27272a;">
          <tr>
            <td style="padding: 40px 40px 24px 40px; text-align: center;">
              <h1 style="margin: 0; font-size: 28px; font-weight: 700; color: #ffffff;">${BRAND_NAME}</h1>
              <p style="margin: 8px 0 0 0; font-size: 14px; color: #71717a;">${BRAND_TAGLINE}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 40px 20px 40px; text-align: center;">
              <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 600; color: #ffffff;">Sign in to your account</h2>
              <p style="margin: 0 0 24px 0; font-size: 16px; line-height: 1.5; color: #a1a1aa;">
                Click the button below to sign in as <strong style="color: #ffffff;">${escapedEmail}</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 40px 32px 40px; text-align: center;">
              <a href="${url}" target="_blank" style="display: inline-block; padding: 14px 32px; background-color: ${BRAND_COLOR}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 8px;">
                Sign in to ${BRAND_NAME}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 40px 32px 40px; text-align: center;">
              <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #71717a;">
                This link will expire in 24 hours. If you didn't request this email, you can safely ignore it.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 40px;"><hr style="border: none; border-top: 1px solid #27272a; margin: 0;" /></td>
          </tr>
          <tr>
            <td style="padding: 24px 40px 32px 40px; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #52525b;">If the button doesn't work, copy and paste this link:</p>
              <p style="margin: 0; font-size: 12px; color: ${BRAND_COLOR}; word-break: break-all;">
                <a href="${url}" style="color: ${BRAND_COLOR}; text-decoration: none;">${url}</a>
              </p>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 24px;">
          <tr>
            <td style="text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #52525b;">Hosted in Switzerland - GDPR & LPD Compliant</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${BRAND_NAME} - ${BRAND_TAGLINE}

Sign in to your account

Click the link below to sign in as ${email}:

${url}

This link will expire in 24 hours.

If you didn't request this email, you can safely ignore it.

---
Hosted in Switzerland - GDPR & LPD Compliant`;

  return { html, text };
}

// Create PostgreSQL connection pool for NextAuth adapter
// This stores verification tokens for Magic Link authentication
const pool = process.env.AUTH_DATABASE_URL
  ? new Pool({
      connectionString: process.env.AUTH_DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    })
  : null;

// Log adapter status on startup
if (pool) {
  console.log('[Auth] PostgreSQL adapter configured for Magic Link support');
} else {
  console.log('[Auth] No AUTH_DATABASE_URL - Magic Link disabled (GitHub OAuth only)');
}

// Build additional providers that require the adapter
const additionalProviders = [];

// DEV ONLY: Credentials provider for bypassing email verification in development
if (process.env.NODE_ENV === 'development') {
  additionalProviders.push(
    Credentials({
      id: 'dev-login',
      name: 'Dev Login',
      credentials: {
        email: { label: 'Email', type: 'email' },
      },
      async authorize(credentials) {
        // Only allow in development
        if (process.env.NODE_ENV !== 'development') {
          return null;
        }

        const email = credentials?.email as string;
        if (!email) return null;

        console.log(`[Auth] DEV LOGIN: ${email}`);

        // Return a user object - this bypasses email verification
        return {
          id: `dev-${email.replace(/[^a-z0-9]/gi, '-')}`,
          email,
          name: email.split('@')[0],
        };
      },
    })
  );
  console.log('[Auth] DEV LOGIN provider enabled (development only)');
}

// Email Magic Link (Resend) - requires adapter for verification tokens
if (process.env.RESEND_API_KEY && pool) {
  const emailFrom = process.env.EMAIL_FROM || 'Vaultbrix <noreply@starbox-group.com>';

  additionalProviders.push(
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: emailFrom,
      sendVerificationRequest: async ({ identifier: email, url }) => {
        const { Resend: ResendClient } = await import('resend');
        const resendClient = new ResendClient(process.env.RESEND_API_KEY);

        const { html, text } = generateMagicLinkEmail({ url, email });

        const { error } = await resendClient.emails.send({
          from: emailFrom,
          to: email,
          subject: `Sign in to ${BRAND_NAME}`,
          text,
          html,
        });

        if (error) {
          console.error('[Auth] Resend email error:', error);
          throw new Error(`Failed to send email: ${error.message}`);
        }
      },
    })
  );
  console.log('[Auth] Resend email provider configured');
}

/**
 * Full NextAuth configuration with adapter
 * Extends base config with database adapter and email providers
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  // Merge OAuth providers from base config with email providers
  providers: [...authConfig.providers, ...additionalProviders],
  // Add PostgreSQL adapter if database URL is configured
  adapter: pool ? PostgresAdapter(pool) : undefined,
});
