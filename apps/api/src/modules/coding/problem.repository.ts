import { prisma } from '../../config/database';
import { Prisma } from '@prisma/client';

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
        acceptanceRate: true,
        bookmarks: userId ? {
          where: { userId },
          select: { id: true },
        } : false,
      },
    });

    return {
      data: problems,
      meta: {
        total: totalCount,
        page: pagination.page,
        limit: pagination.limit,
        totalPages: Math.ceil(totalCount / pagination.limit),
      },
    };
  }

  async getFeaturedProblems() {
    // Deterministic selection of "featured" problems. E.g., taking top 5 easiest + top 5 hardest
    return prisma.codingProblem.findMany({
      take: 10,
      orderBy: [
        { acceptanceRate: 'desc' }, // Top rated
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
        acceptanceRate: true,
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
