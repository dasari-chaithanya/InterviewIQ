import { EvaluationResult } from './types';

export interface InterviewEvaluationProvider {
  evaluateInterview(session: any, questions: any[], answers: any[]): Promise<EvaluationResult>;
}
