import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { logger } from '../../../common/logger';
import { DeadLetterQueue } from '../deadletter.queue';
import { QueueMetrics } from '../queue.metrics';

export abstract class BaseWorker<T> {
  protected worker: Worker;
  
  constructor(
    protected queueName: string,
    protected concurrency: number = 1
  ) {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) throw new Error('REDIS_URL required for worker');
    
    const connection = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false
    });

    this.worker = new Worker(
      this.queueName,
      async (job: Job) => {
        return this.process(job.data as T, job);
      },
      {
        connection,
        concurrency: this.concurrency,
        skipConfigCheck: true
      } as any
    );

    this.worker.on('completed', (job) => {
      QueueMetrics.recordJobMetrics(job);
    });

    this.worker.on('failed', (job, err) => {
      if (job) {
        DeadLetterQueue.handleFailedJob(job, err);
      } else {
        logger.error('Worker failed', { queue: this.queueName, error: err.message });
      }
    });
    
    this.worker.on('error', (err) => {
      logger.error('Worker error', { queue: this.queueName, error: err.message });
    });
  }

  protected abstract process(data: T, job: Job): Promise<void>;

  async close() {
    await this.worker.close();
  }
}
