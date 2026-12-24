export interface EvaluationResult {
  overallScore: number;
  /** Null when no written or spoken answer shows it, as in a multiple-choice quiz. */
  communicationScore: number | null;
  technicalScore: number;
  problemSolvingScore: number | null;
  confidenceScore: number | null;
  timeManagementScore: number | null;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  questionBreakdown: any[];
}
