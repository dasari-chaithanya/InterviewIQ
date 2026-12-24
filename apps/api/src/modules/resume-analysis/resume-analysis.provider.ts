import { ResumeAnalysisResult } from './types';

export interface ResumeAnalysisProvider {
  analyzeResume(resumeTitle: string, fileName: string, version: number, fileUrl?: string): Promise<ResumeAnalysisResult>;
}
