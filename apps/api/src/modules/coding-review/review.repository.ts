import { prisma } from '../../config/database';
import { Prisma, ReviewStatus } from '@prisma/client';

export class CodeReviewRepository {
  async create(submissionId: string) {
    return prisma.codeReview.create({
      data: {
        submissionId,
        processingStatus: ReviewStatus.PENDING,
      },
    });
  }

  async findBySubmissionId(submissionId: string) {
    return prisma.codeReview.findUnique({
      where: { submissionId },
      include: {
        submission: {
          select: {
            workspace: {
              select: {
                userId: true,
              }
            }
          }
        }
      }
    });
  }

  async update(submissionId: string, data: Prisma.CodeReviewUpdateInput) {
    return prisma.codeReview.update({
      where: { submissionId },
      data,
    });
  }

  async delete(submissionId: string) {
    return prisma.codeReview.delete({
      where: { submissionId },
    });
  }
}
