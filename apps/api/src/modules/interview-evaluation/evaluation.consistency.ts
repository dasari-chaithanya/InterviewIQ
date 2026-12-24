import { AppError } from '../../common/errors/AppError';
import { LocalInterviewEvaluationSchema } from './ollama.provider';
import type { EvaluationResult } from './types';

/** Machine-readable evaluation consistency failure (never persisted). */
export class EvaluationConsistencyError extends AppError {
  public readonly code = 'EVALUATION_INCONSISTENT';

  constructor(message: string) {
    super(message, 502);
  }
}

export interface ConsistentEvaluation {
  result: EvaluationResult;
  /** Breakdown entries re-associated to real session questions by order. */
  questionIds: string[];
}

/**
 * Consistency gate applied BEFORE persisting COMPLETED (Phase 4C).
 *
 * Structural checks the backend can enforce deterministically:
 * - all six scores present and within 0-100 (via the shared schema)
 * - summary/strengths/weaknesses/recommendations well-typed (via schema)
 * - questionBreakdown length exactly matches the evaluated questions, so
 *   unanswered questions cannot be silently dropped and follow-ups cannot
 *   become phantom extra questions
 *
 * Breakdown questionIds are model-supplied and therefore untrusted: they
 * are REWRITTEN here by position to the real session question IDs. The
 * model judges language; the backend owns identity and ordering.
 */
export function checkEvaluationConsistency(
  result: unknown,
  questionIds: string[],
): ConsistentEvaluation {
  const parsed = LocalInterviewEvaluationSchema.safeParse(result);
  if (!parsed.success) {
    throw new EvaluationConsistencyError(
      `Evaluation failed schema validation: ${parsed.error.message}`,
    );
  }
  const breakdown = parsed.data.questionBreakdown;
  if (!Array.isArray(breakdown) || breakdown.length !== questionIds.length) {
    throw new EvaluationConsistencyError(
      `Evaluation breakdown has ${Array.isArray(breakdown) ? breakdown.length : 'no'} entries for ${questionIds.length} questions`,
    );
  }
  const remapped = breakdown.map((entry, index) => ({
    ...entry,
    questionId: questionIds[index]!,
  }));
  return {
    result: { ...parsed.data, questionBreakdown: remapped },
    questionIds: [...questionIds],
  };
}
