import { ResumeAnalysisResult } from './types';

export interface ResumeAnalysisProvider {
  analyzeResume(resumeText: string): Promise<ResumeAnalysisResult>;
}
