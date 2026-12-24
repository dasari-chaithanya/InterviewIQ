/**
 * What the interviewer knows about a question. It comes from the metadata that was
 * frozen into the session when the question was picked or generated, and it must
 * never be part of a candidate-facing response.
 */
export interface GradingReference {
  expectedAnswer: string | null;
  criteria: string[];
  interviewerNote: string | null;
  options: string[];
  correctOption: number | null;
}

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => text(v) !== null) : [];

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

export function readReference(question: { metadata?: unknown }): GradingReference {
  const metadata = record(question.metadata);
  const rubric = metadata['rubric'];
  const options = texts(metadata['options']);
  const correct = metadata['correctOption'];
  return {
    expectedAnswer: text(metadata['expectedAnswer']),
    criteria: typeof rubric === 'string' ? texts([rubric]) : texts(record(rubric)['criteria']),
    interviewerNote: text(metadata['interviewerNote']),
    options,
    correctOption: typeof correct === 'number' && options[correct] !== undefined ? correct : null,
  };
}

export function describeReference(reference: GradingReference): string {
  const parts: string[] = [];
  if (reference.expectedAnswer) parts.push(`Reference answer:\n${reference.expectedAnswer}`);
  if (reference.criteria.length > 0) {
    parts.push(`A strong answer covers:\n${reference.criteria.map((c) => `- ${c}`).join('\n')}`);
  }
  if (reference.interviewerNote) parts.push(`Note for the interviewer: ${reference.interviewerNote}`);
  return parts.length > 0
    ? parts.join('\n\n')
    : 'There is no reference for this question. Judge it on your own knowledge.';
}
