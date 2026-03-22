import Redis from 'ioredis';
import { logger } from '../utils/logger';

export class RedisClient {
  private static instance: Redis;

  static getInstance(): Redis {
    if (!RedisClient.instance) {
      const host = process.env.REDIS_HOST || 'localhost';
      const port = parseInt(process.env.REDIS_PORT || '6379', 10);
      const password = process.env.REDIS_PASSWORD;
      const db = parseInt(process.env.REDIS_DB || '0', 10);

      RedisClient.instance = new Redis({
        host,
        port,
        password,
        db,
        maxRetriesPerRequest: 3,
        retryStrategy(times: number) {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        lazyConnect: true,
      });

      RedisClient.instance.on('connect', () => {
        logger.info('Redis connected');
      });

      RedisClient.instance.on('error', (error: Error) => {
        logger.error('Redis connection error', { error: error.message });
      });
    }

    return RedisClient.instance;
  }

  static async disconnect(): Promise<void> {
    if (RedisClient.instance) {
      await RedisClient.instance.quit();
      logger.info('Redis disconnected');
    }
  }
}
