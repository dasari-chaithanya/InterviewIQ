import { checkEvaluationConsistency, EvaluationConsistencyError } from '../../src/modules/interview-evaluation/evaluation.consistency';

const FULL = {
  overallScore: 70,
  communicationScore: 72,
  technicalScore: 68,
  problemSolvingScore: 71,
  confidenceScore: 69,
  timeManagementScore: 73,
  summary: 'Decent.',
  strengths: ['a'],
  weaknesses: ['b'],
  recommendations: ['c'],
  questionBreakdown: [
    { questionId: 'model-says-1', score: 70, feedback: 'Good.' },
    { questionId: 'model-says-2', score: 60, feedback: 'Thin.' },
  ],
};

describe('Evaluation consistency gate (Phase 4C)', () => {
  it('accepts a complete result and remaps breakdown IDs by order', () => {
    const { result, questionIds } = checkEvaluationConsistency(FULL, ['real-q1', 'real-q2']);
    expect(questionIds).toEqual(['real-q1', 'real-q2']);
    expect(result.questionBreakdown).toHaveLength(2);
    expect(result.questionBreakdown[0]).toMatchObject({ questionId: 'real-q1', score: 70 });
    expect(result.questionBreakdown[1]).toMatchObject({ questionId: 'real-q2', score: 60 });
    // Scores and text survive untouched.
    expect(result.overallScore).toBe(70);
    expect(result.summary).toBe('Decent.');
  });

  it('rejects breakdown length mismatches (dropped or phantom questions)', () => {
    expect(() => checkEvaluationConsistency({ ...FULL, questionBreakdown: [FULL.questionBreakdown[0]] }, ['q1', 'q2']))
      .toThrow(EvaluationConsistencyError);
    expect(() =>
      checkEvaluationConsistency(
        { ...FULL, questionBreakdown: [...FULL.questionBreakdown, { questionId: 'x', score: 1, feedback: 'z' }] },
        ['q1', 'q2'],
      ),
    ).toThrow(EvaluationConsistencyError);
  });

  it('rejects out-of-range scores and mistyped fields', () => {
    expect(() => checkEvaluationConsistency({ ...FULL, overallScore: 101 }, ['q1', 'q2']))
      .toThrow(EvaluationConsistencyError);
    expect(() => checkEvaluationConsistency({ ...FULL, strengths: 'great' }, ['q1', 'q2']))
      .toThrow(EvaluationConsistencyError);
    const missing = { ...FULL } as Record<string, unknown>;
    delete missing.summary;
    expect(() => checkEvaluationConsistency(missing, ['q1', 'q2'])).toThrow(EvaluationConsistencyError);
  });

  it('rejects malformed payloads without persisting anything', () => {
    expect(() => checkEvaluationConsistency(null, ['q1'])).toThrow(EvaluationConsistencyError);
    expect(() => checkEvaluationConsistency('text', ['q1'])).toThrow(EvaluationConsistencyError);
  });
});
