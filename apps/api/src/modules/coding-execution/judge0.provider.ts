import { ExecutionProvider } from './execution.provider';
import { ExecutionResult } from './types';
import { ProgrammingLanguage } from '@prisma/client';
import { judge0Client } from '../../lib/execution/judge0.client';
import { Judge0LanguageMapper } from '../../lib/execution/language.mapper';
import { Judge0StatusMapper } from '../../lib/execution/status.mapper';
import { PollingService } from '../../lib/execution/polling.service';

export class Judge0ExecutionProvider implements ExecutionProvider {
  async execute(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    testCases: any[],
    stdin?: string
  ): Promise<ExecutionResult> {
    const language_id = Judge0LanguageMapper.toJudge0(language);

    // 1. Submit to Judge0
    const token = await judge0Client.createSubmission({
      language_id,
      source_code: sourceCode,
      stdin
    });

    // 2. Poll for completion
    const result = await PollingService.pollSubmission(token);

    // 3. Map result to internal structure
    return {
      status: Judge0StatusMapper.toExecutionStatus(result.status.id),
      stdout: result.stdout,
      stderr: result.stderr,
      compileOutput: result.compile_output,
      executionTimeMs: result.time ? Math.round(parseFloat(result.time) * 1000) : 0,
      memoryKb: result.memory ? Math.round(result.memory) : 0,
      exitCode: result.exit_code || 0,
      sampleResults: [] // For this integration we return empty sampleResults as Judge0 executes the entire file.
    };
  }
}
