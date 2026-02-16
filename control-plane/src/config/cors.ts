import { cors } from 'hono/cors';
import { getCorsOrigins } from './env';

/**
 * Default allowed origins for CORS
 * Additional origins can be added via CORS_ORIGINS env var
 */
const DEFAULT_ALLOWED_ORIGINS = [
  'https://app.vaultbrix.com',
  'https://www.vaultbrix.com',
];

/**
 * Development-only origins
 */
const DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
];

/**
 * Check if origin matches Vaultbrix subdomain pattern
 */
function isVaultbrixSubdomain(origin: string): boolean {
  if (!origin) return false;
  return /^https:\/\/[\w-]+\.vaultbrix\.com$/.test(origin);
}

/**
 * Configured CORS middleware with restricted origins
 * - Allows configured origins from env
 * - Allows Vaultbrix subdomains
 * - In development, allows localhost
 */
export const corsMiddleware = cors({
  origin: (origin) => {
    // No origin header (same-origin request or non-browser)
    if (!origin) return '*';

    // Check default allowed origins
    if (DEFAULT_ALLOWED_ORIGINS.includes(origin)) {
      return origin;
    }

    // Check custom origins from env
    const customOrigins = getCorsOrigins();
    if (customOrigins.includes(origin)) {
      return origin;
    }

    // Check Vaultbrix subdomain pattern
    if (isVaultbrixSubdomain(origin)) {
      return origin;
    }

    // In development, allow localhost
    if (process.env.NODE_ENV === 'development' && DEV_ORIGINS.includes(origin)) {
      return origin;
    }

    // Deny - return null (Hono handles as no CORS headers)
    return null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: [
    'Content-Type',
    'Authorization',
    'X-Tenant-ID',
    'X-API-Key',
    'X-Request-ID',
  ],
  exposeHeaders: [
    'X-Request-ID',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset',
  ],
  maxAge: 86400, // 24 hours
  credentials: true,
});
