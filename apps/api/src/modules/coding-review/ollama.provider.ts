import { z } from 'zod';
import type { StructuredClient } from '../../lib/ai/ai.types';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { CodeReviewProvider } from './review.provider';
import { CodeReviewResult, ReviewInput } from './types';

const score = z.number().int().min(0).max(100);

const CodeReviewSchema = z.object({
  complexity: z.string(),
  strengths: z.array(z.string()).max(5),
  weaknesses: z.array(z.string()).max(5),
  suggestions: z.array(z.string()).max(5),
  codeSmells: z.array(z.string()).max(5),
  summary: z.string(),
  readabilityScore: score,
  maintainabilityScore: score,
  performanceScore: score,
  bestPracticesScore: score,
});

/**
 * The model reviews the style and the approach. Correctness is never its guess: it is
 * the share of test cases that the code passed when it ran.
 */
export class OllamaCodeReviewProvider implements CodeReviewProvider {
  constructor(private readonly client: StructuredClient = ollamaClient) {}

  async reviewSubmission(input: ReviewInput): Promise<CodeReviewResult> {
    const review = await this.client.generateStructured({
      prompt: PromptRegistry.CODE_REVIEW,
      schema: CodeReviewSchema,
      temperature: 0,
      variables: {
        problem: `${input.problemTitle}\n${input.problemDescription}`,
        language: input.language,
        result: `${input.status}, ${input.passedTests} of ${input.totalTests} tests passed`,
        sourceCode: input.sourceCode,
      },
    });
    const correctnessScore = input.totalTests > 0 ? Math.round((input.passedTests / input.totalTests) * 100) : 0;
    const scores = [
      correctnessScore,
      review.readabilityScore,
      review.maintainabilityScore,
      review.performanceScore,
      review.bestPracticesScore,
    ];
    return {
      ...review,
      correctnessScore,
      overallScore: Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length),
    };
  }
}
