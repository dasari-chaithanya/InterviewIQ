import { ProblemDifficulty, ProblemCategory } from '@prisma/client';

export interface StarterCode {
  language: string;
  code: string;
}

export interface TestCase {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface ProblemExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface SolutionTemplate {
  language: string;
  code: string;
}
