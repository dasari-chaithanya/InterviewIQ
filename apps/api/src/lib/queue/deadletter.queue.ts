import { Job } from 'bullmq';
import { logger } from '../../common/logger';

export class DeadLetterQueue {
  static handleFailedJob(job: Job, err: Error) {
    const isDeadLetter = job.attemptsMade >= (job.opts.attempts || 1);
    
    if (isDeadLetter) {
      logger.error('Dead Letter', {
        queue: job.queueName,
        jobId: job.id,
        name: job.name,
        failureReason: err.message,
        retryCount: job.attemptsMade,
        payloadSummary: JSON.stringify(job.data).substring(0, 500)
      });
    } else {
      logger.warn('Retry', {
        queue: job.queueName,
        jobId: job.id,
        name: job.name,
        error: err.message,
        attempt: job.attemptsMade
      });
    }
  }
}
