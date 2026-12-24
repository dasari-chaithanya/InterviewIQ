export interface EvaluationResult {
  overallScore: number;
  communicationScore: number;
  technicalScore: number;
  problemSolvingScore: number;
  confidenceScore: number;
  timeManagementScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  questionBreakdown: any[];
}
