/**
 * Redis Client
 * ============
 * Provides Redis connection for rate limiting and caching.
 * Falls back gracefully if Redis is not available.
 */

import { env } from '../config/env';
import { logger } from './logger';

/**
 * Redis-like interface for rate limiting
 * Abstracts both Redis and in-memory implementations
 */
export interface RateLimitStore {
  /** Increment counter and return new value */
  incr(key: string): Promise<number>;
  /** Set expiry on a key */
  expire(key: string, seconds: number): Promise<void>;
  /** Get TTL of a key */
  ttl(key: string): Promise<number>;
  /** Get value */
  get(key: string): Promise<string | null>;
  /** Set value with optional expiry */
  set(key: string, value: string, exSeconds?: number): Promise<void>;
  /** Check if connected */
  isConnected(): boolean;
}

/**
 * In-memory rate limit store (fallback)
 */
class InMemoryStore implements RateLimitStore {
  private store = new Map<string, { value: number; expiresAt: number }>();
  private cleanupInterval: ReturnType<typeof setInterval>;

  constructor() {
    // Cleanup expired entries every minute
    this.cleanupInterval = setInterval(() => this.cleanup(), 60_000);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (record.expiresAt > 0 && now > record.expiresAt) {
        this.store.delete(key);
      }
    }
  }

  async incr(key: string): Promise<number> {
    const record = this.store.get(key);
    const now = Date.now();

    if (!record || (record.expiresAt > 0 && now > record.expiresAt)) {
      this.store.set(key, { value: 1, expiresAt: 0 });
      return 1;
    }

    record.value++;
    return record.value;
  }

  async expire(key: string, seconds: number): Promise<void> {
    const record = this.store.get(key);
    if (record) {
      record.expiresAt = Date.now() + seconds * 1000;
    }
  }

  async ttl(key: string): Promise<number> {
    const record = this.store.get(key);
    if (!record || record.expiresAt === 0) {
      return -1;
    }
    const remaining = Math.ceil((record.expiresAt - Date.now()) / 1000);
    return remaining > 0 ? remaining : -2;
  }

  async get(key: string): Promise<string | null> {
    const record = this.store.get(key);
    if (!record || (record.expiresAt > 0 && Date.now() > record.expiresAt)) {
      return null;
    }
    return String(record.value);
  }

  async set(key: string, value: string, exSeconds?: number): Promise<void> {
    this.store.set(key, {
      value: parseInt(value, 10) || 0,
      expiresAt: exSeconds ? Date.now() + exSeconds * 1000 : 0,
    });
  }

  isConnected(): boolean {
    return true; // Always "connected"
  }

  destroy(): void {
    clearInterval(this.cleanupInterval);
    this.store.clear();
  }
}

/**
 * Redis store implementation
 */
class RedisStore implements RateLimitStore {
  private client: any;
  private connected = false;

  constructor(redisUrl: string) {
    this.connect(redisUrl);
  }

  private async connect(redisUrl: string): Promise<void> {
    try {
      // Dynamic import to avoid bundling issues if Redis is not used
      const Redis = (await import('ioredis')).default;

      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        retryStrategy: (times: number) => {
          if (times > 3) {
            logger.error('Redis connection failed after 3 retries');
            return null; // Stop retrying
          }
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });

      this.client.on('connect', () => {
        this.connected = true;
        logger.info('Redis connected for rate limiting');
      });

      this.client.on('error', (err: Error) => {
        this.connected = false;
        logger.error({ err }, 'Redis connection error');
      });

      this.client.on('close', () => {
        this.connected = false;
        logger.warn('Redis connection closed');
      });

      await this.client.connect();
    } catch (error) {
      logger.error({ error }, 'Failed to initialize Redis client');
      this.connected = false;
    }
  }

  async incr(key: string): Promise<number> {
    if (!this.connected) throw new Error('Redis not connected');
    return this.client.incr(key);
  }

  async expire(key: string, seconds: number): Promise<void> {
    if (!this.connected) throw new Error('Redis not connected');
    await this.client.expire(key, seconds);
  }

  async ttl(key: string): Promise<number> {
    if (!this.connected) throw new Error('Redis not connected');
    return this.client.ttl(key);
  }

  async get(key: string): Promise<string | null> {
    if (!this.connected) throw new Error('Redis not connected');
    return this.client.get(key);
  }

  async set(key: string, value: string, exSeconds?: number): Promise<void> {
    if (!this.connected) throw new Error('Redis not connected');
    if (exSeconds) {
      await this.client.setex(key, exSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
    }
  }
}

/**
 * Hybrid store that uses Redis if available, falls back to in-memory
 */
class HybridStore implements RateLimitStore {
  private redis: RedisStore | null = null;
  private memory: InMemoryStore;
  private useRedis = false;

  constructor(redisUrl?: string) {
    this.memory = new InMemoryStore();

    if (redisUrl) {
      this.redis = new RedisStore(redisUrl);
      // Check connection status after a short delay
      setTimeout(() => {
        if (this.redis?.isConnected()) {
          this.useRedis = true;
          logger.info('Rate limiting using Redis');
        } else {
          logger.warn('Rate limiting falling back to in-memory (Redis unavailable)');
        }
      }, 1000);
    } else {
      logger.info('Rate limiting using in-memory store (REDIS_URL not configured)');
    }
  }

  private getStore(): RateLimitStore {
    if (this.useRedis && this.redis?.isConnected()) {
      return this.redis;
    }
    return this.memory;
  }

  async incr(key: string): Promise<number> {
    try {
      return await this.getStore().incr(key);
    } catch {
      // Fallback to memory on Redis error
      this.useRedis = false;
      return this.memory.incr(key);
    }
  }

  async expire(key: string, seconds: number): Promise<void> {
    try {
      await this.getStore().expire(key, seconds);
    } catch {
      this.useRedis = false;
      await this.memory.expire(key, seconds);
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.getStore().ttl(key);
    } catch {
      this.useRedis = false;
      return this.memory.ttl(key);
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.getStore().get(key);
    } catch {
      this.useRedis = false;
      return this.memory.get(key);
    }
  }

  async set(key: string, value: string, exSeconds?: number): Promise<void> {
    try {
      await this.getStore().set(key, value, exSeconds);
    } catch {
      this.useRedis = false;
      await this.memory.set(key, value, exSeconds);
    }
  }

  isConnected(): boolean {
    return this.useRedis ? (this.redis?.isConnected() ?? false) : true;
  }

  isUsingRedis(): boolean {
    return this.useRedis;
  }
}

// Create singleton instance
let rateLimitStore: HybridStore | null = null;

/**
 * Get the rate limit store instance
 * Uses Redis if REDIS_URL is configured, otherwise in-memory
 */
export function getRateLimitStore(): RateLimitStore {
  if (!rateLimitStore) {
    rateLimitStore = new HybridStore(env.REDIS_URL);
  }
  return rateLimitStore;
}

/**
 * Check if rate limiting is using Redis
 */
export function isUsingRedis(): boolean {
  return rateLimitStore?.isUsingRedis() ?? false;
}
