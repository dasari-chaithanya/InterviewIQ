import { CodeSubmissionRepository } from './submission.repository';
import { CodingWorkspaceRepository } from '../coding-workspace/workspace.repository';
import { AppError } from '../../common/errors/AppError';
import { judge } from '../../lib/execution/judge';
import { assertRunnable } from '../../lib/execution/docker.sandbox';
import { TestCase } from '../coding/problem.specs';
import { CodingProblemRepository } from '../coding/problem.repository';
import { summariseSubmission } from './submission.summary';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { ProgrammingLanguage, SubmissionStatus, Prisma } from '@prisma/client';

export class CodeSubmissionService {
  private repo: CodeSubmissionRepository;
  private workspaceRepo: CodingWorkspaceRepository;
  private problemRepo: CodingProblemRepository;

  constructor() {
    this.repo = new CodeSubmissionRepository();
    this.workspaceRepo = new CodingWorkspaceRepository();
    this.problemRepo = new CodingProblemRepository();
  }

  async submitCode(userId: string, workspaceId: string, language: ProgrammingLanguage, sourceCode: string) {
    assertRunnable(language);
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

      const problem = await this.problemRepo.getProblemById(problemId);
      if (!problem) throw new AppError('Problem not found', 404);

      const testCases = problem.testCases as unknown as TestCase[];
      const judged = await judge(problem.slug, language, sourceCode, testCases);
      const result = summariseSubmission(judged, testCases);

      const submission = await this.repo.findById(submissionId);
      if (!submission) throw new AppError('Submission not found', 404);

      // The problem is marked solved first, so a page that sees the result also sees the progress.
      if (result.status === SubmissionStatus.ACCEPTED) {
        await this.workspaceRepo.updateWorkspace(submission.workspaceId, { isCompleted: true });
      }
      await this.repo.update(submissionId, {
        score: result.score,
        passedTests: result.passedTests,
        totalTests: result.totalTests,
        compileOutput: result.compileOutput,
        stderr: result.stderr,
        executionTimeMs: result.executionTimeMs,
        memoryKb: result.memoryKb,
        status: result.status,
        hiddenResults: result.hiddenResults as unknown as Prisma.InputJsonValue
      });
      await QueueFactory.analytics().add('rebuild', { userId: submission.workspace.userId });

    } catch (error) {
      await this.repo.update(submissionId, {
        status: SubmissionStatus.FAILED,
        stderr: error instanceof AppError ? error.message : 'The code could not be judged.'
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
