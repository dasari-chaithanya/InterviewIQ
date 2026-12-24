import { ProgrammingLanguage, SubmissionStatus } from '@prisma/client';

export interface ReviewInput {
  problemTitle: string;
  problemDescription: string;
  language: ProgrammingLanguage;
  sourceCode: string;
  status: SubmissionStatus;
  passedTests: number;
  totalTests: number;
}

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
