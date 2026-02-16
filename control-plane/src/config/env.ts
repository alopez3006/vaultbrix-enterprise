import { z } from 'zod';

/**
 * Environment variable validation schema
 * Validates all required config on startup to fail fast
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('4100'),

  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  // Redis (for rate limiting - optional, falls back to in-memory)
  REDIS_URL: z.string().optional(),

  // JWT Authentication
  JWT_SECRET: z.string().min(64, 'JWT_SECRET must be at least 64 characters'),
  JWT_ISSUER: z.string().default('vaultbrix'),
  JWT_AUDIENCE: z.string().default('vaultbrix-api'),
  JWT_EXPIRY: z.string().default('1h'),

  // Service-to-service API keys (comma-separated)
  SERVICE_API_KEYS: z.string().optional(),

  // Stripe (optional for billing)
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // Sentry (optional for error tracking)
  SENTRY_DSN: z.string().url().optional(),

  // Snipara (optional for AI context)
  SNIPARA_API_KEY: z.string().optional(),
  SNIPARA_PROJECT_SLUG: z.string().optional(),

  // Migration encryption (optional - for encrypting connection strings)
  MIGRATION_ENCRYPTION_KEY: z.string().length(64, 'Must be 32 bytes hex (64 chars)').optional(),

  // Logging
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),

  // CORS
  CORS_ORIGINS: z.string().optional(), // Comma-separated allowed origins

  // Frontend secret for token exchange (shared between frontend and control-plane)
  // SECURITY: Required in production with no default
  FRONTEND_SECRET: z.string().min(32).optional(),

  // Internal API key for infrastructure endpoints (Caddy TLS validation, etc.)
  // SECURITY: Required in production with no default
  INTERNAL_API_KEY: z.string().min(32).optional(),
});

/**
 * Parse and validate environment variables
 * Will throw on invalid config - fail fast on startup
 */
function parseEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('Environment validation failed:');
    result.error.errors.forEach((err) => {
      console.error(`  - ${err.path.join('.')}: ${err.message}`);
    });

    // In development, provide helpful defaults warning
    if (process.env.NODE_ENV !== 'production') {
      console.warn('\nFor development, you can set these in .env file');
      console.warn('Generate JWT_SECRET with: openssl rand -base64 64\n');
    }

    throw new Error('Invalid environment configuration');
  }

  const env = result.data;

  // ==========================================================================
  // SECURITY: Enforce critical secrets in production
  // These have no defaults to prevent accidental use of weak/known values
  // ==========================================================================
  if (env.NODE_ENV === 'production') {
    const missingSecrets: string[] = [];

    if (!env.FRONTEND_SECRET) {
      missingSecrets.push('FRONTEND_SECRET');
    }
    if (!env.INTERNAL_API_KEY) {
      missingSecrets.push('INTERNAL_API_KEY');
    }

    // Also check for known weak patterns that might indicate copy-paste from docs
    const weakPatterns = ['dev-', 'test-', 'example-', 'change-in-production'];
    const weakSecrets: string[] = [];

    if (env.FRONTEND_SECRET && weakPatterns.some(p => env.FRONTEND_SECRET!.toLowerCase().includes(p))) {
      weakSecrets.push('FRONTEND_SECRET');
    }
    if (env.INTERNAL_API_KEY && weakPatterns.some(p => env.INTERNAL_API_KEY!.toLowerCase().includes(p))) {
      weakSecrets.push('INTERNAL_API_KEY');
    }

    if (missingSecrets.length > 0) {
      console.error('SECURITY ERROR: Missing required secrets in production:');
      missingSecrets.forEach(s => console.error(`  - ${s}`));
      console.error('\nGenerate secrets with: openssl rand -hex 32');
      throw new Error('Missing required secrets for production');
    }

    if (weakSecrets.length > 0) {
      console.error('SECURITY ERROR: Weak/default secrets detected in production:');
      weakSecrets.forEach(s => console.error(`  - ${s}`));
      console.error('\nThese appear to be development values. Generate new secrets with: openssl rand -hex 32');
      throw new Error('Weak secrets detected in production');
    }
  }

  // For development, provide defaults (but warn)
  if (env.NODE_ENV !== 'production') {
    if (!env.FRONTEND_SECRET) {
      console.warn('FRONTEND_SECRET not set - using development default');
      (env as any).FRONTEND_SECRET = 'dev-frontend-secret-change-in-production';
    }
    if (!env.INTERNAL_API_KEY) {
      console.warn('INTERNAL_API_KEY not set - using development default');
      (env as any).INTERNAL_API_KEY = 'dev-internal-key-change-in-production';
    }
  }

  return env;
}

// Export validated environment
export const env = parseEnv();

// Helper to get service API keys as array
export function getServiceApiKeys(): string[] {
  if (!env.SERVICE_API_KEYS) return [];
  return env.SERVICE_API_KEYS.split(',').map((k) => k.trim()).filter(Boolean);
}

// Helper to get CORS origins as array
export function getCorsOrigins(): string[] {
  if (!env.CORS_ORIGINS) return [];
  return env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
}

// Type export for use in other modules
export type Env = typeof env;
