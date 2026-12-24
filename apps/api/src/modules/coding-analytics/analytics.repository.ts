import { prisma } from '../../config/database';
import { Prisma, SubmissionStatus } from '@prisma/client';

export class CodingAnalyticsRepository {
  async getLatestSubmissions(userId: string, limit: number = 5) {
    return prisma.codeSubmission.findMany({
      where: { workspace: { userId } },
      orderBy: { submittedAt: 'desc' },
      take: limit,
      include: {
        problem: { select: { title: true, difficulty: true, category: true } },
        review: true
      }
    });
  }

  async getExecutionMetrics(userId: string) {
    const aggregations = await prisma.codeExecution.aggregate({
      where: { workspace: { userId } },
      _avg: {
        executionTimeMs: true,
        memoryKb: true
      },
      _count: {
        id: true
      }
    });
    return aggregations;
  }

  async getReviewMetrics(userId: string) {
    const aggregations = await prisma.codeReview.aggregate({
      where: { submission: { workspace: { userId } } },
      _avg: {
        overallScore: true,
        correctnessScore: true,
        readabilityScore: true,
        maintainabilityScore: true,
        performanceScore: true,
        bestPracticesScore: true
      }
    });
    return aggregations;
  }

  async getHistory(userId: string, filters: any, page: number, limit: number) {
    const whereClause: Prisma.CodeSubmissionWhereInput = {
      workspace: { userId },
    };

    if (filters.difficulty) whereClause.problem = { difficulty: filters.difficulty };
    if (filters.category) whereClause.problem = { ...whereClause.problem, category: filters.category };
    if (filters.language) whereClause.language = filters.language;
    if (filters.status) whereClause.status = filters.status;
    if (filters.startDate || filters.endDate) {
      whereClause.submittedAt = {};
      if (filters.startDate) whereClause.submittedAt.gte = new Date(filters.startDate);
      if (filters.endDate) whereClause.submittedAt.lte = new Date(filters.endDate);
    }
    // Company filtering requires JSON lookup or array lookup if mapped explicitly, 
    // skipping complex JSON filter for this mock iteration if problem.companies is Json

    const totalCount = await prisma.codeSubmission.count({ where: whereClause });
    const submissions = await prisma.codeSubmission.findMany({
      where: whereClause,
      orderBy: { submittedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        problem: { select: { title: true, difficulty: true, category: true } },
        review: { select: { overallScore: true, processingStatus: true } }
      }
    });

    return {
      data: submissions,
      meta: {
        total: totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
      }
    };
  }

  async getAnalyticsBaseData(userId: string) {
    const [submissions, problems] = await Promise.all([
      prisma.codeSubmission.findMany({
        where: { workspace: { userId }, status: { notIn: ['QUEUED', 'RUNNING', 'FAILED'] } },
        orderBy: { submittedAt: 'asc' },
        select: { problemId: true, status: true, language: true, submittedAt: true }
      }),
      prisma.codingProblem.findMany({ select: { id: true, difficulty: true, category: true } })
    ]);

    return { submissions, problems };
  }

  async getTimelineEvents(userId: string) {
    const workspaces = await prisma.codingWorkspace.findMany({
      where: { userId },
      select: { id: true, createdAt: true, problem: { select: { title: true } } }
    });
    
    const executions = await prisma.codeExecution.findMany({
      where: { workspace: { userId } },
      select: { id: true, status: true, createdAt: true, updatedAt: true }
    });

    const submissions = await prisma.codeSubmission.findMany({
      where: { workspace: { userId } },
      select: { id: true, status: true, submittedAt: true, updatedAt: true, problem: { select: { title: true } } }
    });

    const reviews = await prisma.codeReview.findMany({
      where: { submission: { workspace: { userId } } },
      select: { id: true, processingStatus: true, createdAt: true, processingCompletedAt: true }
    });

    return { workspaces, executions, submissions, reviews };
  }
}
