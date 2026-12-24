import { prisma } from '../../config/database';
import { Prisma, ProgrammingLanguage, WorkspaceEvent } from '@prisma/client';

export class CodingWorkspaceRepository {
  async getWorkspaceByProblemAndUser(userId: string, problemId: string) {
    return prisma.codingWorkspace.findUnique({
      where: {
        userId_problemId: {
          userId,
          problemId,
        },
      },
      include: {
        problem: {
          select: {
            title: true,
            difficulty: true,
            category: true,
            starterCode: true,
            description: true,
            examples: true,
            constraints: true,
          }
        }
      }
    });
  }

  async getWorkspaceById(id: string) {
    return prisma.codingWorkspace.findUnique({
      where: { id },
      include: {
        problem: {
          select: {
            title: true,
            difficulty: true,
            category: true,
            starterCode: true,
            description: true,
            examples: true,
            constraints: true,
          }
        }
      }
    });
  }

  async createWorkspace(
    userId: string, 
    problemId: string, 
    language: ProgrammingLanguage, 
    currentCode: string
  ) {
    return prisma.codingWorkspace.create({
      data: {
        userId,
        problemId,
        language,
        currentCode,
        starterCodeSnapshot: currentCode,
        lastOpenedAt: new Date(),
        activities: {
          create: {
            eventType: WorkspaceEvent.CREATED
          }
        }
      },
      include: {
        problem: {
          select: {
            title: true,
            difficulty: true,
            category: true,
            starterCode: true,
            description: true,
            examples: true,
            constraints: true,
          }
        }
      }
    });
  }

  async updateWorkspace(id: string, data: Prisma.CodingWorkspaceUpdateInput) {
    return prisma.codingWorkspace.update({
      where: { id },
      data,
    });
  }

  async logActivity(workspaceId: string, eventType: WorkspaceEvent, metadata?: any) {
    return prisma.workspaceActivity.create({
      data: {
        workspaceId,
        eventType,
        metadata: metadata ? (metadata as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  async getUserWorkspaces(userId: string, page: number, limit: number) {
    const totalCount = await prisma.codingWorkspace.count({ where: { userId } });

    const workspaces = await prisma.codingWorkspace.findMany({
      where: { userId },
      orderBy: { lastOpenedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        problem: {
          select: {
            title: true,
            difficulty: true,
            category: true,
          },
        },
      },
    });

    return {
      data: workspaces,
      meta: {
        total: totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
  }
}
