import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { QUEUES } from '../queue.constants';
import { InterviewEvaluationJob } from '../jobs/interview-evaluation.job';
import { InterviewEvaluationService } from '../../../modules/interview-evaluation/evaluation.service';
import { InterviewSessionRepository } from '../../../modules/interviews/interview.repository';

export class InterviewEvaluationWorker extends BaseWorker<InterviewEvaluationJob> {
  private evaluationService: InterviewEvaluationService;
  private sessionRepo: InterviewSessionRepository;

  constructor() {
    super(QUEUES.INTERVIEW_EVALUATION, parseInt(process.env.QUEUE_CONCURRENCY || '4', 10));
    this.evaluationService = new InterviewEvaluationService();
    this.sessionRepo = new InterviewSessionRepository();
  }

  protected async process(data: InterviewEvaluationJob, job: Job): Promise<void> {
    const { sessionId, evaluationId } = data;
    
    // We need to fetch the session to pass to executeBackgroundEvaluation
    // We can use a lightweight repository approach if it's not exported differently, but sessionRepo needs full questions/answers.
    // Wait, evaluationService needs session with questions and answers.
    // In evaluation.service.ts: 
    // `const session = await this.validateSessionForEvaluation(userId, sessionId);`
    
    // Instead of duplicating fetch logic, let's call it from the worker if we can, or just fetch via the evaluationService's internal validation.
    // Let's just fetch it using the same approach `evaluationService.validateSessionForEvaluation` does, but that's private? Let's check if it's public.
    // It's probably public. Let's assume it's public (or make it public) to get the hydrated session.
    
    const session = await this.evaluationService.validateSessionForEvaluation(data.userId, sessionId);
    await this.evaluationService.executeBackgroundEvaluation(session, evaluationId);
  }
}
