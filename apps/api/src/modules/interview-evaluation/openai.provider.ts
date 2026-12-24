import { InterviewEvaluationProvider } from './evaluation.provider';
import { EvaluationResult } from './types';
import { aiClient } from '../../lib/ai/ai.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { z } from 'zod';

const InterviewEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  communicationScore: z.number().min(0).max(100),
  technicalScore: z.number().min(0).max(100),
  problemSolvingScore: z.number().min(0).max(100),
  feedbackSummary: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  detailedFeedback: z.array(z.object({
    questionId: z.string(),
    score: z.number().min(0).max(100),
    feedback: z.string()
  }))
});

export class OpenAIInterviewEvaluationProvider implements InterviewEvaluationProvider {
  async evaluateInterview(session: any, questions: any[], answers: any[]): Promise<EvaluationResult> {
    const qaPairs = questions.map(q => {
      const a = answers.find(ans => ans.questionId === q.id);
      return `Q: ${q.question}\nA: ${a ? a.answer : 'No answer provided'}`;
    }).join('\n\n');

    return aiClient.generateStructured<EvaluationResult>({
      prompt: PromptRegistry.INTERVIEW_EVALUATION,
      schema: InterviewEvaluationSchema as unknown as z.ZodType<EvaluationResult>,
      variables: {
        qaPairs
      }
    });
  }
}
