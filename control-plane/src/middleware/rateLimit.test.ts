import { describe, test, expect, beforeEach } from 'bun:test';
import { Hono } from 'hono';
import { rateLimit } from './rateLimit';

describe('Rate Limit Middleware', () => {
  let app: Hono;

  beforeEach(() => {
    app = new Hono();
  });

  test('allows requests under the limit', async () => {
    const limiter = rateLimit({ windowMs: 60000, max: 5 });
    app.use('*', limiter);
    app.get('/test', (c) => c.json({ ok: true }));

    // Make 5 requests (all should succeed)
    for (let i = 0; i < 5; i++) {
      const res = await app.request('/test', {
        headers: { 'X-Forwarded-For': '192.168.1.1' },
      });
      expect(res.status).toBe(200);
    }
  });

  test('blocks requests over the limit', async () => {
    const limiter = rateLimit({ windowMs: 60000, max: 3 });
    app.use('*', limiter);
    app.get('/test', (c) => c.json({ ok: true }));

    // Make 3 requests (should succeed)
    for (let i = 0; i < 3; i++) {
      const res = await app.request('/test', {
        headers: { 'X-Forwarded-For': '192.168.1.2' },
      });
      expect(res.status).toBe(200);
    }

    // 4th request should be rate limited
    const res = await app.request('/test', {
      headers: { 'X-Forwarded-For': '192.168.1.2' },
    });
    expect(res.status).toBe(429);

    const body = await res.json();
    expect(body.error).toContain('Too many requests');
    expect(body.retry_after).toBeGreaterThan(0);
  });

  test('includes rate limit headers', async () => {
    const limiter = rateLimit({ windowMs: 60000, max: 10 });
    app.use('*', limiter);
    app.get('/test', (c) => c.json({ ok: true }));

    const res = await app.request('/test', {
      headers: { 'X-Forwarded-For': '192.168.1.3' },
    });

    expect(res.headers.get('X-RateLimit-Limit')).toBe('10');
    expect(res.headers.get('X-RateLimit-Remaining')).toBe('9');
    expect(res.headers.get('X-RateLimit-Reset')).toBeTruthy();
  });

  test('uses custom key generator', async () => {
    const limiter = rateLimit({
      windowMs: 60000,
      max: 2,
      keyGenerator: (c) => c.req.header('X-Custom-Key') || 'default',
    });
    app.use('*', limiter);
    app.get('/test', (c) => c.json({ ok: true }));

    // Different keys should have separate limits
    const res1 = await app.request('/test', {
      headers: { 'X-Custom-Key': 'user-a' },
    });
    expect(res1.status).toBe(200);

    const res2 = await app.request('/test', {
      headers: { 'X-Custom-Key': 'user-a' },
    });
    expect(res2.status).toBe(200);

    // user-a is now at limit
    const res3 = await app.request('/test', {
      headers: { 'X-Custom-Key': 'user-a' },
    });
    expect(res3.status).toBe(429);

    // user-b should still work
    const res4 = await app.request('/test', {
      headers: { 'X-Custom-Key': 'user-b' },
    });
    expect(res4.status).toBe(200);
  });

  test('skip function bypasses rate limiting', async () => {
    const limiter = rateLimit({
      windowMs: 60000,
      max: 1,
      skip: (c) => c.req.header('X-Skip-RateLimit') === 'true',
    });
    app.use('*', limiter);
    app.get('/test', (c) => c.json({ ok: true }));

    // First request uses up the limit
    const res1 = await app.request('/test', {
      headers: { 'X-Forwarded-For': '192.168.1.4' },
    });
    expect(res1.status).toBe(200);

    // Second request would be rate limited
    const res2 = await app.request('/test', {
      headers: { 'X-Forwarded-For': '192.168.1.4' },
    });
    expect(res2.status).toBe(429);

    // But skip flag bypasses it
    const res3 = await app.request('/test', {
      headers: {
        'X-Forwarded-For': '192.168.1.4',
        'X-Skip-RateLimit': 'true',
      },
    });
    expect(res3.status).toBe(200);
  });

  test('includes Retry-After header when rate limited', async () => {
    const limiter = rateLimit({ windowMs: 60000, max: 1 });
    app.use('*', limiter);
    app.get('/test', (c) => c.json({ ok: true }));

    // Use up the limit
    await app.request('/test', {
      headers: { 'X-Forwarded-For': '192.168.1.5' },
    });

    // Get rate limited
    const res = await app.request('/test', {
      headers: { 'X-Forwarded-For': '192.168.1.5' },
    });

    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBeTruthy();
    const retryAfter = parseInt(res.headers.get('Retry-After') || '0', 10);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
  });
});
