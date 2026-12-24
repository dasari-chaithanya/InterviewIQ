import { prisma } from '../../config/database';
import { InterviewEvaluation, Prisma, EvaluationStatus } from '@prisma/client';

export class InterviewEvaluationRepository {
  async create(data: Prisma.InterviewEvaluationUncheckedCreateInput): Promise<InterviewEvaluation> {
    return prisma.interviewEvaluation.create({ data });
  }

  async findBySessionId(sessionId: string): Promise<InterviewEvaluation | null> {
    return prisma.interviewEvaluation.findUnique({
      where: { sessionId },
    });
  }

  async update(id: string, data: Prisma.InterviewEvaluationUpdateInput): Promise<InterviewEvaluation> {
    return prisma.interviewEvaluation.update({
      where: { id },
      data,
    });
  }

  async delete(sessionId: string): Promise<void> {
    await prisma.interviewEvaluation.delete({
      where: { sessionId },
    });
  }

  async updateStatus(sessionId: string, status: EvaluationStatus): Promise<InterviewEvaluation> {
    const data: Prisma.InterviewEvaluationUpdateInput = { processingStatus: status };
    if (status === 'PROCESSING') {
      data.processingStartedAt = new Date();
    } else if (status === 'COMPLETED' || status === 'FAILED') {
      data.processingCompletedAt = new Date();
    }

    return prisma.interviewEvaluation.update({
      where: { sessionId },
      data,
    });
  }
}
