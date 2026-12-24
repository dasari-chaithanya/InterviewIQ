import { AnswerFormat, InterviewStatus } from '@prisma/client';

export interface RuntimeAnswerSummary {
  questionId: string;
  answer: string;
  answerFormat: AnswerFormat;
  durationSeconds: number;
  lastSavedAt: Date | null;
  completedAt: Date | null;
  metadata?: any;
}

export interface RuntimeState {
  sessionId: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  remainingQuestions: number;
  completionPercentage: number;
  remainingSeconds: number | null;
  status: InterviewStatus;
  startedAt: Date | null;
  pausedAt: Date | null;
  durationMinutes: number;
  answers: RuntimeAnswerSummary[];
}
