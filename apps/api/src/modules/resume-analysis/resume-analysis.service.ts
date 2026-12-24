import { ResumeAnalysisRepository } from './resume-analysis.repository';
import { ResumeAnalysisProvider } from './resume-analysis.provider';
import { AIProviderFactory } from '../../lib/ai/provider.factory';
import { ResumeRepository } from '../resumes/resume.repository';
import { AppError } from '../../common/errors/AppError';
import { QueueFactory } from '../../lib/queue/queue.factory';

export class ResumeAnalysisService {
  private analysisRepo: ResumeAnalysisRepository;
  private resumeRepo: ResumeRepository;
  private aiProvider: ResumeAnalysisProvider;

  constructor() {
    this.resumeRepo = new ResumeRepository();
    this.analysisRepo = new ResumeAnalysisRepository();
    this.aiProvider = AIProviderFactory.resume();
  }

  async validateOwnership(userId: string, resumeId: string) {
    const resume = await this.resumeRepo.findById(resumeId);
    if (!resume) {
      throw new AppError('Resume not found', 404);
    }
    if (resume.userId !== userId) {
      throw new AppError('Forbidden', 403);
    }
    return resume;
  }

  async analyze(userId: string, resumeId: string) {
    const resume = await this.validateOwnership(userId, resumeId);

    const existingAnalysis = await this.analysisRepo.findByResumeId(resumeId);
    if (existingAnalysis) {
      if (['PENDING', 'PROCESSING'].includes(existingAnalysis.processingStatus)) {
        throw new AppError('Analysis is already in progress', 400);
      }
      throw new AppError('Analysis already exists for this resume', 400);
    }

    // Create initial pending record
    const analysis = await this.analysisRepo.create({
      resumeId,
      processingStatus: 'PENDING',
    });

    // Start background processing via Queue
    await QueueFactory.resume().add('analyze', {
      userId,
      resumeId,
      analysisId: analysis.id
    });

    return analysis;
  }

  async getAnalysis(userId: string, resumeId: string) {
    await this.validateOwnership(userId, resumeId);

    const analysis = await this.analysisRepo.findByResumeId(resumeId);
    if (!analysis) {
      throw new AppError('Analysis not found', 404);
    }

    return analysis;
  }

  async deleteAnalysis(userId: string, resumeId: string) {
    await this.validateOwnership(userId, resumeId);

    const analysis = await this.analysisRepo.findByResumeId(resumeId);
    if (!analysis) {
      throw new AppError('Analysis not found', 404);
    }

    await this.analysisRepo.delete(resumeId);
    return { success: true };
  }

  async reanalyze(userId: string, resumeId: string) {
    const resume = await this.validateOwnership(userId, resumeId);

    const existingAnalysis = await this.analysisRepo.findByResumeId(resumeId);
    if (!existingAnalysis) {
      throw new AppError('Analysis not found. Please create one first.', 404);
    }

    if (['PENDING', 'PROCESSING'].includes(existingAnalysis.processingStatus)) {
      throw new AppError('Analysis is already in progress', 400);
    }

    // Reset status to pending
    const updatedAnalysis = await this.analysisRepo.updateStatus(resumeId, 'PENDING');

    // Start background processing via Queue
    await QueueFactory.resume().add('reanalyze', {
      userId,
      resumeId,
      analysisId: updatedAnalysis.id
    });

    return updatedAnalysis;
  }

  async executeBackgroundAnalysis(resume: any, analysisId: string) {
    try {
      await this.analysisRepo.updateStatus(resume.id, 'PROCESSING');

      // Get signed url to fetch the file
      const StorageProviderFactory = require('../../lib/storage/storage.provider.factory').StorageProviderFactory;
      const storage = StorageProviderFactory.get();
      const signedUrl = await storage.getSignedUrl(resume.fileUrl);

      // AI Provider generates results
      const results = await this.aiProvider.analyzeResume(resume.title, resume.originalFileName, resume.version, signedUrl);

      await this.analysisRepo.update(analysisId, {
        overallScore: results.overallScore,
        atsScore: results.atsScore,
        summary: results.summary,
        strengths: results.strengths,
        weaknesses: results.weaknesses,
        missingKeywords: results.missingKeywords,
        detectedSkills: results.detectedSkills,
        experienceAnalysis: results.experienceAnalysis,
        educationAnalysis: results.educationAnalysis,
        projectsAnalysis: results.projectsAnalysis,
        recommendations: results.recommendations,
        processingStatus: 'COMPLETED',
        processingCompletedAt: new Date(),
      });
    } catch (error) {
      await this.analysisRepo.updateStatus(resume.id, 'FAILED');
      throw error; // Rethrow to let BullMQ handle the failure/retry
    }
  }
}
