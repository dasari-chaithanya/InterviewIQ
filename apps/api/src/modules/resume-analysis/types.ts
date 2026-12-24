export interface ResumeAnalysisResult {
  overallScore: number;
  atsScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingKeywords: string[];
  detectedSkills: string[];
  experienceAnalysis: any;
  educationAnalysis: any;
  projectsAnalysis: any;
  recommendations: any;
}
