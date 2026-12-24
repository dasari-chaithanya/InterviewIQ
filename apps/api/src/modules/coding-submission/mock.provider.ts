import { SubmissionProvider } from './submission.provider';
import { ProgrammingLanguage, SubmissionStatus } from '@prisma/client';
import { SubmissionResult, HiddenTestResult } from './types';
import crypto from 'crypto';

export class MockSubmissionProvider implements SubmissionProvider {
  async submit(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    totalHiddenTests: number = 20
  ): Promise<SubmissionResult> {
    
    // Simulate delay for a heavier evaluation
    await new Promise(resolve => setTimeout(resolve, 2000));

    const hashInput = `${problemId}-${language}-${sourceCode.trim()}`;
    const hash = crypto.createHash('sha256').update(hashInput).digest('hex');
    const hashInt = parseInt(hash.substring(0, 8), 16);

    if (sourceCode.length < 10) {
      return {
        status: SubmissionStatus.COMPILATION_ERROR,
        score: 0,
        passedTests: 0,
        totalTests: totalHiddenTests,
        executionTimeMs: 0,
        memoryKb: 0,
        compileOutput: 'SyntaxError: Unexpected end of input',
        stdout: null,
        stderr: null,
        hiddenResults: []
      };
    }

    // Evaluate hidden tests pseudo-randomly but deterministically
    const hiddenResults: HiddenTestResult[] = Array.from({ length: totalHiddenTests }).map((_, index) => {
      // Very strict pass rate (requires high "quality" hash to pass all)
      const passChance = hashInt % 100;
      // If passChance > 90, it will likely pass all. Otherwise it might fail on edge cases.
      const isPass = passChance > 80 || (hashInt + index) % 10 !== 0; 

      return {
        passed: isPass,
        executionTimeMs: Math.floor((hashInt % 50) + 10),
        memoryKb: 1024 * ((hashInt % 15) + 10),
        failureReason: isPass ? undefined : (hashInt % 3 === 0 ? 'Time Limit Exceeded' : 'Wrong Answer')
      };
    });

    const passedTests = hiddenResults.filter(tc => tc.passed).length;
    const allPassed = passedTests === totalHiddenTests;
    const score = Math.floor((passedTests / totalHiddenTests) * 100);
    const totalExecutionTime = hiddenResults.reduce((acc, curr) => acc + curr.executionTimeMs, 0);
    const maxMemory = Math.max(...hiddenResults.map(tc => tc.memoryKb));

    let finalStatus: SubmissionStatus = SubmissionStatus.ACCEPTED;
    if (!allPassed) {
      const firstFailure = hiddenResults.find(tc => !tc.passed);
      if (firstFailure?.failureReason === 'Time Limit Exceeded') {
        finalStatus = SubmissionStatus.TIME_LIMIT_EXCEEDED;
      } else {
        finalStatus = SubmissionStatus.WRONG_ANSWER;
      }
    }

    return {
      status: finalStatus,
      score,
      passedTests,
      totalTests: totalHiddenTests,
      executionTimeMs: totalExecutionTime,
      memoryKb: maxMemory,
      compileOutput: 'Compiled successfully.',
      stdout: allPassed ? 'All hidden tests passed.\n' : 'Failed on hidden test cases.\n',
      stderr: null,
      hiddenResults
    };
  }
}
