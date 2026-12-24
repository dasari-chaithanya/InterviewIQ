import { Difficulty, QuestionStatus, QuestionType } from '@prisma/client';

export interface MCQMetadata {
  options: string[];
  correctOption: string | number;
  [key: string]: unknown;
}

export interface CandidateMCQMetadata {
  options: string[];
  [key: string]: unknown;
}

export interface TaxonomySummaryItem {
  id: string;
  slug: string;
  name: string;
}

export interface CreateQuestionInput {
  prompt: string;
  type: QuestionType;
  difficulty: Difficulty;
  expectedAnswer?: string;
  rubric?: Record<string, unknown> | string;
  explanation?: string;
  source?: string;
  estimatedSeconds?: number;
  metadata?: Record<string, unknown>;
  codingProblemSlug?: string;
  skillIds?: string[];
  topicIds?: string[];
}

export interface UpdateQuestionInput {
  prompt?: string;
  type?: QuestionType;
  difficulty?: Difficulty;
  expectedAnswer?: string | null;
  rubric?: Record<string, unknown> | string | null;
  explanation?: string | null;
  source?: string | null;
  estimatedSeconds?: number | null;
  metadata?: Record<string, unknown> | null;
  codingProblemSlug?: string | null;
  reviewNote?: string | null;
  skillIds?: string[];
  topicIds?: string[];
}

export interface RejectQuestionInput {
  reviewNote?: string;
}

export interface QuestionFilterQuery {
  status?: QuestionStatus;
  type?: QuestionType;
  difficulty?: Difficulty;
  role?: string;
  skill?: string;
  topic?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface AdminQuestionDTO {
  id: string;
  prompt: string;
  type: QuestionType;
  difficulty: Difficulty;
  status: QuestionStatus;
  version: number;
  expectedAnswer: string | null;
  rubric: unknown | null;
  explanation: string | null;
  source: string | null;
  estimatedSeconds: number | null;
  metadata: Record<string, unknown> | null;
  codingProblemSlug: string | null;
  reviewNote: string | null;
  createdById: string | null;
  skills: TaxonomySummaryItem[];
  topics: TaxonomySummaryItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CandidateQuestionDTO {
  id: string;
  prompt: string;
  type: QuestionType;
  difficulty: Difficulty;
  version: number;
  explanation?: string | null;
  estimatedSeconds: number | null;
  metadata: CandidateMCQMetadata | Record<string, unknown> | null;
  codingProblemSlug: string | null;
  skills: TaxonomySummaryItem[];
  topics: TaxonomySummaryItem[];
  createdAt: Date;
  updatedAt: Date;
}
