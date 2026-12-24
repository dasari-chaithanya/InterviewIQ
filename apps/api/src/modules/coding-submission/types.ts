import { SubmissionStatus } from '@prisma/client';
import { CaseResult } from '../../lib/execution/judge';

export interface HiddenTestResult {
  isHidden: boolean;
  verdict: CaseResult['verdict'];
  passed: boolean;
  executionTimeMs: number;
  memoryKb: number;
}

export interface SubmissionResult {
  status: SubmissionStatus;
  score: number;
  passedTests: number;
  totalTests: number;
  executionTimeMs: number;
  memoryKb: number;
  compileOutput: string | null;
  stderr: string | null;
  hiddenResults: HiddenTestResult[];
}
