import { Achievement } from './types';

export class AchievementEngine {
  calculateAchievements(sessions: any[]): Achievement[] {
    const achievements: Achievement[] = [];
    const completedCount = sessions.length;

    // First Interview
    achievements.push({
      title: 'First Interview',
      description: 'Complete your first practice interview.',
      unlockedAt: completedCount >= 1 ? sessions[0].completedAt : null,
      progress: completedCount >= 1 ? 100 : 0,
    });

    // Five Interviews
    achievements.push({
      title: 'Dedicated Practice',
      description: 'Complete five practice interviews.',
      unlockedAt: completedCount >= 5 ? sessions[4].completedAt : null,
      progress: Math.min(100, Math.round((completedCount / 5) * 100)),
    });

    // Ten Interviews
    achievements.push({
      title: 'Interview Veteran',
      description: 'Complete ten practice interviews.',
      unlockedAt: completedCount >= 10 ? sessions[9].completedAt : null,
      progress: Math.min(100, Math.round((completedCount / 10) * 100)),
    });

    // Perfect Communication
    const perfectComm = sessions.find(s => s.evaluation?.communicationScore && s.evaluation.communicationScore >= 90);
    achievements.push({
      title: 'Smooth Talker',
      description: 'Score 90 or higher in communication.',
      unlockedAt: perfectComm ? perfectComm.completedAt : null,
      progress: perfectComm ? 100 : 0,
    });

    // Excellent Technical
    const excellentTech = sessions.find(s => s.evaluation?.technicalScore && s.evaluation.technicalScore >= 90);
    achievements.push({
      title: 'Technical Guru',
      description: 'Score 90 or higher in technical skills.',
      unlockedAt: excellentTech ? excellentTech.completedAt : null,
      progress: excellentTech ? 100 : 0,
    });

    // Streak and Consistency (Simplified deterministic calculation for mock)
    // In a real scenario, calculate contiguous days. Here we'll just check if they have sessions on multiple unique days.
    const uniqueDays = new Set(sessions.map(s => s.completedAt.toISOString().split('T')[0])).size;
    achievements.push({
      title: 'Consistency is Key',
      description: 'Practice on 7 different days.',
      unlockedAt: uniqueDays >= 7 ? new Date() : null,
      progress: Math.min(100, Math.round((uniqueDays / 7) * 100)),
    });

    return achievements;
  }
}
