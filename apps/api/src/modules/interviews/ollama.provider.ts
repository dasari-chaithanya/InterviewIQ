import { InterviewQuestionProvider } from './question.provider';
import { InterviewQuestionInput } from './types';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { z } from 'zod';

const questionsSchema = (count: number) => z.object({
  questions: z.array(z.object({
    title: z.string(),
    description: z.string(),
    expectedAnswer: z.string(),
    skills: z.array(z.string()).max(4),
  })).length(count)
});

/**
 * Local question generation through Ollama. Same input/output contract as
 * the OpenAI provider, but failures are loud: no mock fallback is produced
 * here, so misconfiguration surfaces instead of fake questions.
 */
export class OllamaInterviewQuestionProvider implements InterviewQuestionProvider {
  async generateQuestions(session: any): Promise<InterviewQuestionInput[]> {
    const response = await ollamaClient.generateStructured({
      prompt: PromptRegistry.INTERVIEW_QUESTIONS_LOCAL,
      schema: questionsSchema(session.questionCount),
      temperature: 0.3,
      variables: {
        role: session.role,
        company: session.company || 'a tech company',
        difficulty: session.difficulty,
        focusAreas: JSON.stringify(session.focusAreas || []),
        questionCount: session.questionCount.toString(),
        resumeText: 'Not provided in this context'
      }
    });

    return response.questions.map((q: any, index: number) => ({
      order: index + 1,
      type: session.interviewType === 'TECHNICAL' ? 'Technical' : (session.interviewType === 'BEHAVIORAL' ? 'Behavioral' : 'Mixed'),
      title: q.title,
      description: q.description,
      difficulty: session.difficulty,
      // The model is bad at estimating time, so the interview is split evenly.
      expectedDurationSeconds: Math.floor((session.durationMinutes * 60) / session.questionCount),
      metadata: {
        expectedAnswer: q.expectedAnswer,
        skills: q.skills
      }
    }));
  }
}
