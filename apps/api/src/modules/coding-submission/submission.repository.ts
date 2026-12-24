import { prisma } from '../../config/database';
import { Prisma, ProgrammingLanguage, SubmissionStatus } from '@prisma/client';

export class CodeSubmissionRepository {
  async create(
    workspaceId: string,
    problemId: string,
    language: ProgrammingLanguage,
    sourceCode: string
  ) {
    return prisma.codeSubmission.create({
      data: {
        workspaceId,
        problemId,
        language,
        sourceCode,
        status: SubmissionStatus.QUEUED,
      },
    });
  }

  async findById(id: string) {
    return prisma.codeSubmission.findUnique({
      where: { id },
      include: {
        workspace: {
          select: {
            userId: true,
          }
        },
        problem: { select: { title: true, difficulty: true, description: true } }
      }
    });
  }

  async findByWorkspace(workspaceId: string, page: number, limit: number) {
    const totalCount = await prisma.codeSubmission.count({ where: { workspaceId } });

    const submissions = await prisma.codeSubmission.findMany({
      where: { workspaceId },
      orderBy: { submittedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        language: true,
        status: true,
        score: true,
        passedTests: true,
        totalTests: true,
        executionTimeMs: true,
        memoryKb: true,
        submittedAt: true,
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

  async findByProblem(userId: string, problemId: string, page: number, limit: number) {
    const totalCount = await prisma.codeSubmission.count({ 
      where: { 
        problemId,
        workspace: { userId }
      } 
    });

    const submissions = await prisma.codeSubmission.findMany({
      where: { 
        problemId,
        workspace: { userId }
      },
      orderBy: { submittedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        language: true,
        status: true,
        score: true,
        passedTests: true,
        totalTests: true,
        executionTimeMs: true,
        memoryKb: true,
        submittedAt: true,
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

  async update(id: string, data: Prisma.CodeSubmissionUpdateInput) {
    return prisma.codeSubmission.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    return prisma.codeSubmission.delete({
      where: { id },
    });
  }
}
