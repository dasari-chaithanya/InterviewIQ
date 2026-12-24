import { prisma } from '../../config/database';
import { Prisma, ProgrammingLanguage, ExecutionStatus } from '@prisma/client';

export class CodeExecutionRepository {
  async create(
    workspaceId: string,
    language: ProgrammingLanguage,
    sourceCode: string,
    stdin?: string
  ) {
    return prisma.codeExecution.create({
      data: {
        workspaceId,
        language,
        sourceCode,
        stdin,
        status: ExecutionStatus.QUEUED,
      },
    });
  }

  async findById(id: string) {
    return prisma.codeExecution.findUnique({
      where: { id },
      include: {
        workspace: {
          select: {
            userId: true,
            problemId: true,
            problem: {
              select: {
                testCases: true,
              }
            }
          }
        }
      }
    });
  }

  async findByWorkspace(workspaceId: string, page: number, limit: number) {
    const totalCount = await prisma.codeExecution.count({ where: { workspaceId } });

    const executions = await prisma.codeExecution.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        language: true,
        status: true,
        executionTimeMs: true,
        memoryKb: true,
        createdAt: true,
      }
    });

    return {
      data: executions,
      meta: {
        total: totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
      }
    };
  }

  async update(id: string, data: Prisma.CodeExecutionUpdateInput) {
    return prisma.codeExecution.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    return prisma.codeExecution.delete({
      where: { id },
    });
  }
}
