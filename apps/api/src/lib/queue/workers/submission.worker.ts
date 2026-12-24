import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { env } from '../../../config/env';
import { QUEUES } from '../queue.constants';
import { SubmissionJob } from '../jobs/submission.job';
import { CodeSubmissionService } from '../../../modules/coding-submission/submission.service';
import { CodeSubmissionRepository } from '../../../modules/coding-submission/submission.repository';
import { AppError } from '../../../common/errors/AppError';

export class SubmissionWorker extends BaseWorker<SubmissionJob> {
  private submissionService: CodeSubmissionService;
  private repo: CodeSubmissionRepository;

  constructor() {
    super(QUEUES.SUBMISSION, env.CODE_RUNNER_CONCURRENCY);
    this.submissionService = new CodeSubmissionService();
    this.repo = new CodeSubmissionRepository();
  }

  protected async process(data: SubmissionJob, job: Job): Promise<void> {
    const { submissionId, userId } = data;
    
    // Fetch submission
    const submission = await this.repo.findById(submissionId);
    if (!submission) throw new AppError('Submission not found', 404);

    await this.submissionService.executeBackgroundSubmission(
      submissionId,
      submission.problemId,
      submission.language,
      submission.sourceCode
    );
  }
}
