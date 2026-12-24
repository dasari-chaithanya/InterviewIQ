import { Difficulty, QuestionType } from '@prisma/client';
import type { InterviewQuestionSnapshot } from './selection.types';
import { readChoices } from './question.choices';

/** Minimal Question shape the snapshot builder needs (supplied by service). */
export interface SnapshotSource {
  id: string;
  prompt: string;
  type: QuestionType;
  difficulty: Difficulty;
  estimatedSeconds: number | null;
  expectedAnswer: string | null;
  rubric: unknown;
  explanation: string | null;
  /** Question.metadata: holds the options of a multiple-choice question. */
  metadata: unknown;
  codingProblemSlug: string | null;
  version: number;
  skillSlugs: string[];
  topicSlugs: string[];
}

export interface SnapshotOptions {
  order: number;
  roleSlug: string;
  seed: number;
}

const optionLetter = (index: number) => String.fromCharCode('A'.charCodeAt(0) + index);

const FALLBACK_DURATION_SECONDS = 120;

/**
 * Pure Question -> InterviewQuestion snapshot builder.
 * The snapshot is frozen: later Question Bank edits (including version
 * bumps) never touch the copied content. Runtime/evaluation must read the
 * snapshot, never re-read the live Question row.
 */
export function buildSnapshot(source: SnapshotSource, options: SnapshotOptions): InterviewQuestionSnapshot {
  const choices = source.type === QuestionType.MCQ ? readChoices(source.metadata) : null;
  return {
    order: options.order,
    type: source.type,
    title: source.prompt,
    // Candidates see the description, so the explanation, which gives the answer away, stays in metadata.
    description: choices ? choices.options.map((o, i) => `${optionLetter(i)}. ${o}`).join('\n') : '',
    difficulty: source.difficulty,
    expectedDurationSeconds: source.estimatedSeconds ?? FALLBACK_DURATION_SECONDS,
    metadata: {
      skills: [...source.skillSlugs],
      topics: [...source.topicSlugs],
      expectedAnswer: source.expectedAnswer,
      rubric: source.rubric ?? null,
      interviewerNote: source.explanation,
      ...choices,
      codingProblemSlug: source.codingProblemSlug,
      roleSlug: options.roleSlug,
      seed: options.seed,
      source: 'question-bank',
    },
    sourceQuestionId: source.id,
    sourceVersion: source.version,
  };
}
