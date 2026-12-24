import { LearningRoadmap, SkillGap, Recommendation } from './types';

export class LearningEngine {
  generateLearningRoadmap(
    problemCategories: Record<string, { attempts: number, accepted: number }>,
    targetCompany?: string
  ): LearningRoadmap {
    
    const skillGaps: SkillGap[] = [];
    let weakTopics: string[] = [];

    // Deterministic gap calculation based on acceptance rates per category
    for (const [category, stats] of Object.entries(problemCategories)) {
      const proficiency = stats.attempts === 0 ? 0 : Math.floor((stats.accepted / stats.attempts) * 100);
      const needsImprovement = proficiency < 70;
      
      skillGaps.push({
        category,
        proficiency,
        needsImprovement
      });

      if (needsImprovement) {
        weakTopics.push(category);
      }
    }

    // Default weak topics if everything is good or no data
    if (weakTopics.length === 0) {
      weakTopics = ['Dynamic Programming', 'Graphs']; // Common difficult topics
    }

    const recommendedProblems: Recommendation[] = [
      {
        problemId: 'dummy-rec-1',
        title: 'Merge Intervals',
        difficulty: 'MEDIUM',
        category: weakTopics[0] || 'Arrays',
        reason: 'Highly requested problem targeting your weakest category.'
      },
      {
        problemId: 'dummy-rec-2',
        title: 'LRU Cache',
        difficulty: 'HARD',
        category: 'Design',
        reason: targetCompany ? `Frequently asked at ${targetCompany}` : 'Essential design problem for interviews.'
      }
    ];

    return {
      weakTopics,
      recommendedProblems,
      suggestedDifficulty: 'MEDIUM',
      recommendedCompanies: targetCompany ? [targetCompany, 'Meta', 'Amazon'] : ['Google', 'Meta', 'Amazon'],
      studyPlan: [
        `Focus on ${weakTopics[0] || 'core algorithms'}`,
        'Practice 2 Medium problems daily',
        'Review optimal solutions for failed attempts'
      ],
      estimatedWeeklyHours: 10,
      nextMilestones: [
        'Solve 5 consecutive problems without compilation errors',
        'Increase acceptance rate above 70%'
      ],
      companyReadiness: targetCompany ? { [targetCompany]: 65, 'Generic': 75 } : { 'Google': 50, 'Generic': 70 },
      skillGaps
    };
  }
}
