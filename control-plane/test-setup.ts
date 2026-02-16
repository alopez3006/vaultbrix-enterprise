/**
 * Test Setup - Preload file for bun test
 * Sets required environment variables before any test files are imported.
 * This ensures modules that validate env vars at load time don't fail.
 */

// Set test environment variables BEFORE any modules are imported
process.env.NODE_ENV = 'test';

// Use dev Docker database (port 54322) - matches docker-compose.dev.yml
// secretlint-disable-next-line
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:54322/postgres';

process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-64-characters-long-for-security-purposes-in-ci';
process.env.JWT_ISSUER = 'vaultbrix-test';
process.env.JWT_AUDIENCE = 'vaultbrix-api-test';
process.env.JWT_EXPIRY = '1h';
process.env.SERVICE_API_KEYS = 'test-api-key-1,test-api-key-2';
process.env.FRONTEND_SECRET = 'test-frontend-secret-32-chars-min';

// Redis for rate limiting (use local dev Redis from docker-compose.dev.yml)
process.env.REDIS_URL = 'redis://localhost:6379';

console.log('[test-setup] Environment variables configured for testing');
