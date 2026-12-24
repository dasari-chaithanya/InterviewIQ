import { CodeSubmissionRepository } from './submission.repository';
import { CodingWorkspaceRepository } from '../coding-workspace/workspace.repository';
import { AppError } from '../../common/errors/AppError';
import { SubmissionProvider } from './submission.provider';
import { ExecutionProviderFactory } from '../../lib/execution/provider.factory';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { ProgrammingLanguage, SubmissionStatus, Prisma } from '@prisma/client';

export class CodeSubmissionService {
  private repo: CodeSubmissionRepository;
  private workspaceRepo: CodingWorkspaceRepository;
  private provider: SubmissionProvider;

  constructor() {
    this.repo = new CodeSubmissionRepository();
    this.workspaceRepo = new CodingWorkspaceRepository();
    
    // Switched to factory
    this.provider = ExecutionProviderFactory.submission();
  }

  async submitCode(userId: string, workspaceId: string, language: ProgrammingLanguage, sourceCode: string) {
    const workspace = await this.workspaceRepo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    // 1. Create submission record immediately (QUEUED)
    const submission = await this.repo.create(workspaceId, workspace.problemId, language, sourceCode);

    // 2. Enqueue the actual submission to process in background
    await QueueFactory.submission().add('submit', {
      userId,
      submissionId: submission.id
    });

    // 3. Return accepted to client
    return submission;
  }

  async executeBackgroundSubmission(
    submissionId: string, 
    problemId: string,
    language: ProgrammingLanguage, 
    sourceCode: string
  ) {
    try {
      // Mark as running
      await this.repo.update(submissionId, { status: SubmissionStatus.RUNNING });

      // Assuming 20 hidden test cases for all problems for now
      const totalHiddenTests = 20;

      // Run via Provider
      const result = await this.provider.submit(problemId, language, sourceCode, totalHiddenTests);

      // Update with result
      await this.repo.update(submissionId, {
        score: result.score,
        passedTests: result.passedTests,
        totalTests: result.totalTests,
        compileOutput: result.compileOutput,
        stdout: result.stdout,
        stderr: result.stderr,
        executionTimeMs: result.executionTimeMs,
        memoryKb: result.memoryKb,
        status: result.status,
        hiddenResults: result.hiddenResults as unknown as Prisma.InputJsonValue
      });

      // Update workspace completion status if accepted
      if (result.status === SubmissionStatus.ACCEPTED) {
        const submission = await this.repo.findById(submissionId);
        if (submission) {
          await this.workspaceRepo.updateWorkspace(submission.workspaceId, { isCompleted: true });
          // Trigger analytics rebuild
          await QueueFactory.analytics().add('rebuild', { userId: submission.workspace.userId });
        }
      }

    } catch (error) {
      await this.repo.update(submissionId, {
        status: SubmissionStatus.FAILED,
        stderr: error instanceof Error ? error.message : 'Unknown submission error'
      });
      throw error;
    }
  }

  async getSubmission(userId: string, submissionId: string) {
    const submission = await this.repo.findById(submissionId);
    if (!submission) throw new AppError('Submission not found', 404);
    if (submission.workspace.userId !== userId) throw new AppError('Forbidden', 403);

    return submission;
  }

  async getSubmissionHistoryByWorkspace(userId: string, workspaceId: string, page: number, limit: number) {
    const workspace = await this.workspaceRepo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    return this.repo.findByWorkspace(workspaceId, page, limit);
  }

  async getSubmissionHistoryByProblem(userId: string, problemId: string, page: number, limit: number) {
    return this.repo.findByProblem(userId, problemId, page, limit);
  }

  async deleteSubmission(userId: string, submissionId: string) {
    const submission = await this.repo.findById(submissionId);
    if (!submission) throw new AppError('Submission not found', 404);
    if (submission.workspace.userId !== userId) throw new AppError('Forbidden', 403);

    await this.repo.delete(submissionId);
    return { success: true };
  }
}
