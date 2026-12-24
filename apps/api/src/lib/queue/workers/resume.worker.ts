import { Job } from 'bullmq';
import { BaseWorker } from './base.worker';
import { QUEUES } from '../queue.constants';
import { ResumeAnalysisJob } from '../jobs/resume.job';
import { ResumeAnalysisService } from '../../../modules/resume-analysis/resume-analysis.service';
import { ResumeRepository } from '../../../modules/resumes/resume.repository';
import { AppError } from '../../../common/errors/AppError';

export class ResumeWorker extends BaseWorker<ResumeAnalysisJob> {
  private resumeService: ResumeAnalysisService;
  private resumeRepo: ResumeRepository;

  constructor() {
    super(QUEUES.RESUME_ANALYSIS, parseInt(process.env.QUEUE_CONCURRENCY || '2', 10));
    this.resumeService = new ResumeAnalysisService();
    this.resumeRepo = new ResumeRepository();
  }

  protected async process(data: ResumeAnalysisJob, job: Job): Promise<void> {
    const { userId, resumeId, analysisId } = data;
    
    // Fetch resume
    const resume = await this.resumeRepo.findById(resumeId);
    if (!resume) {
      throw new AppError(`Resume ${resumeId} not found for analysis`, 404);
    }
    
    // Execute background logic
    await this.resumeService.executeBackgroundAnalysis(resume, analysisId);
  }
}
