import { Difficulty, QuestionStatus, QuestionType, Question, Skill, Topic } from '@prisma/client';
import { ValidationError } from '../../common/errors/AppError';
import {
  AdminQuestionDTO,
  CandidateQuestionDTO,
  CreateQuestionInput,
  MCQMetadata,
  UpdateQuestionInput,
} from './question.types';

export const VALID_QUESTION_TYPES: QuestionType[] = [
  QuestionType.MCQ,
  QuestionType.SHORT_ANSWER,
  QuestionType.TECHNICAL,
  QuestionType.BEHAVIORAL,
  QuestionType.SCENARIO,
  QuestionType.CODING,
  QuestionType.SYSTEM_DESIGN,
  QuestionType.SQL,
];

export const VALID_DIFFICULTIES: Difficulty[] = [
  Difficulty.EASY,
  Difficulty.MEDIUM,
  Difficulty.HARD,
];

export const normalizePrompt = (prompt: string): string => {
  if (!prompt || typeof prompt !== 'string') {
    throw new ValidationError('Prompt must be a non-empty string');
  }
  const normalized = prompt.trim().replace(/\s+/g, ' ').toLowerCase();
  if (normalized.length < 5) {
    throw new ValidationError('Prompt is too short (minimum 5 characters)');
  }
  if (normalized.length > 5000) {
    throw new ValidationError('Prompt is too long (maximum 5000 characters)');
  }
  return normalized;
};

export const validateMCQStructure = (metadata?: Record<string, unknown> | null): MCQMetadata => {
  if (!metadata || typeof metadata !== 'object') {
    throw new ValidationError('MCQ questions require structured metadata with options and correctOption');
  }
  const { options, correctOption } = metadata as unknown as MCQMetadata;
  if (!Array.isArray(options) || options.length < 2 || options.length > 10) {
    throw new ValidationError('MCQ options must be an array with between 2 and 10 choices');
  }
  const validOptions = options.every((opt) => typeof opt === 'string' && opt.trim().length > 0);
  if (!validOptions) {
    throw new ValidationError('All MCQ options must be non-empty strings');
  }
  if (correctOption === undefined || correctOption === null) {
    throw new ValidationError('MCQ metadata must include a correctOption');
  }
  const isOptionText = typeof correctOption === 'string' && options.includes(correctOption);
  const isOptionIndex = typeof correctOption === 'number' && Number.isInteger(correctOption) && correctOption >= 0 && correctOption < options.length;
  if (!isOptionText && !isOptionIndex) {
    throw new ValidationError('correctOption must either match one of the option strings or be a valid index into the options array');
  }

  return metadata as unknown as MCQMetadata;
};

export const validateCreateQuestionInput = (input: CreateQuestionInput): void => {
  if (!input.prompt || typeof input.prompt !== 'string' || input.prompt.trim().length < 5) {
    throw new ValidationError('Prompt is required and must be at least 5 characters');
  }
  if (input.prompt.length > 5000) {
    throw new ValidationError('Prompt exceeds maximum length of 5000 characters');
  }
  if (!VALID_QUESTION_TYPES.includes(input.type)) {
    throw new ValidationError(`Invalid question type: ${input.type}. Allowed values: ${VALID_QUESTION_TYPES.join(', ')}`);
  }
  if (!VALID_DIFFICULTIES.includes(input.difficulty)) {
    throw new ValidationError(`Invalid difficulty: ${input.difficulty}. Allowed values: ${VALID_DIFFICULTIES.join(', ')}`);
  }
  if (input.estimatedSeconds !== undefined && input.estimatedSeconds !== null) {
    if (!Number.isInteger(input.estimatedSeconds) || input.estimatedSeconds < 10 || input.estimatedSeconds > 7200) {
      throw new ValidationError('estimatedSeconds must be an integer between 10 and 7200 seconds (2 hours)');
    }
  }

  if (input.type === QuestionType.CODING) {
    if (!input.codingProblemSlug || typeof input.codingProblemSlug !== 'string' || !input.codingProblemSlug.trim()) {
      throw new ValidationError('CODING questions require a valid codingProblemSlug');
    }
  }

  if (input.type === QuestionType.MCQ) {
    validateMCQStructure(input.metadata);
  }
};

export const validateUpdateQuestionInput = (input: UpdateQuestionInput): void => {
  if (input.prompt !== undefined) {
    if (typeof input.prompt !== 'string' || input.prompt.trim().length < 5) {
      throw new ValidationError('Prompt must be at least 5 characters');
    }
    if (input.prompt.length > 5000) {
      throw new ValidationError('Prompt exceeds maximum length of 5000 characters');
    }
  }
  if (input.type !== undefined && !VALID_QUESTION_TYPES.includes(input.type)) {
    throw new ValidationError(`Invalid question type: ${input.type}`);
  }
  if (input.difficulty !== undefined && !VALID_DIFFICULTIES.includes(input.difficulty)) {
    throw new ValidationError(`Invalid difficulty: ${input.difficulty}`);
  }
  if (input.estimatedSeconds !== undefined && input.estimatedSeconds !== null) {
    if (!Number.isInteger(input.estimatedSeconds) || input.estimatedSeconds < 10 || input.estimatedSeconds > 7200) {
      throw new ValidationError('estimatedSeconds must be an integer between 10 and 7200 seconds');
    }
  }
};

export type FullQuestionRecord = Question & {
  questionSkills: { skill: Skill }[];
  questionTopics: { topic: Topic }[];
};

export const toAdminDTO = (q: FullQuestionRecord): AdminQuestionDTO => {
  return {
    id: q.id,
    prompt: q.prompt,
    type: q.type,
    difficulty: q.difficulty,
    status: q.status,
    version: q.version,
    expectedAnswer: q.expectedAnswer,
    rubric: q.rubric,
    explanation: q.explanation,
    source: q.source,
    estimatedSeconds: q.estimatedSeconds,
    metadata: (q.metadata as Record<string, unknown>) || null,
    codingProblemSlug: q.codingProblemSlug,
    reviewNote: q.reviewNote,
    createdById: q.createdById,
    skills: q.questionSkills.map((qs) => ({
      id: qs.skill.id,
      slug: qs.skill.slug,
      name: qs.skill.name,
    })),
    topics: q.questionTopics.map((qt) => ({
      id: qt.topic.id,
      slug: qt.topic.slug,
      name: qt.topic.name,
    })),
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
};

export const toCandidateDTO = (q: FullQuestionRecord): CandidateQuestionDTO => {
  let sanitizedMetadata: Record<string, unknown> | null = null;
  if (q.metadata && typeof q.metadata === 'object') {
    const raw = q.metadata as Record<string, unknown>;
    if (q.type === QuestionType.MCQ && Array.isArray(raw.options)) {
      // Omit correctOption for candidates
      const { correctOption: _ignored, ...candidateMeta } = raw;
      sanitizedMetadata = candidateMeta;
    } else {
      sanitizedMetadata = raw;
    }
  }

  return {
    id: q.id,
    prompt: q.prompt,
    type: q.type,
    difficulty: q.difficulty,
    version: q.version,
    explanation: q.explanation,
    estimatedSeconds: q.estimatedSeconds,
    metadata: sanitizedMetadata,
    codingProblemSlug: q.codingProblemSlug,
    skills: q.questionSkills.map((qs) => ({
      id: qs.skill.id,
      slug: qs.skill.slug,
      name: qs.skill.name,
    })),
    topics: q.questionTopics.map((qt) => ({
      id: qt.topic.id,
      slug: qt.topic.slug,
      name: qt.topic.name,
    })),
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
};
