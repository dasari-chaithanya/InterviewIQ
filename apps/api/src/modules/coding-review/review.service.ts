import { CodeReviewRepository } from './review.repository';
import { CodeSubmissionRepository } from '../coding-submission/submission.repository';
import { AppError } from '../../common/errors/AppError';
import { CodeReviewProvider } from './review.provider';
import { AIProviderFactory } from '../../lib/ai/provider.factory';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { ReviewStatus, Prisma } from '@prisma/client';

export class CodeReviewService {
  private repo: CodeReviewRepository;
  private submissionRepo: CodeSubmissionRepository;
  private provider: CodeReviewProvider;

  constructor() {
    this.repo = new CodeReviewRepository();
    this.submissionRepo = new CodeSubmissionRepository();
    
    // Future: switch this to OpenAICodeReviewProvider via config/env
    this.provider = AIProviderFactory.codeReview();
  }

  async analyzeSubmission(userId: string, submissionId: string) {
    const submission = await this.submissionRepo.findById(submissionId);
    if (!submission) throw new AppError('Submission not found', 404);
    if (submission.workspace.userId !== userId) throw new AppError('Forbidden', 403);

    const terminableStatuses = ['ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'MEMORY_LIMIT_EXCEEDED', 'RUNTIME_ERROR', 'COMPILATION_ERROR', 'FAILED'];
    if (!terminableStatuses.includes(submission.status)) {
      throw new AppError('Submission must be completed before it can be reviewed', 400);
    }

    let review = await this.repo.findBySubmissionId(submissionId);
    
    if (review) {
      if (review.processingStatus === ReviewStatus.PENDING || review.processingStatus === ReviewStatus.PROCESSING) {
        throw new AppError('Review is already being processed', 400);
      }
      if (review.processingStatus === ReviewStatus.COMPLETED) {
        return review; // Return existing review if already completed
      }
      
      // If it failed previously, reset it
      await this.repo.update(submissionId, { processingStatus: ReviewStatus.PENDING });
    } else {
      // 1. Create review record immediately (PENDING)
      await this.repo.create(submissionId);
      review = await this.repo.findBySubmissionId(submissionId);
    }

    // 2. Enqueue the actual review to process in background
    await QueueFactory.review().add('review', {
      userId,
      submissionId,
      reviewId: review!.id
    });

    // 3. Return accepted to client
    return review;
  }

  async executeBackgroundReview(
    submissionId: string, 
    problemId: string,
    language: any, 
    sourceCode: string,
    submissionStatus: any
  ) {
    try {
      // Mark as processing
      await this.repo.update(submissionId, { 
        processingStatus: ReviewStatus.PROCESSING,
        processingStartedAt: new Date()
      });

      // Run via Provider
      const result = await this.provider.reviewSubmission(problemId, language, sourceCode, submissionStatus);

      // Update with result
      await this.repo.update(submissionId, {
        overallScore: result.overallScore,
        correctnessScore: result.correctnessScore,
        readabilityScore: result.readabilityScore,
        maintainabilityScore: result.maintainabilityScore,
        performanceScore: result.performanceScore,
        bestPracticesScore: result.bestPracticesScore,
        summary: result.summary,
        strengths: result.strengths as unknown as Prisma.InputJsonValue,
        weaknesses: result.weaknesses as unknown as Prisma.InputJsonValue,
        suggestions: result.suggestions as unknown as Prisma.InputJsonValue,
        codeSmells: result.codeSmells as unknown as Prisma.InputJsonValue,
        complexity: result.complexity,
        processingStatus: ReviewStatus.COMPLETED,
        processingCompletedAt: new Date()
      });

      // Trigger analytics rebuild since review score factors into analytics
      const submission = await this.submissionRepo.findById(submissionId);
      if (submission) {
        await QueueFactory.analytics().add('rebuild', { userId: submission.workspace.userId });
      }
    } catch (error) {
      await this.repo.update(submissionId, {
        processingStatus: ReviewStatus.FAILED,
        processingCompletedAt: new Date()
      });
      throw error;
    }
  }

  async getReview(userId: string, submissionId: string) {
    const review = await this.repo.findBySubmissionId(submissionId);
    if (!review) throw new AppError('Review not found', 404);
    if (review.submission?.workspace?.userId !== userId) throw new AppError('Forbidden', 403);

    return review;
  }

  async reanalyzeSubmission(userId: string, submissionId: string) {
    const review = await this.repo.findBySubmissionId(submissionId);
    if (!review) throw new AppError('Review not found', 404);
    if (review.submission?.workspace?.userId !== userId) throw new AppError('Forbidden', 403);

    // Reset and trigger process
    await this.repo.update(submissionId, { processingStatus: ReviewStatus.PENDING });
    
    const submission = await this.submissionRepo.findById(submissionId);
    if (submission) {
      await QueueFactory.review().add('review', {
        userId,
        submissionId,
        reviewId: review.id
      });
    }

    return await this.repo.findBySubmissionId(submissionId);
  }

  async deleteReview(userId: string, submissionId: string) {
    const review = await this.repo.findBySubmissionId(submissionId);
    if (!review) throw new AppError('Review not found', 404);
    if (review.submission?.workspace?.userId !== userId) throw new AppError('Forbidden', 403);

    await this.repo.delete(submissionId);
    return { success: true };
  }
}
