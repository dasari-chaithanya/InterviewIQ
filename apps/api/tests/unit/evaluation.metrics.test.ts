import { computeEvaluationMetrics } from '../../src/modules/interview-evaluation/evaluation.metrics';

describe('Deterministic evaluation metrics (Phase 4B)', () => {
  const questions = [
    { id: 'q1', type: 'Technical', difficulty: 'MEDIUM' },
    { id: 'q2', type: 'Behavioral', difficulty: 'HARD' },
    { id: 'q3', type: 'Technical', difficulty: 'EASY' },
  ];

  it('counts answered/unanswered and completion honestly', () => {
    const m = computeEvaluationMetrics(questions, [
      { questionId: 'q1', answer: '  has text  ', durationSeconds: 60, metadata: {} },
      { questionId: 'q2', answer: '   ', durationSeconds: 10, metadata: {} },
    ]);
    expect(m).toMatchObject({
      totalQuestions: 3,
      answeredQuestions: 1,
      unansweredQuestions: 2,
      completionRate: 33,
      durationSeconds: 70,
    });
  });

  it('counts follow-ups without inflating question totals', () => {
    const m = computeEvaluationMetrics(questions, [
      {
        questionId: 'q1',
        answer: 'main',
        durationSeconds: 30,
        metadata: { followUps: [{ turnId: 't1' }, { turnId: 't2' }] },
      },
      { questionId: 'q2', answer: 'other', durationSeconds: 20, metadata: { followUps: [] } },
    ]);
    expect(m.totalQuestions).toBe(3);
    expect(m.followUpCount).toBe(2);
    expect(m.questionsWithFollowUps).toBe(1);
  });

  it('builds type and difficulty distributions', () => {
    const m = computeEvaluationMetrics(questions, []);
    expect(m.typeDistribution).toEqual({ Technical: 2, Behavioral: 1 });
    expect(m.difficultyDistribution).toEqual({ MEDIUM: 1, HARD: 1, EASY: 1 });
    expect(m.completionRate).toBe(0);
  });

  it('handles empty sessions without NaN', () => {
    const m = computeEvaluationMetrics([], []);
    expect(m).toMatchObject({ totalQuestions: 0, completionRate: 0, durationSeconds: 0, followUpCount: 0 });
  });

  it('computes duration, averages, voice signals and coverage', () => {
    const m = computeEvaluationMetrics(
      questions,
      [
        { questionId: 'q1', answer: 'has text', durationSeconds: 60, metadata: { voiceTurnId: 't1', voiceTurnCount: 2, followUpRequested: true, followUps: [{ turnId: 't2' }] } },
        { questionId: 'q2', answer: 'other', durationSeconds: 30, metadata: {} },
      ],
      { startedAt: new Date('2026-01-01T10:00:00Z'), endedAt: new Date('2026-01-01T10:05:00Z') },
    );
    expect(m).toMatchObject({
      durationSeconds: 90,
      averageAnswerDurationSeconds: 45,
      interviewDurationSeconds: 300,
      voiceTurnCount: 2,
      transcriptsAvailable: 1,
      questionsRequiringFollowUp: 1,
      answerCoverage: 0.67,
    });
  });

  it('tolerates missing session timestamps', () => {
    const m = computeEvaluationMetrics([{ id: 'q1' }], [{ questionId: 'q1', answer: 'x' }], null);
    expect(m.interviewDurationSeconds).toBe(0);
    expect(m.averageAnswerDurationSeconds).toBe(0);
  });
});
