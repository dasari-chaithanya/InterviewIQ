import { CaseResult } from '../../lib/execution/judge';

export interface SampleResult {
  input: string;
  expectedOutput: string;
  /** Null when the case did not return an answer. */
  actualOutput: string | null;
  error: string | null;
  verdict: CaseResult['verdict'];
  passed: boolean;
  executionTimeMs: number;
}
