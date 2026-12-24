export interface InterviewQuestionInput {
  order: number;
  type: string;
  title: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  expectedDurationSeconds: number;
  metadata?: any;
}
