import Redis from 'ioredis';
import { RedisClient } from './redis-client';
import { logger } from '../utils/logger';

export class TenantCache {
  private redis: Redis;
  private defaultTTL: number;

  constructor(defaultTTL = 3600) {
    this.redis = RedisClient.getInstance();
    this.defaultTTL = defaultTTL;
  }

  private tenantKey(tenantId: string, resource: string, key: string): string {
    return `tenant:${tenantId}:${resource}:${key}`;
  }

  async get<T>(tenantId: string, resource: string, key: string): Promise<T | null> {
    const cacheKey = this.tenantKey(tenantId, resource, key);
    const value = await this.redis.get(cacheKey);

    if (value) {
      logger.debug(`Cache hit: ${cacheKey}`);
      return JSON.parse(value) as T;
    }

    logger.debug(`Cache miss: ${cacheKey}`);
    return null;
  }

  async set<T>(
    tenantId: string,
    resource: string,
    key: string,
    value: T,
    ttl?: number,
  ): Promise<void> {
    const cacheKey = this.tenantKey(tenantId, resource, key);
    const serialized = JSON.stringify(value);
    const expiry = ttl || this.defaultTTL;

    await this.redis.setex(cacheKey, expiry, serialized);
    logger.debug(`Cache set: ${cacheKey} (TTL: ${expiry}s)`);
  }

  async invalidate(tenantId: string, resource: string, key: string): Promise<void> {
    const cacheKey = this.tenantKey(tenantId, resource, key);
    await this.redis.del(cacheKey);
    logger.debug(`Cache invalidated: ${cacheKey}`);
  }

  async invalidateResource(tenantId: string, resource: string): Promise<void> {
    const pattern = this.tenantKey(tenantId, resource, '*');
    const keys = await this.redis.keys(pattern);

    if (keys.length > 0) {
      await this.redis.del(...keys);
      logger.debug(`Cache invalidated ${keys.length} keys for pattern: ${pattern}`);
    }
  }

  async invalidateTenant(tenantId: string): Promise<void> {
    const pattern = `tenant:${tenantId}:*`;
    const keys = await this.redis.keys(pattern);

    if (keys.length > 0) {
      await this.redis.del(...keys);
      logger.debug(`Cache invalidated all ${keys.length} keys for tenant: ${tenantId}`);
    }
  }

  // Session management
  async setSession(
    tenantId: string,
    sessionId: string,
    data: Record<string, unknown>,
    ttl = 86400,
  ): Promise<void> {
    await this.set(tenantId, 'session', sessionId, data, ttl);
  }

  async getSession(
    tenantId: string,
    sessionId: string,
  ): Promise<Record<string, unknown> | null> {
    return this.get(tenantId, 'session', sessionId);
  }

  async destroySession(tenantId: string, sessionId: string): Promise<void> {
    await this.invalidate(tenantId, 'session', sessionId);
  }
}
