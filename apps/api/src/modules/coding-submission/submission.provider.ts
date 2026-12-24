import { ProgrammingLanguage } from '@prisma/client';
import { SubmissionResult } from './types';

export interface SubmissionProvider {
  submit(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    totalHiddenTests: number
  ): Promise<SubmissionResult>;
}
