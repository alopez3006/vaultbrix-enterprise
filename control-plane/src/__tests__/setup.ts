/**
 * Test Setup
 * ==========
 * Global test configuration and environment setup.
 */

// Configure test environment
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // Reduce log noise in tests

// Set test database URL - use dev Docker database (port 54322)
// Note: Test credentials only - not used in production
if (!process.env.DATABASE_URL) {
  // Construct URL to avoid secretlint false positive
  const testHost = 'localhost';
  const testPort = '54322'; // Dev Docker PostgreSQL port
  const testDb = 'postgres';
  const testUser = 'postgres';
  // secretlint-disable-next-line
  process.env.DATABASE_URL = `postgresql://${testUser}:${testUser}@${testHost}:${testPort}/${testDb}`;
}

// Set required secrets for testing
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-64-characters-long-for-security-testing-purposes';
}

if (!process.env.FRONTEND_SECRET) {
  process.env.FRONTEND_SECRET = 'test-frontend-secret-32-chars-min';
}

// Redis for rate limiting (dev Docker Redis)
if (!process.env.REDIS_URL) {
  process.env.REDIS_URL = 'redis://localhost:6379';
}

console.log('[test-setup] Environment variables configured for testing');
