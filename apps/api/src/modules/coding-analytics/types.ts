export interface Achievement {
  title: string;
  description: string;
  unlockedAt: Date | null;
  progress: number;
}

export interface TimelineEvent {
  id: string;
  type: 'WORKSPACE_CREATED' | 'EXECUTION_STARTED' | 'EXECUTION_COMPLETED' | 'SUBMISSION_CREATED' | 'SUBMISSION_COMPLETED' | 'REVIEW_COMPLETED';
  description: string;
  timestamp: Date;
  metadata?: any;
}
