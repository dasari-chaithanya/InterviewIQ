import { Difficulty, InterviewType, QuestionType } from '@prisma/client';

/** Difficulty selection mode. Exact modes pin one difficulty; MIXED blends. */
export type DifficultyMode = 'EASY' | 'MEDIUM' | 'HARD' | 'MIXED';

export interface DifficultyDistribution {
  EASY?: number;
  MEDIUM?: number;
  HARD?: number;
}

export interface DiversityPolicy {
  /** Max selected questions touching the same skill. Deferred when undefined. */
  maxPerSkill?: number;
}

/**
 * Internal QB-5 selection request. Canonical roleSlug is required;
 * QB-5C resolves it from the session before calling.
 */
export interface SelectionRequest {
  roleSlug: string;
  count: number;
  difficultyMode: DifficultyMode;
  difficultyDistribution?: DifficultyDistribution;
  interviewType: InterviewType;
  /** Explicit override; when omitted the interviewType mapping applies. */
  questionTypes?: QuestionType[];
  /** CODING is only eligible when explicitly enabled by the caller. */
  allowCoding?: boolean;
  skillSlugs?: string[];
  topicSlugs?: string[];
  excludeQuestionIds?: string[];
  seed: number;
  diversity?: DiversityPolicy;
}

export interface EligibleCandidate {
  id: string;
  difficulty: Difficulty;
  type: QuestionType;
  skillSlugs: string[];
  topicSlugs: string[];
}

export interface SelectedItem {
  questionId: string;
  difficulty: Difficulty;
  type: QuestionType;
  skillSlugs: string[];
  topicSlugs: string[];
  /** 1-based immutable order assigned after final shuffle. */
  order: number;
  snapshot: InterviewQuestionSnapshot;
}

/** InterviewQuestion-compatible data (sessionId attached by QB-5C). */
export interface InterviewQuestionSnapshot {
  order: number;
  /** QuestionType enum name, matching InterviewQuestion.type free-text use. */
  type: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  expectedDurationSeconds: number;
  metadata: Record<string, unknown>;
  sourceQuestionId: string;
  sourceVersion: number;
}

export interface SelectionPoolStats {
  eligible: number;
  requested: number;
  excluded: number;
  roleSlug: string;
}

export interface SelectionResult {
  seed: number;
  selected: SelectedItem[];
  poolStats: SelectionPoolStats;
}
