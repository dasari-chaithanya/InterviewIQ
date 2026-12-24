import Redis from 'ioredis';
import { logger } from '../../common/logger';
import { CACHE_TTL } from './cache.ttl';

export class CacheService {
  private redis: Redis;

  constructor() {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
      throw new Error('REDIS_URL environment variable is required');
    }
    
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false
    });

    this.redis.on('error', (err) => {
      logger.error('Redis Cache Connection Error', { error: err.message });
    });
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.redis.get(key);
      if (data) {
        logger.debug('Cache Hit', { key });
        return JSON.parse(data) as T;
      }
      logger.debug('Cache Miss', { key });
      return null;
    } catch (error: any) {
      logger.warn('Cache Get Error', { key, error: error.message });
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds: number = CACHE_TTL.DEFAULT): Promise<void> {
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error: any) {
      logger.warn('Cache Set Error', { key, error: error.message });
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.redis.del(key);
      logger.debug('Cache Invalidated', { key });
    } catch (error: any) {
      logger.warn('Cache Delete Error', { key, error: error.message });
    }
  }

  async invalidate(key: string): Promise<void> {
    return this.delete(key);
  }

  async invalidateByPrefix(prefix: string): Promise<void> {
    try {
      let cursor = '0';
      let deletedCount = 0;
      do {
        const result = await this.redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = result[0];
        const keys = result[1];
        if (keys.length > 0) {
          await this.redis.del(...keys);
          deletedCount += keys.length;
        }
      } while (cursor !== '0');
      
      logger.info('Cache Invalidated By Prefix', { prefix, deletedCount });
    } catch (error: any) {
      logger.warn('Cache Invalidate Prefix Error', { prefix, error: error.message });
    }
  }

  async getOrSet<T>(key: string, ttlSeconds: number, fetchFn: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached) return cached;

    const fresh = await fetchFn();
    await this.set(key, fresh, ttlSeconds);
    return fresh;
  }
}

export const cacheService = new CacheService();
