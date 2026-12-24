import { Achievement } from './types';
import { Prisma } from '@prisma/client';

export class AchievementEngine {
  generateAchievements(acceptedCount: number, distinctCategoriesCount: number, languageCount: number): Achievement[] {
    const achievements: Achievement[] = [
      {
        title: 'First Accepted',
        description: 'Solve your first problem successfully.',
        unlockedAt: acceptedCount >= 1 ? new Date() : null, // Deterministic logic, we'd ideally use real dates if tracked
        progress: Math.min(100, (acceptedCount / 1) * 100)
      },
      {
        title: '10 Accepted',
        description: 'Solve 10 problems successfully.',
        unlockedAt: acceptedCount >= 10 ? new Date() : null,
        progress: Math.min(100, (acceptedCount / 10) * 100)
      },
      {
        title: '50 Accepted',
        description: 'Solve 50 problems successfully.',
        unlockedAt: acceptedCount >= 50 ? new Date() : null,
        progress: Math.min(100, (acceptedCount / 50) * 100)
      },
      {
        title: '100 Accepted',
        description: 'Solve 100 problems successfully.',
        unlockedAt: acceptedCount >= 100 ? new Date() : null,
        progress: Math.min(100, (acceptedCount / 100) * 100)
      },
      {
        title: 'Algorithm Explorer',
        description: 'Solve problems across 5 different categories.',
        unlockedAt: distinctCategoriesCount >= 5 ? new Date() : null,
        progress: Math.min(100, (distinctCategoriesCount / 5) * 100)
      },
      {
        title: 'Language Specialist',
        description: 'Solve problems in 3 different programming languages.',
        unlockedAt: languageCount >= 3 ? new Date() : null,
        progress: Math.min(100, (languageCount / 3) * 100)
      }
    ];

    return achievements;
  }
}
