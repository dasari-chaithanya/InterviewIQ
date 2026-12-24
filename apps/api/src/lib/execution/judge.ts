import { isDeepStrictEqual } from 'util';
import { AppError } from '../../common/errors/AppError';
import { getProblemSpec, TestCase } from '../../modules/coding/problem.specs';
import { HarnessEvent } from './harness';
import { assertRunnable, runInSandbox, SANDBOX_LIMITS, SandboxStop } from './docker.sandbox';

export type Verdict =
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'RUNTIME_ERROR'
  | 'COMPILATION_ERROR';

export interface CaseResult {
  verdict: Exclude<Verdict, 'COMPILATION_ERROR'> | 'NOT_RUN';
  actualOutput: string | null;
  error: string | null;
  errorName: string | null;
  executionTimeMs: number;
  memoryKb: number;
}

export interface JudgeResult {
  verdict: Verdict;
  cases: CaseResult[];
  /** Compiler message, when the code could not be compiled. */
  compileOutput: string | null;
  /** Error raised before any test case could run. */
  loadError: string | null;
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  memoryKb: number;
  exitCode: number | null;
}

const STOPPED: Record<SandboxStop, { verdict: Exclude<CaseResult['verdict'], 'NOT_RUN'>; error: string }> = {
  time_limit: {
    verdict: 'TIME_LIMIT_EXCEEDED',
    error: `Stopped after ${SANDBOX_LIMITS.caseMs / 1000} seconds without finishing this case.`,
  },
  memory_limit: {
    verdict: 'MEMORY_LIMIT_EXCEEDED',
    error: `The program used more than ${SANDBOX_LIMITS.memoryMb} MB of memory.`,
  },
  output_limit: { verdict: 'RUNTIME_ERROR', error: 'The program printed too much output.' },
  crashed: { verdict: 'RUNTIME_ERROR', error: 'The program stopped unexpectedly.' },
  finished: { verdict: 'RUNTIME_ERROR', error: 'The program exited before returning an answer.' },
};

export function answersMatch(actual: string, expected: string, anyOrder: boolean): boolean {
  let actualValue: unknown;
  try {
    actualValue = JSON.parse(actual);
  } catch {
    return false;
  }
  const expectedValue: unknown = JSON.parse(expected);
  if (anyOrder && Array.isArray(actualValue) && Array.isArray(expectedValue)) {
    const sorted = (values: unknown[]) => values.map((v) => JSON.stringify(v)).sort();
    return isDeepStrictEqual(sorted(actualValue), sorted(expectedValue));
  }
  return isDeepStrictEqual(actualValue, expectedValue);
}

/** Runs the code against every test case and decides the result outside the sandbox. */
export async function judge(
  problemSlug: string,
  language: string,
  sourceCode: string,
  testCases: TestCase[]
): Promise<JudgeResult> {
  const spec = getProblemSpec(problemSlug);
  if (!spec || testCases.length === 0) throw new AppError('This problem cannot be run yet', 400);
  assertRunnable(language);

  const run = await runInSandbox(language, {
    code: sourceCode,
    functionName: spec.functionName,
    params: spec.params,
    returns: spec.returns,
    cases: testCases.map((testCase) => testCase.input.split('\n').map((line) => JSON.parse(line))),
  });

  const find = <T extends HarnessEvent['type']>(type: T) =>
    run.events.find((event): event is Extract<HarnessEvent, { type: T }> => event.type === type);

  const compileOutput = find('compile_error')?.message ?? null;
  const loadError = find('load_error')?.message ?? null;
  const results = new Map(
    run.events.flatMap((event) => (event.type === 'result' ? [[event.index, event] as const] : []))
  );

  let stopReported = compileOutput !== null || loadError !== null;
  const cases = testCases.map((testCase, index): CaseResult => {
    const result = results.get(index);
    if (!result) {
      // The first case without a result is the one that was running when the program ended.
      const reason = stopReported ? null : STOPPED[run.stop];
      stopReported = true;
      return {
        verdict: reason?.verdict ?? 'NOT_RUN',
        actualOutput: null,
        error: reason?.error ?? null,
        errorName: null,
        executionTimeMs: 0,
        memoryKb: 0,
      };
    }
    const measured = { executionTimeMs: Math.round(result.ms), memoryKb: Math.round(result.memoryKb) };
    if (result.output === undefined) {
      return {
        verdict: 'RUNTIME_ERROR',
        actualOutput: null,
        error: result.error ?? 'Unknown error',
        errorName: result.errorName ?? null,
        ...measured,
      };
    }
    const passed = answersMatch(result.output, testCase.expectedOutput, spec.anyOrder);
    return {
      verdict: passed ? 'ACCEPTED' : 'WRONG_ANSWER',
      actualOutput: result.output,
      error: null,
      errorName: null,
      ...measured,
    };
  });

  const firstFailure = cases.find((c) => c.verdict !== 'ACCEPTED' && c.verdict !== 'NOT_RUN');
  let verdict: Verdict = (firstFailure?.verdict as Verdict | undefined) ?? 'ACCEPTED';
  if (loadError !== null) verdict = 'RUNTIME_ERROR';
  if (compileOutput !== null) verdict = 'COMPILATION_ERROR';

  return {
    verdict,
    cases,
    compileOutput,
    loadError,
    stdout: run.stdout,
    stderr: run.stderr,
    executionTimeMs: cases.reduce((sum, c) => sum + c.executionTimeMs, 0),
    memoryKb: Math.max(0, ...cases.map((c) => c.memoryKb)),
    exitCode: run.exitCode,
  };
}
