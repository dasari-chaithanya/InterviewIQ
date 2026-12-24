import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { QUEUES } from '../queue.constants';
import { InterviewQuestionJob } from '../jobs/interview-question.job';
import { InterviewService } from '../../../modules/interviews/interview.service';

export class InterviewQuestionWorker extends BaseWorker<InterviewQuestionJob> {
  private interviewService: InterviewService;

  constructor() {
    super(QUEUES.INTERVIEW_QUESTION, parseInt(process.env.QUEUE_CONCURRENCY || '2', 10));
    this.interviewService = new InterviewService();
  }

  protected async process(data: InterviewQuestionJob, job: Job): Promise<void> {
    const { sessionId } = data;
    await this.interviewService.executeBackgroundQuestionGeneration(sessionId);
  }
}
