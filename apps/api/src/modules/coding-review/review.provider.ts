import { ProgrammingLanguage, SubmissionStatus } from '@prisma/client';
import { CodeReviewResult } from './types';

export interface CodeReviewProvider {
  reviewSubmission(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    submissionStatus: SubmissionStatus
  ): Promise<CodeReviewResult>;
}
