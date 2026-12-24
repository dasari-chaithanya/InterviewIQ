import { CodeExecutionRepository } from './execution.repository';
import { CodingWorkspaceRepository } from '../coding-workspace/workspace.repository';
import { CodingProblemRepository } from '../coding/problem.repository';
import { AppError } from '../../common/errors/AppError';
import { judge, JudgeResult } from '../../lib/execution/judge';
import { assertRunnable } from '../../lib/execution/docker.sandbox';
import { TestCase } from '../coding/problem.specs';
import { SampleResult } from './types';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { ProgrammingLanguage, ExecutionStatus, Prisma } from '@prisma/client';

export class CodeExecutionService {
  private repo: CodeExecutionRepository;
  private workspaceRepo: CodingWorkspaceRepository;
  private problemRepo: CodingProblemRepository;

  constructor() {
    this.repo = new CodeExecutionRepository();
    this.workspaceRepo = new CodingWorkspaceRepository();
    this.problemRepo = new CodingProblemRepository();
  }

  async runCode(userId: string, workspaceId: string, language: ProgrammingLanguage, sourceCode: string) {
    assertRunnable(language);
    const workspace = await this.workspaceRepo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    const problem = await this.problemRepo.getProblemById(workspace.problemId);
    if (!problem) throw new AppError('Problem not found', 404);

    // 1. Create execution record immediately (QUEUED)
    const execution = await this.repo.create(workspaceId, language, sourceCode);

    // 2. Enqueue the actual execution to process in background
    await QueueFactory.execution().add('execute', {
      userId,
      workspaceId,
      executionId: execution.id
    });

    // 3. Return accepted to client
    return execution;
  }

  /** Runs the code on the sample cases that the user can see. */
  async executeBackgroundExecution(
    executionId: string,
    problemSlug: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    testCases: TestCase[]
  ) {
    try {
      await this.repo.update(executionId, { status: ExecutionStatus.RUNNING });

      const samples = testCases.filter((testCase) => !testCase.isHidden);
      const result = await judge(problemSlug, language, sourceCode, samples);

      await this.repo.update(executionId, {
        stdout: result.stdout,
        stderr: result.loadError ?? result.stderr,
        compileOutput: result.compileOutput,
        executionTimeMs: result.executionTimeMs,
        memoryKb: result.memoryKb,
        exitCode: result.exitCode,
        status: executionStatus(result),
        sampleResults: sampleResults(result, samples) as unknown as Prisma.InputJsonValue
      });
    } catch (error) {
      await this.repo.update(executionId, {
        status: ExecutionStatus.FAILED,
        stderr: error instanceof AppError ? error.message : 'The code could not be run.'
      });
      throw error;
    }
  }

  async getExecution(userId: string, executionId: string) {
    const execution = await this.repo.findById(executionId);
    if (!execution) throw new AppError('Execution not found', 404);
    if (execution.workspace.userId !== userId) throw new AppError('Forbidden', 403);

    return execution;
  }

  async getExecutionHistory(userId: string, workspaceId: string, page: number, limit: number) {
    const workspace = await this.workspaceRepo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    return this.repo.findByWorkspace(workspaceId, page, limit);
  }

  async deleteExecution(userId: string, executionId: string) {
    const execution = await this.repo.findById(executionId);
    if (!execution) throw new AppError('Execution not found', 404);
    if (execution.workspace.userId !== userId) throw new AppError('Forbidden', 403);

    await this.repo.delete(executionId);
    return { success: true };
  }
}

/** COMPLETED means that every sample gave an answer, whether or not it was right. */
function executionStatus(result: JudgeResult): ExecutionStatus {
  switch (result.verdict) {
    case 'ACCEPTED':
    case 'WRONG_ANSWER':
      return result.cases.every((c) => c.actualOutput !== null) ? ExecutionStatus.COMPLETED : ExecutionStatus.FAILED;
    case 'COMPILATION_ERROR':
      return ExecutionStatus.COMPILATION_ERROR;
    case 'TIME_LIMIT_EXCEEDED':
      return ExecutionStatus.TIMEOUT;
    default:
      return ExecutionStatus.FAILED;
  }
}

function sampleResults(result: JudgeResult, samples: TestCase[]): SampleResult[] {
  return result.cases.map((c, index) => ({
    input: samples[index].input,
    expectedOutput: samples[index].expectedOutput,
    actualOutput: c.actualOutput,
    error: c.error,
    verdict: c.verdict,
    passed: c.verdict === 'ACCEPTED',
    executionTimeMs: c.executionTimeMs,
  }));
}
