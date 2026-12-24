import { ReviewStatus } from '@prisma/client';

export interface CodeReviewResult {
  overallScore: number;
  correctnessScore: number;
  readabilityScore: number;
  maintainabilityScore: number;
  performanceScore: number;
  bestPracticesScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  codeSmells: string[];
  complexity: string;
}
