import { z } from 'zod';
import type { StructuredClient } from '../../lib/ai/ai.types';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { describeReference, GradingReference, readReference } from './grading.reference';

export interface GradableQuestion {
  type?: string | null;
  difficulty?: string | null;
  title: string;
  description?: string | null;
  metadata?: unknown;
}

export interface FollowUp {
  question: string;
  answer: string;
}

export interface AnswerGrade {
  /** 0 to 100. */
  score: number;
  feedback: string;
}

// The feedback comes first so that the model commits to its reasons before the number.
const AnswerGradeSchema = z.object({
  feedback: z.string(),
  score: z.number().int().min(0).max(10),
});

/** Grades one answer against the question's own reference, apart from the other answers. */
export async function gradeAnswer(
  question: GradableQuestion,
  answer: string,
  followUps: FollowUp[] = [],
  client: StructuredClient = ollamaClient,
): Promise<AnswerGrade> {
  if (!answer.trim() && followUps.length === 0) {
    return { score: 0, feedback: 'No answer was given.' };
  }
  const reference = readReference(question);
  if (reference.correctOption !== null) return gradeChoice(reference, answer);

  const spoken = followUps.flatMap((f) => [`Interviewer's follow-up: ${f.question}`, `Answer: ${f.answer}`]);
  const grade = await client.generateStructured({
    prompt: PromptRegistry.ANSWER_GRADING_LOCAL,
    schema: AnswerGradeSchema,
    temperature: 0,
    variables: {
      type: question.type || 'General',
      difficulty: question.difficulty || 'MEDIUM',
      question: [question.title, question.description].filter(Boolean).join('\n'),
      reference: describeReference(reference),
      answer: [answer.trim(), ...spoken].filter(Boolean).join('\n').replace(/<\/?answer>/gi, ''),
    },
  });
  return { score: grade.score * 10, feedback: grade.feedback };
}

/** A multiple-choice answer is right or wrong, so no model is asked. */
export function gradeChoice(reference: GradingReference, answer: string): AnswerGrade {
  const chosen = findChoice(reference.options, answer);
  const correct = reference.options[reference.correctOption!];
  if (chosen === reference.correctOption) return { score: 100, feedback: 'Correct.' };
  const why = reference.interviewerNote ? ` ${reference.interviewerNote}` : '';
  return {
    score: 0,
    feedback: `${chosen === null ? 'This did not match one of the choices.' : 'Not correct.'} The answer is: ${correct}.${why}`,
  };
}

/** Accepts "B", "b)", "Option B", "B. some text" and the text of an option. */
function findChoice(options: string[], answer: string): number | null {
  const given = answer.trim().toLowerCase();
  const byText = options.findIndex((option) => option.trim().toLowerCase() === given);
  if (byText !== -1) return byText;
  const letter = /^(?:option\s+)?\(?([a-z])(?:[.):]|\s*$)/.exec(given)?.[1];
  const index = letter ? letter.charCodeAt(0) - 'a'.charCodeAt(0) : -1;
  return options[index] !== undefined ? index : null;
}
