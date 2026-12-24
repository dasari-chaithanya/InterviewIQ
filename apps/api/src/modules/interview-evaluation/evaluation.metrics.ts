/**
 * Deterministic interview metrics (Phase 4B).
 *
 * Pure backend computation — the LLM must never fabricate these. Counts,
 * completion, timing and follow-up statistics come only from persisted rows.
 */
export interface EvaluationMetrics {
  totalQuestions: number;
  answeredQuestions: number;
  unansweredQuestions: number;
  /** 0-100 completion percentage. */
  completionRate: number;
  /** 0-1 fraction of questions with a recorded answer. */
  answerCoverage: number;
  /** Sum of persisted per-answer durations, seconds. */
  durationSeconds: number;
  /** Mean answer duration over answered questions, seconds (0 when none). */
  averageAnswerDurationSeconds: number;
  /** Wall-clock interview duration from session timestamps, seconds (0 when unavailable). */
  interviewDurationSeconds: number;
  /** Total recorded follow-up answers across all questions. */
  followUpCount: number;
  /** Number of questions with at least one recorded follow-up. */
  questionsWithFollowUps: number;
  /** Number of questions where a follow-up was requested (answered or not). */
  questionsRequiringFollowUp: number;
  /** Persisted voice turns across the session (transcript availability signal). */
  voiceTurnCount: number;
  /** Answers backed by a recorded voice turn. */
  transcriptsAvailable: number;
  typeDistribution: Record<string, number>;
  difficultyDistribution: Record<string, number>;
}

interface MetricAnswer {
  questionId: string;
  answer?: string | null;
  durationSeconds?: number | null;
  metadata?: unknown;
}

interface MetricQuestion {
  id: string;
  type?: string | null;
  difficulty?: string | null;
}

export interface MetricSession {
  startedAt?: Date | string | null;
  endedAt?: Date | string | null;
  lastActivityAt?: Date | string | null;
}

function followUpTotal(metadata: unknown): number {
  if (metadata && typeof metadata === 'object' && Array.isArray((metadata as Record<string, unknown>)['followUps'])) {
    return ((metadata as Record<string, unknown>)['followUps'] as unknown[]).length;
  }
  return 0;
}

function followUpRequested(metadata: unknown): boolean {
  return !!(
    metadata &&
    typeof metadata === 'object' &&
    (metadata as Record<string, unknown>)['followUpRequested'] === true
  );
}

function hasVoiceTurn(metadata: unknown): boolean {
  return !!(
    metadata &&
    typeof metadata === 'object' &&
    typeof (metadata as Record<string, unknown>)['voiceTurnId'] === 'string'
  );
}

function voiceTurns(metadata: unknown): number {
  const n =
    metadata && typeof metadata === 'object'
      ? (metadata as Record<string, unknown>)['voiceTurnCount']
      : undefined;
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
}

function toMs(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function computeEvaluationMetrics(
  questions: MetricQuestion[],
  answers: MetricAnswer[],
  session?: MetricSession | null,
): EvaluationMetrics {
  const byQuestion = new Map(answers.map((a) => [a.questionId, a]));
  let answered = 0;
  let durationSeconds = 0;
  let followUpCount = 0;
  let questionsWithFollowUps = 0;
  let questionsRequiringFollowUp = 0;
  let voiceTurnCount = 0;
  let transcriptsAvailable = 0;
  const typeDistribution: Record<string, number> = {};
  const difficultyDistribution: Record<string, number> = {};

  for (const q of questions) {
    typeDistribution[String(q.type ?? 'General')] = (typeDistribution[String(q.type ?? 'General')] ?? 0) + 1;
    difficultyDistribution[String(q.difficulty ?? 'MEDIUM')] =
      (difficultyDistribution[String(q.difficulty ?? 'MEDIUM')] ?? 0) + 1;
    const a = byQuestion.get(q.id);
    if (a && typeof a.answer === 'string' && a.answer.trim().length > 0) answered += 1;
    if (a && typeof a.durationSeconds === 'number') durationSeconds += a.durationSeconds;
    const fu = a ? followUpTotal(a.metadata) : 0;
    followUpCount += fu;
    if (fu > 0) questionsWithFollowUps += 1;
    if (a && followUpRequested(a.metadata)) questionsRequiringFollowUp += 1;
    voiceTurnCount += a ? voiceTurns(a.metadata) : 0;
    if (a && hasVoiceTurn(a.metadata)) transcriptsAvailable += 1;
  }

  const total = questions.length;
  const startMs = toMs(session?.startedAt);
  const endMs = toMs(session?.endedAt) ?? toMs(session?.lastActivityAt);
  const interviewDurationSeconds =
    startMs !== null && endMs !== null && endMs >= startMs ? Math.round((endMs - startMs) / 1000) : 0;
  return {
    totalQuestions: total,
    answeredQuestions: answered,
    unansweredQuestions: total - answered,
    completionRate: total === 0 ? 0 : Math.round((answered / total) * 100),
    answerCoverage: total === 0 ? 0 : Math.round((answered / total) * 100) / 100,
    durationSeconds,
    averageAnswerDurationSeconds: answered === 0 ? 0 : Math.round((durationSeconds / answered) * 10) / 10,
    interviewDurationSeconds,
    followUpCount,
    questionsWithFollowUps,
    questionsRequiringFollowUp,
    voiceTurnCount,
    transcriptsAvailable,
    typeDistribution,
    difficultyDistribution,
  };
}
