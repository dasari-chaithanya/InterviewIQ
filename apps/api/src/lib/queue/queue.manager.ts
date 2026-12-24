import { Queue, QueueEvents } from 'bullmq';
import Redis from 'ioredis';
import { logger } from '../../common/logger';
import { RetryPolicy } from './retry.policy';

export class QueueManager {
  private redisConnection: Redis;
  private queues: Map<string, Queue> = new Map();
  private queueEvents: Map<string, QueueEvents> = new Map();

  private static instance: QueueManager;

  private constructor() {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
      throw new Error('REDIS_URL environment variable is required');
    }
    this.redisConnection = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false
    });
  }

  public static getInstance(): QueueManager {
    if (!QueueManager.instance) {
      QueueManager.instance = new QueueManager();
    }
    return QueueManager.instance;
  }

  getRedisStatus(): string {
    return this.redisConnection.status;
  }

  async getQueueMetrics(): Promise<any> {
    const metrics: any = {};
    for (const [name, queue] of this.queues.entries()) {
      metrics[name] = await queue.getJobCounts();
    }
    return metrics;
  }

  getQueue(name: string): Queue {
    if (!this.queues.has(name)) {
      const queue = new Queue(name, { connection: this.redisConnection, skipConfigCheck: true } as any);
      this.queues.set(name, queue);
      
      const events = new QueueEvents(name, { connection: this.redisConnection });
      
      events.on('waiting', ({ jobId }) => logger.debug('Job Queued', { queue: name, jobId }));
      events.on('active', ({ jobId }) => logger.debug('Job Started', { queue: name, jobId }));
      events.on('completed', ({ jobId }) => logger.debug('Job Completed', { queue: name, jobId }));
      events.on('failed', ({ jobId, failedReason }) => logger.error('Job Failed', { queue: name, jobId, error: failedReason }));
      events.on('stalled', ({ jobId }) => logger.warn('Job Stalled', { queue: name, jobId }));
      events.on('drained', () => logger.debug('Queue Drained', { queue: name }));

      this.queueEvents.set(name, events);
    }
    return this.queues.get(name)!;
  }

  async enqueue(queueName: string, jobName: string, payload: any, opts: any = {}) {
    const queue = this.getQueue(queueName);
    
    return queue.add(jobName, payload, {
      attempts: RetryPolicy.attempts,
      backoff: RetryPolicy.backoff,
      removeOnComplete: true,
      removeOnFail: false,
      ...opts
    });
  }

  async closeAll() {
    for (const events of this.queueEvents.values()) {
      await events.close();
    }
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    this.redisConnection.disconnect();
  }
}

export const queueManager = QueueManager.getInstance();
