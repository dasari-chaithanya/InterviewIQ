import { buildEvaluationQaPairs } from '../../src/modules/interview-evaluation/ollama.provider';

const Q = (id: string, type = 'Technical', difficulty = 'MEDIUM') => ({
  id,
  title: `Title ${id}`,
  description: `Description ${id}.`,
  type,
  difficulty,
});

const A = (questionId: string, answer: string, metadata: unknown = {}, durationSeconds = 30) => ({
  questionId,
  answer,
  durationSeconds,
  metadata,
});

/**
 * Phase 4C calibration: evaluation INPUT construction for every answer
 * shape. The model judges only what these builders emit.
 */
describe('Evaluation input calibration (Phase 4C)', () => {
  it('strong answer is presented with full evidence', () => {
    const pairs = buildEvaluationQaPairs(
      [Q('q1')],
      [A('q1', 'A closure captures lexical scope; here is how it works in detail with examples.')],
    );
    expect(pairs).toContain('A closure captures lexical scope');
    expect(pairs).toContain('Question 1 (Technical, MEDIUM)');
    expect(pairs).toContain('Time spent: 30s');
  });

  it('weak answer is presented verbatim without embellishment', () => {
    const pairs = buildEvaluationQaPairs([Q('q1')], [A('q1', 'idk maybe something')]);
    expect(pairs).toContain('idk maybe something');
  });

  it('partial answer is presented as-is', () => {
    const pairs = buildEvaluationQaPairs([Q('q1')], [A('q1', 'Closures are functions...')]);
    expect(pairs).toContain('Closures are functions...');
  });

  it('unanswered question is explicit, never filled in', () => {
    const pairs = buildEvaluationQaPairs([Q('q1'), Q('q2', 'Behavioral', 'HARD')], [A('q1', 'Answered.')]);
    expect(pairs).toContain('No answer provided');
    expect(pairs).toContain('Question 2 (Behavioral, HARD)');
    expect(pairs.match(/Question \d+ \(/g)).toHaveLength(2);
  });

  it('missing/blank transcript is treated as unanswered', () => {
    const pairs = buildEvaluationQaPairs([Q('q1')], [A('q1', '   ')]);
    expect(pairs).toContain('No answer provided');
  });

  it('follow-up exchange stays attached to its parent question', () => {
    const pairs = buildEvaluationQaPairs(
      [Q('q1'), Q('q2')],
      [
        A('q1', 'Main answer.', {
          followUps: [{ turnId: 't2', transcript: 'Follow-up answer.', question: 'Give an example?' }],
        }),
      ],
    );
    expect(pairs).toContain('Follow-up asked: Give an example?');
    expect(pairs).toContain('Candidate follow-up answer: Follow-up answer.');
    // Still exactly two question blocks: follow-ups never become questions.
    expect(pairs.match(/Question \d+ \(/g)).toHaveLength(2);
  });

  it('capped follow-up chains contribute at most the recorded entries', () => {
    const pairs = buildEvaluationQaPairs(
      [Q('q1')],
      [
        A('q1', 'Main.', {
          followUps: [
            { turnId: 't2', transcript: 'First follow-up answer.', question: 'Q?' },
          ],
        }),
      ],
    );
    expect(pairs.match(/Follow-up asked:/g)).toHaveLength(1);
    // Internal turn/record IDs are never emitted (q1 appears only because
    // the fixture title legitimately contains it as question text).
    expect(pairs).not.toContain('t2');
  });

  it('never emits database IDs or bank internals', () => {
    const pairs = buildEvaluationQaPairs(
      [{ ...Q('q1'), sourceQuestionId: 'bank-1', metadata: { rubric: 'x' }, expectedAnswer: 'y' }],
      [A('q1', 'Answer.')],
    );
    for (const leaked of ['expectedAnswer', 'rubric', 'correctOption', 'sourceQuestionId', 'createdById', 'bank-1']) {
      expect(pairs).not.toContain(leaked);
    }
  });
});
