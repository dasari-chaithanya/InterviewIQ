import { SubmissionStatus } from '@prisma/client';
import { JudgeResult } from '../../lib/execution/judge';
import { TestCase } from '../coding/problem.specs';
import { HiddenTestResult, SubmissionResult } from './types';

/**
 * Turns the judge's result into what the user may see. A hidden case is only ever
 * described by its result, because the program's own output or error text could
 * otherwise reveal the hidden input.
 */
export function summariseSubmission(judged: JudgeResult, testCases: TestCase[]): SubmissionResult {
  const passedTests = judged.cases.filter((c) => c.verdict === 'ACCEPTED').length;
  const hiddenResults = judged.cases.map((c, index): HiddenTestResult => ({
    isHidden: testCases[index].isHidden,
    verdict: c.verdict,
    passed: c.verdict === 'ACCEPTED',
    executionTimeMs: c.executionTimeMs,
    memoryKb: c.memoryKb,
  }));

  return {
    status: SubmissionStatus[judged.verdict],
    score: Math.floor((passedTests / testCases.length) * 100),
    passedTests,
    totalTests: testCases.length,
    executionTimeMs: judged.executionTimeMs,
    memoryKb: judged.memoryKb,
    compileOutput: judged.compileOutput,
    stderr: judged.loadError ?? describeFirstError(judged, testCases),
    hiddenResults,
  };
}

function describeFirstError(judged: JudgeResult, testCases: TestCase[]): string | null {
  const index = judged.cases.findIndex((c) => c.error !== null);
  if (index === -1) return null;
  const failed = judged.cases[index];
  if (!testCases[index].isHidden) return `Test ${index + 1}: ${failed.error}`;
  // Without an error name the text is the runner's own message, which holds no input.
  if (failed.errorName === null) return `Test ${index + 1} (hidden): ${failed.error}`;
  const name = /^[A-Za-z]{1,40}$/.test(failed.errorName) ? failed.errorName : 'Error';
  return `Test ${index + 1} (hidden) raised ${name}.`;
}
