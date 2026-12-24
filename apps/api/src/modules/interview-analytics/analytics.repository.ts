import { prisma } from '../../config/database';
import { Prisma } from '@prisma/client';

export class InterviewAnalyticsRepository {
  async getHistory(userId: string, filters: any, pagination: any) {
    const where: Prisma.InterviewSessionWhereInput = {
      userId,
      status: 'COMPLETED',
      deletedAt: null,
      ...(filters.role && { role: { contains: filters.role, mode: 'insensitive' } }),
      ...(filters.company && { company: { contains: filters.company, mode: 'insensitive' } }),
      ...(filters.interviewType && { interviewType: filters.interviewType }),
      ...(filters.difficulty && { difficulty: filters.difficulty }),
      ...(filters.startDate && filters.endDate && {
        completedAt: {
          gte: new Date(filters.startDate),
          lte: new Date(filters.endDate),
        },
      }),
      ...(filters.minScore && {
        evaluation: {
          overallScore: { gte: filters.minScore },
        },
      }),
    };

    const totalCount = await prisma.interviewSession.count({ where });

    let orderBy: any = { completedAt: pagination.sortOrder };
    if (pagination.sortBy === 'overallScore') {
      orderBy = { evaluation: { overallScore: pagination.sortOrder } };
    } else if (pagination.sortBy === 'createdAt') {
      orderBy = { createdAt: pagination.sortOrder };
    }

    const sessions = await prisma.interviewSession.findMany({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      orderBy,
      include: {
        evaluation: {
          select: {
            overallScore: true,
            summary: true,
            processingStatus: true,
          },
        },
        _count: {
          select: { questions: true },
        },
      },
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

  async getAllCompletedSessions(userId: string, filters?: any) {
    const where: Prisma.InterviewSessionWhereInput = {
      userId,
      status: 'COMPLETED',
      deletedAt: null,
      ...(filters?.startDate && filters?.endDate && {
        completedAt: {
          gte: new Date(filters.startDate),
          lte: new Date(filters.endDate),
        },
      }),
    };

    return prisma.interviewSession.findMany({
      where,
      orderBy: { completedAt: 'asc' },
      include: {
        evaluation: true,
        questions: true,
        answers: true,
      },
    });
  }

  async getAllSessionsForTimeline(userId: string) {
    return prisma.interviewSession.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        evaluation: {
          select: { processingCompletedAt: true, processingStatus: true },
        },
      },
    });
  }
}
