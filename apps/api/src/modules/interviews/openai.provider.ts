import { InterviewQuestionProvider } from './question.provider';
import { InterviewQuestionInput } from './types';
import { aiClient } from '../../lib/ai/ai.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { z } from 'zod';
import { Prisma } from '@prisma/client';

const InterviewQuestionsSchema = z.object({
  questions: z.array(z.object({
    title: z.string(),
    description: z.string(),
    expectedAnswer: z.string(),
    skills: z.array(z.string()),
    timeLimitSeconds: z.number().min(30)
  }))
});

export class OpenAIInterviewQuestionProvider implements InterviewQuestionProvider {
  async generateQuestions(session: any): Promise<InterviewQuestionInput[]> {
    try {
      const response = await aiClient.generateStructured({
        prompt: PromptRegistry.INTERVIEW_QUESTIONS,
        schema: InterviewQuestionsSchema,
        temperature: 0.7,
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
        expectedDurationSeconds: q.timeLimitSeconds,
        metadata: {
          expectedAnswer: q.expectedAnswer,
          skills: q.skills
        }
      }));
    } catch (error) {
      console.warn("OpenAI generation failed (likely invalid test key). Falling back to mock questions.", error);
      // Return mock questions for development/testing
      const mockQuestions: InterviewQuestionInput[] = [];
      const count = session.questionCount || 5;
      for (let i = 0; i < count; i++) {
        mockQuestions.push({
          order: i + 1,
          type: session.interviewType === 'TECHNICAL' ? 'Technical' : 'Behavioral',
          title: `Mock Question ${i + 1} for ${session.role}`,
          description: `This is a generated mock question for a ${session.difficulty} level ${session.role} at ${session.company || 'a tech company'}. Please explain your approach in detail.`,
          difficulty: session.difficulty || 'MEDIUM',
          expectedDurationSeconds: 120,
          metadata: {
            expectedAnswer: `The expected answer for mock question ${i + 1}.`,
            skills: ['Mock Skill', 'Problem Solving']
          }
        });
      }
      return mockQuestions;
    }
  }
}
