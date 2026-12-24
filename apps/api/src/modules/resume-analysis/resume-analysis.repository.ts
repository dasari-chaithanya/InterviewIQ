import { prisma } from '../../config/database';
import { ResumeAnalysis, Prisma, AnalysisStatus } from '@prisma/client';

export class ResumeAnalysisRepository {
  async create(data: Prisma.ResumeAnalysisUncheckedCreateInput): Promise<ResumeAnalysis> {
    return prisma.resumeAnalysis.create({ data });
  }

  async findByResumeId(resumeId: string): Promise<ResumeAnalysis | null> {
    return prisma.resumeAnalysis.findUnique({
      where: { resumeId },
    });
  }

  async update(id: string, data: Prisma.ResumeAnalysisUpdateInput): Promise<ResumeAnalysis> {
    return prisma.resumeAnalysis.update({
      where: { id },
      data,
    });
  }

  async delete(resumeId: string): Promise<void> {
    await prisma.resumeAnalysis.delete({
      where: { resumeId },
    });
  }

  async updateStatus(resumeId: string, status: AnalysisStatus): Promise<ResumeAnalysis> {
    const data: Prisma.ResumeAnalysisUpdateInput = { processingStatus: status };
    if (status === 'PROCESSING') {
      data.processingStartedAt = new Date();
    } else if (status === 'COMPLETED' || status === 'FAILED') {
      data.processingCompletedAt = new Date();
    }

    return prisma.resumeAnalysis.update({
      where: { resumeId },
      data,
    });
  }
}
