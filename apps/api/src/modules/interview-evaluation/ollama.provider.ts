import { InterviewEvaluationProvider } from './evaluation.provider';
import { EvaluationResult } from './types';
import type { StructuredClient } from '../../lib/ai/ai.types';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { AnswerGrade, gradeAnswer } from './answer.grader';
import { readReference } from './grading.reference';
import { z } from 'zod';

const score = z.number().int().min(0).max(100);

const InterviewReviewSchema = z.object({
  communicationScore: score,
  problemSolvingScore: score,
  confidenceScore: score,
  timeManagementScore: score,
  summary: z.string(),
  strengths: z.array(z.string()).max(5),
  weaknesses: z.array(z.string()).max(5),
  recommendations: z.array(z.string()).max(5),
});

/** The full EvaluationResult contract, checked before anything is saved. */
export const LocalInterviewEvaluationSchema = InterviewReviewSchema.extend({
  overallScore: score,
  technicalScore: score,
  communicationScore: score.nullable(),
  problemSolvingScore: score.nullable(),
  confidenceScore: score.nullable(),
  timeManagementScore: score.nullable(),
  questionBreakdown: z.array(z.object({ questionId: z.string(), score, feedback: z.string() })),
});

/**
 * Candidate-safe follow-up exchanges from Phase 4A answer metadata.
 * Returns {question, answer} pairs; entries recorded before the question
 * text was persisted fall back to a generic label (never IDs).
 */
export function readFollowUps(answer: any): { question: string; answer: string }[] {
  const raw = answer && typeof answer === 'object' ? (answer as { metadata?: unknown }).metadata : null;
  const list =
    raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>)['followUps'])
      ? ((raw as Record<string, unknown>)['followUps'] as Record<string, unknown>[])
      : [];
  return list
    .filter((e) => typeof e?.['transcript'] === 'string')
    .map((e) => ({
      question:
        typeof e['question'] === 'string' && (e['question'] as string).length > 0
          ? (e['question'] as string)
          : 'Follow-up question',
      answer: e['transcript'] as string,
    }));
}

/**
 * Evaluates an interview in two steps.
 *
 * 1. Each answer is graded in a call of its own against the expected answer and the
 *    rubric that were frozen into the session. The overall and technical scores are
 *    averages of those grades, worked out here and not by the model.
 * 2. One more call writes the review: communication, summary and advice. It sees the
 *    grades, but never the expected answers.
 *
 * For a voice interview the answer text is the speech transcript, and follow-ups are
 * read from InterviewAnswer.metadata.followUps. Failures are loud: there is no mock.
 */
export class OllamaInterviewEvaluationProvider implements InterviewEvaluationProvider {
  constructor(private readonly client: StructuredClient = ollamaClient) {}

  async evaluateInterview(session: any, questions: any[], answers: any[]): Promise<EvaluationResult> {
    const grades: AnswerGrade[] = [];
    for (const question of questions) {
      const answer = answers.find((a) => a.questionId === question.id);
      const text = typeof answer?.answer === 'string' ? answer.answer : '';
      grades.push(await gradeAnswer(question, text, readFollowUps(answer), this.client));
    }

    const isBehavioral = session?.interviewType === 'BEHAVIORAL';
    const technical = grades.filter((_, i) => String(questions[i].type).toUpperCase() !== 'BEHAVIORAL');
    return {
      ...(await this.review(isBehavioral, questions, answers, grades)),
      overallScore: averageScore(grades),
      technicalScore: averageScore(technical.length > 0 ? technical : grades),
      questionBreakdown: grades.map((grade, i) => ({ questionId: questions[i].id, ...grade })),
    };
  }

  private async review(isBehavioral: boolean, questions: any[], answers: any[], grades: AnswerGrade[]) {
    const isExplained = questions.some(
      (question) =>
        readReference(question).correctOption === null &&
        answers.some((a) => a.questionId === question.id && (a.answer?.trim() || readFollowUps(a).length > 0)),
    );
    if (!isExplained) return reviewWithoutExplanations(questions, grades);
    return this.client.generateStructured({
      prompt: isBehavioral
        ? PromptRegistry.INTERVIEW_EVALUATION_BEHAVIORAL_LOCAL
        : PromptRegistry.INTERVIEW_EVALUATION_TECHNICAL_LOCAL,
      schema: InterviewReviewSchema,
      temperature: 0.2,
      variables: { qaPairs: buildEvaluationQaPairs(questions, answers, grades) },
    });
  }
}

function averageScore(grades: AnswerGrade[]): number {
  if (grades.length === 0) return 0;
  return Math.round(grades.reduce((sum, grade) => sum + grade.score, 0) / grades.length);
}

/** Nothing was explained in words, so there is nothing for a model to judge. */
function reviewWithoutExplanations(questions: any[], grades: AnswerGrade[]) {
  const skillsWhere = (isRight: boolean) => [
    ...new Set(
      questions
        .filter((_, i) => grades[i].score === 100 === isRight)
        .flatMap((question) => (Array.isArray(question.metadata?.skills) ? question.metadata.skills : []) as string[]),
    ),
  ];
  const right = grades.filter((grade) => grade.score === 100).length;
  const weak = skillsWhere(false);
  return {
    communicationScore: null,
    problemSolvingScore: null,
    confidenceScore: null,
    timeManagementScore: null,
    summary: `You got ${right} of ${questions.length} questions right.`,
    strengths: skillsWhere(true).filter((skill) => !weak.includes(skill)),
    weaknesses: weak,
    recommendations: weak.map((skill) => `Review ${skill} and try another quick check.`),
  };
}

/**
 * Deterministic evaluation input construction (Phase 4B/4C).
 * Exported for calibration tests: every input variant (strong, weak,
 * partial, unanswered, missing transcript, follow-up, capped chains) is
 * asserted here without requiring a live model.
 */
export function buildEvaluationQaPairs(questions: any[], answers: any[], grades: AnswerGrade[] = []): string {
  return questions.map((q, index) => {
    const prompt = [q.title, q.description].filter(Boolean).join('\n');
    const a = answers.find(ans => ans.questionId === q.id);
    const answerText = a && typeof a.answer === 'string' && a.answer.trim().length > 0
      ? a.answer
      : null;
    const lines = [
      `Question ${index + 1} (${q.type || 'General'}, ${q.difficulty || 'MEDIUM'}): ${prompt}`,
      `Candidate answer: ${answerText ?? 'No answer provided'}`,
    ];
    // Voice follow-up conversation (Phase 4A metadata): part of this
    // question, never a separate question.
    const followUps = readFollowUps(a);
    for (const fu of followUps) {
      lines.push(`Follow-up asked: ${fu.question}`);
      lines.push(`Candidate follow-up answer: ${fu.answer}`);
    }
    if (a && typeof a.durationSeconds === 'number') {
      lines.push(`Time spent: ${a.durationSeconds}s`);
    }
    if (grades[index]) {
      lines.push(`Grade: ${grades[index].score}/100. ${grades[index].feedback}`);
    }
    return lines.join('\n');
  }).join('\n\n');
}
