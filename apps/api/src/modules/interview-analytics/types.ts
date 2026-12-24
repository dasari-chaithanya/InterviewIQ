export interface Achievement {
  title: string;
  description: string;
  unlockedAt: Date | null;
  progress: number; // 0 to 100
}

export interface CoachRecommendation {
  category: string;
  recommendation: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  basedOn: string;
}

export interface TimelineEvent {
  type: string;
  title: string;
  timestamp: Date;
  metadata?: any;
}
