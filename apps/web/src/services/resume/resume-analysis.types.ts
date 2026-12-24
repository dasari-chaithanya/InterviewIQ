export type AnalysisStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface SectionAnalysis {
  /** Null when the resume has no such section. */
  score: number | null;
  feedback: string;
}

export interface ResumeAnalysis {
  status: AnalysisStatus;
  completedAt: string | null;
  overallScore: number;
  atsScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missingKeywords: string[];
  detectedSkills: string[];
  sections: { name: string; analysis: SectionAnalysis }[];
  recommendations: string[];
}
