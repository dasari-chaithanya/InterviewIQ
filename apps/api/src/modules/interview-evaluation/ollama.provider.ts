import { InterviewEvaluationProvider } from './evaluation.provider';
import { EvaluationResult } from './types';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { z } from 'zod';

/**
 * Full EvaluationResult contract. The previous OpenAI schema omitted
 * confidenceScore, timeManagementScore and renamed summary/weaknesses/
 * recommendations, which persisted as undefined — this schema matches the
 * contract exactly so every persisted field is populated.
 */
export const LocalInterviewEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  communicationScore: z.number().min(0).max(100),
  technicalScore: z.number().min(0).max(100),
  problemSolvingScore: z.number().min(0).max(100),
  confidenceScore: z.number().min(0).max(100),
  timeManagementScore: z.number().min(0).max(100),
  summary: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  recommendations: z.array(z.string()),
  questionBreakdown: z.array(z.object({
    questionId: z.string(),
    score: z.number().min(0).max(100),
    feedback: z.string()
  }))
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
 * Local interview evaluation through Ollama. Reads the actual persisted
 * question representation (title/description — InterviewQuestion has no
 * `question` field) and returns the complete EvaluationResult contract.
 *
 * Phase 4B voice integration: the candidate answer text IS the voice
 * transcript (the voice-turn service persists STT transcripts as answers),
 * and follow-up exchanges are read from InterviewAnswer.metadata.followUps.
 * Only candidate-safe fields are sent: title, description, type,
 * difficulty, answer text, follow-up transcripts, timing. Never database
 * IDs, expected answers, rubrics, or bank internals (InterviewQuestion
 * carries none of those; sourceQuestionId/metadata are excluded here).
 * Failures are loud: no mock fallback is produced here.
 */
export class OllamaInterviewEvaluationProvider implements InterviewEvaluationProvider {
  async evaluateInterview(session: any, questions: any[], answers: any[]): Promise<EvaluationResult> {
    const qaPairs = buildEvaluationQaPairs(questions, answers);

    const isBehavioral = session && session.interviewType === 'BEHAVIORAL';

    return ollamaClient.generateStructured<EvaluationResult>({
      prompt: isBehavioral
        ? PromptRegistry.INTERVIEW_EVALUATION_BEHAVIORAL_LOCAL
        : PromptRegistry.INTERVIEW_EVALUATION_TECHNICAL_LOCAL,
      schema: LocalInterviewEvaluationSchema,
      temperature: 0.2,
      variables: { qaPairs }
    });
  }
}

/**
 * Deterministic evaluation input construction (Phase 4B/4C).
 * Exported for calibration tests: every input variant (strong, weak,
 * partial, unanswered, missing transcript, follow-up, capped chains) is
 * asserted here without requiring a live model.
 */
export function buildEvaluationQaPairs(questions: any[], answers: any[]): string {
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
    return lines.join('\n');
  }).join('\n\n');
}
