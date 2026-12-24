import { prisma } from '../../config/database';
import { InterviewSession, InterviewQuestion, Prisma, InterviewStatus } from '@prisma/client';
import { InterviewQuestionInput } from './types';

export class InterviewSessionRepository {
  async create(data: Prisma.InterviewSessionUncheckedCreateInput): Promise<InterviewSession> {
    return prisma.interviewSession.create({ data });
  }

  async findById(id: string): Promise<InterviewSession | null> {
    return prisma.interviewSession.findFirst({
      where: { id, deletedAt: null },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
      },
    });
  }

  async findAll(userId: string, filters: any, pagination: any) {
    const where: Prisma.InterviewSessionWhereInput = {
      userId,
      deletedAt: null,
      ...(filters.status && { status: filters.status }),
      ...(filters.role && { role: { contains: filters.role, mode: 'insensitive' } }),
      ...(filters.company && { company: { contains: filters.company, mode: 'insensitive' } }),
      ...(filters.interviewType && { interviewType: filters.interviewType }),
      ...(filters.difficulty && { difficulty: filters.difficulty }),
    };

    const totalCount = await prisma.interviewSession.count({ where });
    
    const sessions = await prisma.interviewSession.findMany({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      orderBy: { [pagination.sortBy]: pagination.sortOrder },
      include: {
        _count: {
          select: { questions: true }
        }
      }
    });

    return {
      data: sessions,
      meta: {
        total: totalCount,
        page: pagination.page,
        limit: pagination.limit,
        totalPages: Math.ceil(totalCount / pagination.limit),
      },
    };
  }

  async update(id: string, data: Prisma.InterviewSessionUpdateInput): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string): Promise<InterviewSession> {
    return prisma.interviewSession.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}

export class InterviewQuestionRepository {
  async createMany(sessionId: string, questions: InterviewQuestionInput[]): Promise<void> {
    await prisma.interviewQuestion.createMany({
      data: questions.map(q => ({
        ...q,
        sessionId,
      })),
    });
  }

  async findBySessionId(sessionId: string): Promise<InterviewQuestion[]> {
    return prisma.interviewQuestion.findMany({
      where: { sessionId },
      orderBy: { order: 'asc' },
    });
  }
}
