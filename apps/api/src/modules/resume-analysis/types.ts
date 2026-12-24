export interface SectionAnalysis {
  /** Null when the resume has no such section. */
  score: number | null;
  feedback: string;
}

export interface ResumeAnalysisResult {
  /** Average of the sections that exist and the ATS score. */
  overallScore: number;
  /** Share of the plain readability checks that passed. */
  atsScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingKeywords: string[];
  detectedSkills: string[];
  experienceAnalysis: SectionAnalysis;
  educationAnalysis: SectionAnalysis;
  projectsAnalysis: SectionAnalysis;
  recommendations: string[];
}
