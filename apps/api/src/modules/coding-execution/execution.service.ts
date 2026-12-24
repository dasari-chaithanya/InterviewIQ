import { CodeExecutionRepository } from './execution.repository';
import { CodingWorkspaceRepository } from '../coding-workspace/workspace.repository';
import { CodingProblemRepository } from '../coding/problem.repository';
import { AppError } from '../../common/errors/AppError';
import { ExecutionProvider } from './execution.provider';
import { ExecutionProviderFactory } from '../../lib/execution/provider.factory';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { ProgrammingLanguage, ExecutionStatus, Prisma } from '@prisma/client';

export class CodeExecutionService {
  private repo: CodeExecutionRepository;
  private workspaceRepo: CodingWorkspaceRepository;
  private problemRepo: CodingProblemRepository;
  private provider: ExecutionProvider;

  constructor() {
    this.repo = new CodeExecutionRepository();
    this.workspaceRepo = new CodingWorkspaceRepository();
    this.problemRepo = new CodingProblemRepository();
    
    this.provider = ExecutionProviderFactory.execution();
  }

  async runCode(userId: string, workspaceId: string, language: ProgrammingLanguage, sourceCode: string, stdin?: string) {
    const workspace = await this.workspaceRepo.getWorkspaceById(workspaceId);
    if (!workspace) throw new AppError('Workspace not found', 404);
    if (workspace.userId !== userId) throw new AppError('Forbidden', 403);

    const problem = await this.problemRepo.getProblemById(workspace.problemId);
    if (!problem) throw new AppError('Problem not found', 404);

    // 1. Create execution record immediately (QUEUED)
    const execution = await this.repo.create(workspaceId, language, sourceCode, stdin);

    // 2. Enqueue the actual execution to process in background
    await QueueFactory.execution().add('execute', {
      userId,
      workspaceId,
      executionId: execution.id
    });

    // 3. Return accepted to client
    return execution;
  }

  async executeBackgroundExecution(
    executionId: string, 
    problemId: string,
    language: ProgrammingLanguage, 
    sourceCode: string, 
    stdin: string | undefined, 
    testCases: any[]
  ) {
    try {
      // Mark as running
      await this.repo.update(executionId, { status: ExecutionStatus.RUNNING });

      // Run via Provider
      const result = await this.provider.execute(problemId, language, sourceCode, testCases, stdin);

      // Update with result
      await this.repo.update(executionId, {
        stdout: result.stdout,
        stderr: result.stderr,
        compileOutput: result.compileOutput,
        executionTimeMs: result.executionTimeMs,
        memoryKb: result.memoryKb,
        exitCode: result.exitCode,
        status: result.status,
        sampleResults: result.sampleResults as unknown as Prisma.InputJsonValue
      });
    } catch (error) {
      await this.repo.update(executionId, {
        status: ExecutionStatus.FAILED,
        stderr: error instanceof Error ? error.message : 'Unknown execution error'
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
