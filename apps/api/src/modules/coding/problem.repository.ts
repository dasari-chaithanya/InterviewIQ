import { prisma } from '../../config/database';
import { Prisma } from '@prisma/client';

export type ProblemProgress = 'SOLVED' | 'ATTEMPTED' | 'TODO';

function progressOf(workspace?: { isCompleted: boolean; _count: { submissions: number } }): ProblemProgress {
  if (workspace?.isCompleted) return 'SOLVED';
  return workspace && workspace._count.submissions > 0 ? 'ATTEMPTED' : 'TODO';
}

export class CodingProblemRepository {
  async getProblems(filters: any, pagination: any, userId?: string) {
    const where: Prisma.CodingProblemWhereInput = {
      ...(filters.difficulty && { difficulty: filters.difficulty }),
      ...(filters.category && { category: filters.category }),
      ...(filters.search && {
        OR: [
          { title: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
      // JSON array filtering requires raw query or string contains workaround in Prisma for basic arrays
      ...(filters.company && {
        companies: {
          array_contains: [filters.company],
        },
      }),
      ...(filters.topic && {
        topics: {
          array_contains: [filters.topic],
        },
      }),
      ...(filters.minTime && { estimatedMinutes: { gte: filters.minTime } }),
      ...(filters.maxTime && { estimatedMinutes: { lte: filters.maxTime } }),
      ...(filters.bookmarkedOnly && userId && {
        bookmarks: {
          some: { userId },
        },
      }),
    };

    const totalCount = await prisma.codingProblem.count({ where });

    const problems = await prisma.codingProblem.findMany({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        category: true,
        companies: true,
        topics: true,
        estimatedMinutes: true,
        bookmarks: userId ? {
          where: { userId },
          select: { id: true },
        } : false,
        workspaces: {
          where: { userId: userId ?? '' }, // Matches nothing for a visitor who is not signed in
          select: { isCompleted: true, _count: { select: { submissions: true } } },
        },
      },
    });

    return {
      data: problems.map(({ workspaces, ...problem }) => ({ ...problem, status: progressOf(workspaces[0]) })),
      meta: {
        total: totalCount,
        page: pagination.page,
        limit: pagination.limit,
        totalPages: Math.ceil(totalCount / pagination.limit),
      },
    };
  }

  async getFeaturedProblems() {
    return prisma.codingProblem.findMany({
      take: 10,
      orderBy: [
        { createdAt: 'asc' },
      ],
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        category: true,
        companies: true,
        topics: true,
        estimatedMinutes: true,
      },
    });
  }

  async getProblemById(problemId: string, userId?: string) {
    return prisma.codingProblem.findUnique({
      where: { id: problemId },
      include: {
        bookmarks: userId ? {
          where: { userId },
          select: { id: true },
        } : false,
      },
    });
  }

  async bookmarkProblem(userId: string, problemId: string) {
    return prisma.codingBookmark.upsert({
      where: {
        userId_problemId: { userId, problemId },
      },
      create: { userId, problemId },
      update: {}, // Already bookmarked, do nothing
    });
  }

  async removeBookmark(userId: string, problemId: string) {
    await prisma.codingBookmark.deleteMany({
      where: { userId, problemId },
    });
  }

  async getUserBookmarks(userId: string) {
    return prisma.codingBookmark.findMany({
      where: { userId },
      include: {
        problem: {
          select: {
            id: true,
            slug: true,
            title: true,
            difficulty: true,
            category: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
