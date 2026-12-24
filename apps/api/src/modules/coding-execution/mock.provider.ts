import { ExecutionProvider } from './execution.provider';
import { ProgrammingLanguage, ExecutionStatus } from '@prisma/client';
import { ExecutionResult, SampleResult } from './types';
import crypto from 'crypto';

export class MockExecutionProvider implements ExecutionProvider {
  
  async execute(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    testCases: any[],
    stdin?: string
  ): Promise<ExecutionResult> {
    
    // Simulate delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Generate a deterministic hash based on inputs
    const hashInput = `${problemId}-${language}-${sourceCode.trim()}`;
    const hash = crypto.createHash('sha256').update(hashInput).digest('hex');
    const hashInt = parseInt(hash.substring(0, 8), 16);

    // If source code is super short or contains syntax errors intentionally via hash
    if (sourceCode.length < 10) {
      return {
        stdout: null,
        stderr: 'SyntaxError: Unexpected end of input',
        compileOutput: null,
        executionTimeMs: 0,
        memoryKb: 0,
        exitCode: 1,
        status: ExecutionStatus.COMPILATION_ERROR,
        sampleResults: []
      };
    }

    // Evaluate test cases pseudo-randomly but deterministically
    const sampleResults: SampleResult[] = testCases.map((tc, index) => {
      // Use index and hash to determine pass/fail
      const isPass = (hashInt + index) % 10 !== 0; // 90% pass rate for "decent" looking code

      return {
        input: tc.input || '',
        expectedOutput: tc.expectedOutput || '',
        actualOutput: isPass ? tc.expectedOutput : 'Incorrect Output',
        passed: isPass,
        executionTimeMs: Math.floor((hashInt % 50) + 10) // 10-60ms
      };
    });

    const allPassed = sampleResults.every(tc => tc.passed);
    const totalExecutionTime = sampleResults.reduce((acc, curr) => acc + curr.executionTimeMs, 0);
    const avgMemoryKb = 1024 * ((hashInt % 15) + 10); // 10MB - 25MB

    return {
      stdout: allPassed ? 'All tests passed.\n' : 'Some tests failed.\n',
      stderr: null,
      compileOutput: 'Compiled successfully.',
      executionTimeMs: totalExecutionTime,
      memoryKb: avgMemoryKb,
      exitCode: allPassed ? 0 : 1,
      status: allPassed ? ExecutionStatus.COMPLETED : ExecutionStatus.FAILED,
      sampleResults
    };
  }
}
