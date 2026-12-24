import { AppError } from '../../../common/errors/AppError';

/**
 * Domain errors for QB-5 selection. They carry a machine-readable `code`
 * (and optional `details`) so QB-5C can map them to HTTP responses.
 * No HTTP concerns live here beyond the conventional statusCode hint.
 */
export class SelectionError extends AppError {
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode: number, code: string, details?: Record<string, unknown>) {
    super(message, statusCode);
    this.code = code;
    this.details = details;
  }
}

export class InvalidSelectionRequestError extends SelectionError {
  constructor(message: string) {
    super(message, 400, 'INVALID_SELECTION_REQUEST');
  }
}

export class InvalidRoleError extends SelectionError {
  constructor(roleSlug: string) {
    super(`Role "${roleSlug}" does not exist or is disabled`, 400, 'INVALID_ROLE', { roleSlug });
  }
}

export class InvalidSkillError extends SelectionError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 400, 'INVALID_SKILL', details);
  }
}

export class InvalidTopicError extends SelectionError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 400, 'INVALID_TOPIC', details);
  }
}

export class IncoherentTaxonomyError extends SelectionError {
  constructor(message: string) {
    super(message, 400, 'INCOHERENT_TAXONOMY');
  }
}

export class InvalidDistributionError extends SelectionError {
  constructor(message: string) {
    super(message, 400, 'INVALID_DIFFICULTY_DISTRIBUTION');
  }
}

export interface InsufficientPoolDetails {
  requested: number;
  eligible: number;
  roleSlug: string;
  difficultyMode: string;
  questionTypes: string[];
  skillSlugs: string[];
  topicSlugs: string[];
}

export class InsufficientPoolError extends SelectionError {
  constructor(details: InsufficientPoolDetails) {
    super(
      `Insufficient eligible questions: requested ${details.requested}, eligible ${details.eligible}`,
      409,
      'INSUFFICIENT_QUESTION_POOL',
      { ...details },
    );
  }
}
