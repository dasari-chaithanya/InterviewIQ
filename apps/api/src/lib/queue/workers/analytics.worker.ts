import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { QUEUES } from '../queue.constants';
import { AnalyticsJob } from '../jobs/analytics.job';
import { CodingAnalyticsService } from '../../../modules/coding-analytics/analytics.service';
import { InterviewAnalyticsService } from '../../../modules/interview-analytics/analytics.service';

export class AnalyticsWorker extends BaseWorker<AnalyticsJob> {
  private codingAnalyticsService: CodingAnalyticsService;
  private interviewAnalyticsService: InterviewAnalyticsService;

  constructor() {
    super(QUEUES.ANALYTICS, parseInt(process.env.QUEUE_CONCURRENCY || '2', 10));
    this.codingAnalyticsService = new CodingAnalyticsService();
    this.interviewAnalyticsService = new InterviewAnalyticsService();
  }

  protected async process(data: AnalyticsJob, job: Job): Promise<void> {
    const { userId } = data;
    
    await Promise.all([
      this.codingAnalyticsService.rebuildAnalyticsCache(userId),
      this.interviewAnalyticsService.rebuildAnalyticsCache(userId)
    ]);
  }
}
