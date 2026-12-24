import { CodeReviewProvider } from './review.provider';
import { ProgrammingLanguage, SubmissionStatus } from '@prisma/client';
import { CodeReviewResult } from './types';
import crypto from 'crypto';

export class MockCodeReviewProvider implements CodeReviewProvider {
  async reviewSubmission(
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    submissionStatus: SubmissionStatus
  ): Promise<CodeReviewResult> {
    
    // Simulate AI generation delay
    await new Promise(resolve => setTimeout(resolve, 3000));

    const hashInput = `${problemId}-${language}-${sourceCode.trim()}-${submissionStatus}`;
    const hash = crypto.createHash('sha256').update(hashInput).digest('hex');
    const hashInt = parseInt(hash.substring(0, 8), 16);

    const baseScore = submissionStatus === SubmissionStatus.ACCEPTED ? 85 : 40;
    
    // Deterministic random variance based on hash
    const variance = (hashInt % 15) - 5; // -5 to +10

    const overallScore = Math.min(100, Math.max(0, baseScore + variance));
    
    return {
      overallScore,
      correctnessScore: submissionStatus === SubmissionStatus.ACCEPTED ? 100 : Math.floor(overallScore * 0.8),
      readabilityScore: Math.min(100, Math.floor(overallScore + (hashInt % 10))),
      maintainabilityScore: Math.min(100, Math.floor(overallScore - (hashInt % 5))),
      performanceScore: submissionStatus === SubmissionStatus.TIME_LIMIT_EXCEEDED ? 20 : Math.min(100, Math.floor(overallScore + (hashInt % 8))),
      bestPracticesScore: Math.min(100, Math.floor(overallScore + (hashInt % 12))),
      summary: submissionStatus === SubmissionStatus.ACCEPTED 
        ? 'Great job! The solution is correct and well-structured. There are a few minor optimizations you could consider.'
        : 'The solution needs some work. Pay close attention to the edge cases and ensure all test constraints are met.',
      strengths: [
        'Good variable naming conventions.',
        'Logical flow of control structures.',
        submissionStatus === SubmissionStatus.ACCEPTED ? 'Optimal time complexity achieved.' : 'Clear attempt at solving the core logic.'
      ],
      weaknesses: submissionStatus === SubmissionStatus.ACCEPTED ? [] : [
        'Fails to handle edge cases properly.',
        'Possible redundant iterations in the main loop.'
      ],
      suggestions: [
        'Consider using early returns to reduce nesting.',
        'Extract complex conditions into well-named helper functions.'
      ],
      codeSmells: (hashInt % 3 === 0) ? ['Magic numbers used in the calculation.'] : [],
      complexity: 'O(N) Time, O(1) Space (Estimated)'
    };
  }
}
