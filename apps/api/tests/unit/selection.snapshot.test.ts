import { Difficulty, QuestionType } from '@prisma/client';
import { buildSnapshot } from '../../src/modules/question-bank/selection/snapshot.builder';

describe('Snapshot builder (QB-5B)', () => {
  const source = {
    id: 'q-1',
    prompt: 'What is a closure?',
    type: QuestionType.MCQ,
    difficulty: Difficulty.MEDIUM,
    estimatedSeconds: 90,
    expectedAnswer: 'A function plus its lexical scope.',
    rubric: { criteria: ['definition'] },
    explanation: 'Closures capture scope.',
    metadata: { options: ['A function with its scope', 'A loop'], correctOption: 0 },
    codingProblemSlug: null,
    version: 3,
    skillSlugs: ['javascript'],
    topicSlugs: ['closures'],
  };

  it('copies title from prompt', () => {
    expect(buildSnapshot(source, { order: 1, roleSlug: 'frontend-engineer', seed: 5 }).title).toBe(
      'What is a closure?',
    );
  });

  it('shows the choices and keeps the explanation and the right choice in metadata', () => {
    const snapshot = buildSnapshot(source, { order: 1, roleSlug: 'frontend-engineer', seed: 5 });
    expect(snapshot.description).toBe('A. A function with its scope\nB. A loop');
    expect(snapshot.metadata).toMatchObject({
      interviewerNote: 'Closures capture scope.',
      options: ['A function with its scope', 'A loop'],
      correctOption: 0,
    });
  });

  it('never shows the explanation of an open question', () => {
    const snapshot = buildSnapshot(
      { ...source, type: QuestionType.TECHNICAL, metadata: null },
      { order: 1, roleSlug: 'frontend-engineer', seed: 5 },
    );
    expect(snapshot.description).toBe('');
    expect(snapshot.metadata).toMatchObject({ interviewerNote: 'Closures capture scope.' });
  });

  it('falls back to empty description and 120s duration when null', () => {
    const snapshot = buildSnapshot(
      { ...source, explanation: null, metadata: null, estimatedSeconds: null },
      { order: 2, roleSlug: 'frontend-engineer', seed: 5 },
    );
    expect(snapshot.description).toBe('');
    expect(snapshot.expectedDurationSeconds).toBe(120);
    expect(snapshot.order).toBe(2);
  });

  it('copies difficulty and enum type name', () => {
    const snapshot = buildSnapshot(source, { order: 1, roleSlug: 'frontend-engineer', seed: 5 });
    expect(snapshot.difficulty).toBe(Difficulty.MEDIUM);
    expect(snapshot.type).toBe('MCQ');
  });

  it('records sourceQuestionId and sourceVersion', () => {
    const snapshot = buildSnapshot(source, { order: 1, roleSlug: 'frontend-engineer', seed: 5 });
    expect(snapshot.sourceQuestionId).toBe('q-1');
    expect(snapshot.sourceVersion).toBe(3);
  });

  it('freezes metadata with answer, rubric, skills, topics, role and seed', () => {
    const snapshot = buildSnapshot(source, { order: 1, roleSlug: 'frontend-engineer', seed: 5 });
    expect(snapshot.metadata).toMatchObject({
      skills: ['javascript'],
      topics: ['closures'],
      expectedAnswer: 'A function plus its lexical scope.',
      rubric: { criteria: ['definition'] },
      codingProblemSlug: null,
      roleSlug: 'frontend-engineer',
      seed: 5,
    });
  });

  it('does not share array references with the source', () => {
    const snapshot = buildSnapshot(source, { order: 1, roleSlug: 'frontend-engineer', seed: 5 });
    expect(snapshot.metadata['skills']).not.toBe(source.skillSlugs);
    expect(snapshot.metadata['skills']).toEqual(source.skillSlugs);
  });
});
