import { ResumeWorker } from './workers/resume.worker';
import { InterviewQuestionWorker } from './workers/interview-question.worker';
import { InterviewEvaluationWorker } from './workers/interview-evaluation.worker';
import { ExecutionWorker } from './workers/execution.worker';
import { SubmissionWorker } from './workers/submission.worker';
import { ReviewWorker } from './workers/review.worker';
import { AnalyticsWorker } from './workers/analytics.worker';
import { logger } from '../../common/logger';

export class WorkerManager {
  private workers: any[] = [];

  startAll() {
    logger.info('Starting Queue Workers...');
    this.workers.push(new ResumeWorker());
    this.workers.push(new InterviewQuestionWorker());
    this.workers.push(new InterviewEvaluationWorker());
    this.workers.push(new ExecutionWorker());
    this.workers.push(new SubmissionWorker());
    this.workers.push(new ReviewWorker());
    this.workers.push(new AnalyticsWorker());
  }

  async closeAll() {
    logger.info('Closing Queue Workers gracefully...');
    for (const worker of this.workers) {
      await worker.close();
    }
  }
}

export const workerManager = new WorkerManager();
