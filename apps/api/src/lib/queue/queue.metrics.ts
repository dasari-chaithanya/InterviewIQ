import { Job, Queue } from 'bullmq';
import { logger } from '../../common/logger';

export class QueueMetrics {
  static async collect(queue: Queue) {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount()
    ]);

    logger.info('Queue Metrics', {
      queue: queue.name,
      metrics: {
        waiting,
        active,
        completed,
        failed,
        delayed
      }
    });
  }

  static recordJobMetrics(job: Job) {
    const processingTime = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : null;
    const waitTime = job.processedOn && job.timestamp ? job.processedOn - job.timestamp : null;

    logger.info('Job Completed', {
      queue: job.queueName,
      jobId: job.id,
      name: job.name,
      processingTimeMs: processingTime,
      waitTimeMs: waitTime,
      attemptsMade: job.attemptsMade
    });
  }
}
