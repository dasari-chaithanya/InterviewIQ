import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { QUEUES } from '../queue.constants';
import { ReviewJob } from '../jobs/review.job';
import { CodeReviewService } from '../../../modules/coding-review/review.service';
import { CodeSubmissionRepository } from '../../../modules/coding-submission/submission.repository';
import { AppError } from '../../../common/errors/AppError';

export class ReviewWorker extends BaseWorker<ReviewJob> {
  private reviewService: CodeReviewService;
  private submissionRepo: CodeSubmissionRepository;

  constructor() {
    super(QUEUES.CODE_REVIEW, parseInt(process.env.QUEUE_CONCURRENCY || '4', 10));
    this.reviewService = new CodeReviewService();
    this.submissionRepo = new CodeSubmissionRepository();
  }

  protected async process(data: ReviewJob, job: Job): Promise<void> {
    const { submissionId } = data;
    
    // Fetch submission
    const submission = await this.submissionRepo.findById(submissionId);
    if (!submission) throw new AppError('Submission not found', 404);

    await this.reviewService.executeBackgroundReview(submissionId, {
      problemTitle: submission.problem.title,
      problemDescription: submission.problem.description,
      language: submission.language,
      sourceCode: submission.sourceCode,
      status: submission.status,
      passedTests: submission.passedTests ?? 0,
      totalTests: submission.totalTests ?? 0,
    });
  }
}
