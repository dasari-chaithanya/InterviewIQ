import { prisma } from '../../config/database';
import { Resume, Prisma } from '@prisma/client';
import { ResumeQueryFilters, ResumeQueryPagination } from './resume.types';

export class ResumeRepository {
  async create(data: Prisma.ResumeUncheckedCreateInput): Promise<Resume> {
    return prisma.resume.create({ data });
  }

  async findById(id: string): Promise<Resume | null> {
    return prisma.resume.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findAll(userId: string, filters: ResumeQueryFilters, pagination: ResumeQueryPagination) {
    const where: Prisma.ResumeWhereInput = {
      userId,
      deletedAt: null,
      ...(filters.status && { status: filters.status }),
      ...(filters.isPrimary !== undefined && { isPrimary: filters.isPrimary }),
    };

    const totalCount = await prisma.resume.count({ where });
    
    const resumes = await prisma.resume.findMany({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      orderBy: { [pagination.sortBy]: pagination.sortOrder },
    });

    return {
      data: resumes,
      meta: {
        total: totalCount,
        page: pagination.page,
        limit: pagination.limit,
        totalPages: Math.ceil(totalCount / pagination.limit),
      },
    };
  }

  async update(id: string, data: Prisma.ResumeUpdateInput): Promise<Resume> {
    return prisma.resume.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string): Promise<Resume> {
    return prisma.resume.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async unsetPrimary(userId: string): Promise<Prisma.BatchPayload> {
    return prisma.resume.updateMany({
      where: { userId, isPrimary: true, deletedAt: null },
      data: { isPrimary: false },
    });
  }

  async findPrimary(userId: string): Promise<Resume | null> {
    return prisma.resume.findFirst({
      where: { userId, isPrimary: true, deletedAt: null },
    });
  }

  async findVersions(userId: string, baseFileName: string): Promise<Resume[]> {
    // A simplistic version tracking grouping by original file name
    return prisma.resume.findMany({
      where: { 
        userId, 
        originalFileName: baseFileName,
        deletedAt: null
      },
      orderBy: { version: 'desc' },
    });
  }

  async getNextVersion(userId: string, originalFileName: string): Promise<number> {
    const latest = await prisma.resume.findFirst({
      where: { userId, originalFileName },
      orderBy: { version: 'desc' },
      select: { version: true }
    });
    return latest ? latest.version + 1 : 1;
  }
}
