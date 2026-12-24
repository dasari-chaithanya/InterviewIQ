import { ProgrammingLanguage, SubmissionStatus } from '@prisma/client';

export interface HiddenTestResult {
  passed: boolean;
  executionTimeMs: number;
  memoryKb: number;
  failureReason?: string;
}

export interface SubmissionResult {
  status: SubmissionStatus;
  score: number;
  passedTests: number;
  totalTests: number;
  executionTimeMs: number;
  memoryKb: number;
  compileOutput: string | null;
  stdout: string | null;
  stderr: string | null;
  hiddenResults: HiddenTestResult[];
}
