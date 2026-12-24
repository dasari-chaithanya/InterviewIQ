import { CodeReviewProvider } from './review.provider';
import { ProgrammingLanguage, SubmissionStatus } from '@prisma/client';
import { CodeReviewResult } from './types';
import { aiClient } from '../../lib/ai/ai.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { z } from 'zod';

const CodeReviewSchema = z.object({
  overallScore: z.number().min(0).max(100),
  correctnessScore: z.number().min(0).max(100),
  readabilityScore: z.number().min(0).max(100),
  maintainabilityScore: z.number().min(0).max(100),
  performanceScore: z.number().min(0).max(100),
  bestPracticesScore: z.number().min(0).max(100),
  summary: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(z.string()),
  codeSmells: z.array(z.string()),
  complexity: z.string()
});

export class OpenAICodeReviewProvider implements CodeReviewProvider {
  async reviewSubmission(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    submissionStatus: SubmissionStatus
  ): Promise<CodeReviewResult> {
    return aiClient.generateStructured<CodeReviewResult>({
      prompt: PromptRegistry.CODE_REVIEW,
      schema: CodeReviewSchema,
      variables: {
        language,
        submissionStatus,
        sourceCode
      }
    });
  }
}
