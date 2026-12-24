import { Difficulty, QuestionType } from '@prisma/client';

/**
 * QB-4 curated seed entry. Skills/topics referenced by display name and
 * resolved to IDs via normalized lookup at seed time, so the dataset stays
 * readable and robust to slug formatting.
 */
export interface SeedQuestionEntry {
  prompt: string;
  type: QuestionType;
  difficulty: Difficulty;
  skillNames: string[];
  topicNames: string[];
  expectedAnswer?: string;
  rubric?: Record<string, unknown>;
  explanation?: string;
  estimatedSeconds?: number;
  mcq?: {
    options: string[];
    correctOption: number;
  };
  codingProblemSlug?: string;
}

export interface SeedReport {
  total: number;
  created: number;
  activated: number;
  skippedDuplicates: number;
  notActivated: { prompt: string; reason: string }[];
}
