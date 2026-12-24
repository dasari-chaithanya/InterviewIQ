import { prisma } from '../../config/database';
import { InterviewSession, InterviewAnswer, Prisma, InterviewStatus } from '@prisma/client';

export class InterviewRuntimeRepository {
  async getSessionWithQuestions(sessionId: string): Promise<any | null> {
    return prisma.interviewSession.findUnique({
      where: { id: sessionId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
        answers: true,
      },
    });
  }

  async updateSessionRuntime(sessionId: string, data: Prisma.InterviewSessionUpdateInput): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id: sessionId },
      data,
    });
  }
}

export class InterviewAnswerRepository {
  async upsertAnswer(
    sessionId: string,
    questionId: string,
    data: Omit<Prisma.InterviewAnswerUncheckedCreateInput, 'id' | 'sessionId' | 'questionId'>
  ): Promise<InterviewAnswer> {
    return prisma.interviewAnswer.upsert({
      where: {
        sessionId_questionId: {
          sessionId,
          questionId,
        },
      },
      update: data,
      create: {
        sessionId,
        questionId,
        ...data,
      },
    });
  }

  async getAnswer(sessionId: string, questionId: string): Promise<InterviewAnswer | null> {
    return prisma.interviewAnswer.findUnique({
      where: {
        sessionId_questionId: {
          sessionId,
          questionId,
        },
      },
    });
  }
}
