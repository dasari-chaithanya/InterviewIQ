import { JudgedSubmission } from './analytics.builder';
import { Achievement } from './types';

export class AchievementEngine {
  /** Expects submissions in the order in which they were made. */
  generateAchievements(submissions: JudgedSubmission[], totalProblems: number): Achievement[] {
    const accepted = submissions.filter((s) => s.status === 'ACCEPTED');

    /** Unlocks on the submission that brings the number of distinct values up to the goal. */
    const reach = (goal: number, key: (s: JudgedSubmission) => string) => {
      const seen = new Set<string>();
      let unlockedAt: Date | null = null;
      for (const submission of accepted) {
        seen.add(key(submission));
        if (!unlockedAt && goal > 0 && seen.size >= goal) unlockedAt = submission.submittedAt;
      }
      return { unlockedAt, progress: goal === 0 ? 0 : Math.min(100, Math.round((seen.size / goal) * 100)) };
    };

    return [
      {
        title: 'First Accepted',
        description: 'Solve your first problem.',
        ...reach(1, (s) => s.problemId),
      },
      {
        title: 'Two Languages',
        description: 'Get accepted in both JavaScript and Python.',
        ...reach(2, (s) => s.language),
      },
      {
        title: 'Full Set',
        description: `Solve all ${totalProblems} problems.`,
        ...reach(totalProblems, (s) => s.problemId),
      },
    ];
  }
}
