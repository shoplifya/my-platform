import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types';
import { RedisClient } from '../redis/redis-client';
import { logger } from '../utils/logger';

interface RateLimitConfig {
  windowMs: number;     // Time window in milliseconds
  maxRequests: number;  // Max requests per window
  keyPrefix?: string;   // Custom key prefix
  skipPaths?: string[]; // Paths to skip rate limiting
}

/**
 * Rate limiting middleware with per-tenant and per-IP support.
 * Uses Redis sliding window counter.
 */
export function rateLimitMiddleware(config: RateLimitConfig) {
  const {
    windowMs = 60000,
    maxRequests = 100,
    keyPrefix = 'ratelimit',
    skipPaths = [],
  } = config;

  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    if (skipPaths.some((path) => req.path.startsWith(path))) {
      next();
      return;
    }

    try {
      const redis = RedisClient.getInstance();

      // Build rate limit key: prefer tenant-based, fall back to IP
      const tenantId = req.tenant?.tenantId;
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const identifier = tenantId ? `tenant:${tenantId}` : `ip:${ip}`;
      const key = `${keyPrefix}:${identifier}`;

      const windowStart = Math.floor(Date.now() / windowMs);
      const windowKey = `${key}:${windowStart}`;

      // Increment counter
      const current = await redis.incr(windowKey);

      // Set expiry on first request in window
      if (current === 1) {
        await redis.pexpire(windowKey, windowMs);
      }

      // Set rate limit headers
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - current));
      res.setHeader('X-RateLimit-Reset', (windowStart + 1) * windowMs);

      if (current > maxRequests) {
        logger.warn('Rate limit exceeded', { identifier, current, maxRequests });

        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please try again later.',
            details: {
              retryAfter: Math.ceil(windowMs / 1000),
            },
          },
        });
        return;
      }

      next();
    } catch (error) {
      // On Redis failure, allow the request (fail open)
      logger.error('Rate limit middleware error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      next();
    }
  };
}
