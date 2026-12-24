import { ProgrammingLanguage, ExecutionStatus } from '@prisma/client';

export interface SampleResult {
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  executionTimeMs: number;
}

export interface ExecutionResult {
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  executionTimeMs: number | null;
  memoryKb: number | null;
  exitCode: number | null;
  status: ExecutionStatus;
  sampleResults: SampleResult[];
}
