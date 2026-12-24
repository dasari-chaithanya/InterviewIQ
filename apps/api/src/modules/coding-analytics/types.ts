export interface Achievement {
  title: string;
  description: string;
  unlockedAt: Date | null;
  progress: number;
}

export interface Recommendation {
  problemId: string;
  title: string;
  difficulty: string;
  category: string;
  reason: string;
}

export interface SkillGap {
  category: string;
  proficiency: number; // 0-100
  needsImprovement: boolean;
}

export interface LearningRoadmap {
  weakTopics: string[];
  recommendedProblems: Recommendation[];
  suggestedDifficulty: string;
  recommendedCompanies: string[];
  studyPlan: string[];
  estimatedWeeklyHours: number;
  nextMilestones: string[];
  companyReadiness: Record<string, number>; // e.g., { 'Google': 85 }
  skillGaps: SkillGap[];
}

export interface TimelineEvent {
  id: string;
  type: 'WORKSPACE_CREATED' | 'EXECUTION_STARTED' | 'EXECUTION_COMPLETED' | 'SUBMISSION_CREATED' | 'SUBMISSION_COMPLETED' | 'REVIEW_COMPLETED';
  description: string;
  timestamp: Date;
  metadata?: any;
}
