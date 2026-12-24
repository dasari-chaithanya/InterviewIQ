import { SubmissionProvider } from './submission.provider';
import { SubmissionResult } from './types';
import { ProgrammingLanguage } from '@prisma/client';
import { judge0Client } from '../../lib/execution/judge0.client';
import { Judge0LanguageMapper } from '../../lib/execution/language.mapper';
import { Judge0StatusMapper } from '../../lib/execution/status.mapper';
import { PollingService } from '../../lib/execution/polling.service';

export class Judge0SubmissionProvider implements SubmissionProvider {
  async submit(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    totalHiddenTests: number
  ): Promise<SubmissionResult> {
    const language_id = Judge0LanguageMapper.toJudge0(language);

    // Mock expected output for demonstration as we don't have DB test cases in Judge0 yet
    const expectedOutput = '42';

    // 1. Submit to Judge0
    const token = await judge0Client.createSubmission({
      language_id,
      source_code: sourceCode,
      expected_output: expectedOutput
    });

    // 2. Poll for completion
    const result = await PollingService.pollSubmission(token);
    
    const status = Judge0StatusMapper.toSubmissionStatus(result.status.id);
    const passed = status === 'ACCEPTED';
    const passedTests = passed ? totalHiddenTests : 0;
    const score = passed ? 100 : 0;

    // 3. Map result to internal structure
    return {
      status,
      score,
      passedTests,
      totalTests: totalHiddenTests,
      stdout: result.stdout,
      stderr: result.stderr,
      compileOutput: result.compile_output,
      executionTimeMs: result.time ? Math.round(parseFloat(result.time) * 1000) : 0,
      memoryKb: result.memory ? Math.round(result.memory) : 0,
      hiddenResults: [] // For this integration we don't return granular hidden test results as Judge0 executes the entire file.
    };
  }
}
