import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { env } from '../../../config/env';
import { QUEUES } from '../queue.constants';
import { ExecutionJob } from '../jobs/execution.job';
import { CodeExecutionService } from '../../../modules/coding-execution/execution.service';
import { CodeExecutionRepository } from '../../../modules/coding-execution/execution.repository';
import { CodingProblemRepository } from '../../../modules/coding/problem.repository';
import { TestCase } from '../../../modules/coding/problem.specs';
import { AppError } from '../../../common/errors/AppError';

export class ExecutionWorker extends BaseWorker<ExecutionJob> {
  private executionService: CodeExecutionService;
  private repo: CodeExecutionRepository;
  private problemRepo: CodingProblemRepository;

  constructor() {
    super(QUEUES.CODE_EXECUTION, env.CODE_RUNNER_CONCURRENCY);
    this.executionService = new CodeExecutionService();
    this.repo = new CodeExecutionRepository();
    this.problemRepo = new CodingProblemRepository();
  }

  protected async process(data: ExecutionJob, job: Job): Promise<void> {
    const { executionId, workspaceId } = data;
    
    // Fetch execution record to get context
    const execution = await this.repo.findById(executionId);
    if (!execution) throw new AppError('Execution not found', 404);

    const problem = await this.problemRepo.getProblemById(execution.workspace.problemId);
    if (!problem) throw new AppError('Problem not found', 404);

    await this.executionService.executeBackgroundExecution(
      executionId,
      problem.slug,
      execution.language,
      execution.sourceCode,
      problem.testCases as unknown as TestCase[]
    );
  }
}
