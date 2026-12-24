import { InterviewQuestionInput } from './types';

export interface InterviewQuestionProvider {
  generateQuestions(session: any): Promise<InterviewQuestionInput[]>;
}
