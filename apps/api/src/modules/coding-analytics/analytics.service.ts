import { CodingAnalyticsRepository } from './analytics.repository';
import { AchievementEngine } from './achievement.engine';
import { LearningEngine } from './learning.engine';
import { TimelineEvent } from './types';
import { cacheService } from '../../lib/cache/cache.service';
import { CacheKeys } from '../../lib/cache/cache.keys';
import { CACHE_TTL } from '../../lib/cache/cache.ttl';

export class CodingAnalyticsService {
  private repo: CodingAnalyticsRepository;
  private achievementEngine: AchievementEngine;
  private learningEngine: LearningEngine;

  constructor() {
    this.repo = new CodingAnalyticsRepository();
    this.achievementEngine = new AchievementEngine();
    this.learningEngine = new LearningEngine();
  }

  async getReports(userId: string) {
    // Usually dash summary. Reusing analytics TTL.
    return cacheService.getOrSet(CacheKeys.dashboard.summary(userId), CACHE_TTL.DASHBOARD, async () => {
      const latestSubmissions = await this.repo.getLatestSubmissions(userId);
      const executionMetrics = await this.repo.getExecutionMetrics(userId);
      const reviewMetrics = await this.repo.getReviewMetrics(userId);

      return {
        latestSubmissions,
        executionMetrics,
        reviewMetrics,
      };
    });
  }

  async getHistory(userId: string, filters: any, page: number, limit: number) {
    // Pagination data generally shouldn't be strictly cached, or cache by page. Omitted cache for pagination to keep simple.
    return this.repo.getHistory(userId, filters, page, limit);
  }

  async getAnalytics(userId: string) {
    return cacheService.getOrSet(CacheKeys.coding.analytics(userId), CACHE_TTL.ANALYTICS, async () => {
      const { submissions, reviews } = await this.repo.getAnalyticsBaseData(userId);

      const problemsSolved = new Set(submissions.filter(s => s.status === 'ACCEPTED').map(s => s.problemId)).size;
      const totalSubmissions = submissions.length;
      const acceptedCount = submissions.filter(s => s.status === 'ACCEPTED').length;
      const acceptanceRate = totalSubmissions === 0 ? 0 : Math.round((acceptedCount / totalSubmissions) * 100);

      const averageScore = reviews.length === 0 ? 0 : Math.round(reviews.reduce((acc, curr) => acc + (curr.overallScore || 0), 0) / reviews.length);

      const difficultyDistribution = submissions.reduce((acc, curr) => {
        acc[curr.problem.difficulty] = (acc[curr.problem.difficulty] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const categoryDistribution = submissions.reduce((acc, curr) => {
        acc[curr.problem.category] = (acc[curr.problem.category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const languageDistribution = submissions.reduce((acc, curr) => {
        acc[curr.language] = (acc[curr.language] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return {
        problemsSolved,
        acceptanceRate,
        averageScore,
        difficultyDistribution,
        categoryDistribution,
        languageDistribution,
        totalSubmissions,
      };
    });
  }

  async getStatistics(userId: string) {
    return cacheService.getOrSet(CacheKeys.coding.statistics(userId), CACHE_TTL.ANALYTICS, async () => {
      const { submissions, reviews } = await this.repo.getAnalyticsBaseData(userId);
      const executionMetrics = await this.repo.getExecutionMetrics(userId);

      const acceptedCount = submissions.filter(s => s.status === 'ACCEPTED').length;
      const reviewAverage = reviews.length === 0 ? 0 : Math.round(reviews.reduce((acc, curr) => acc + (curr.overallScore || 0), 0) / reviews.length);

      return {
        currentStreak: 0, // Requires complex date math mapping, omitted for mock
        longestStreak: 0,
        practiceHours: Math.round((executionMetrics._avg.executionTimeMs || 0) * (executionMetrics._count.id) / 3600000),
        totalExecutions: executionMetrics._count.id,
        totalSubmissions: submissions.length,
        acceptedCount,
        reviewAverage,
      };
    });
  }

  async getAchievements(userId: string) {
    return cacheService.getOrSet(CacheKeys.coding.achievements(userId), CACHE_TTL.ACHIEVEMENTS, async () => {
      const { submissions } = await this.repo.getAnalyticsBaseData(userId);
      const acceptedCount = submissions.filter(s => s.status === 'ACCEPTED').length;
      const distinctCategories = new Set(submissions.map(s => s.problem.category)).size;
      const languages = new Set(submissions.map(s => s.language)).size;

      return this.achievementEngine.generateAchievements(acceptedCount, distinctCategories, languages);
    });
  }

  async getLearning(userId: string, targetCompany?: string) {
    return cacheService.getOrSet(CacheKeys.coding.learning(userId), CACHE_TTL.LEARNING, async () => {
      const { submissions } = await this.repo.getAnalyticsBaseData(userId);
      
      const categoryStats = submissions.reduce((acc, curr) => {
        const cat = curr.problem.category;
        if (!acc[cat]) acc[cat] = { attempts: 0, accepted: 0 };
        acc[cat].attempts++;
        if (curr.status === 'ACCEPTED') acc[cat].accepted++;
        return acc;
      }, {} as Record<string, { attempts: number, accepted: number }>);

      return this.learningEngine.generateLearningRoadmap(categoryStats, targetCompany);
    });
  }

  async getTimeline(userId: string) {
    return cacheService.getOrSet(CacheKeys.coding.timeline(userId), CACHE_TTL.ANALYTICS, async () => {
      const rawEvents = await this.repo.getTimelineEvents(userId);
      
      let timeline: TimelineEvent[] = [];

      rawEvents.workspaces.forEach(w => {
        timeline.push({
          id: w.id + '_create',
          type: 'WORKSPACE_CREATED',
          description: `Started solving ${w.problem.title}`,
          timestamp: w.createdAt,
        });
      });

      rawEvents.executions.forEach(e => {
        timeline.push({
          id: e.id + '_start',
          type: 'EXECUTION_STARTED',
          description: `Code execution started`,
          timestamp: e.createdAt,
        });
        if (e.status !== 'QUEUED' && e.status !== 'RUNNING') {
          timeline.push({
            id: e.id + '_complete',
            type: 'EXECUTION_COMPLETED',
            description: `Code execution finished with status ${e.status}`,
            timestamp: e.updatedAt,
          });
        }
      });

      rawEvents.submissions.forEach(s => {
        timeline.push({
          id: s.id + '_create',
          type: 'SUBMISSION_CREATED',
          description: `Submitted solution for ${s.problem.title}`,
          timestamp: s.submittedAt,
        });
        if (s.status !== 'QUEUED' && s.status !== 'RUNNING') {
          timeline.push({
            id: s.id + '_complete',
            type: 'SUBMISSION_COMPLETED',
            description: `Submission evaluated as ${s.status}`,
            timestamp: s.updatedAt,
          });
        }
      });

      rawEvents.reviews.forEach(r => {
        if (r.processingCompletedAt && r.processingStatus === 'COMPLETED') {
          timeline.push({
            id: r.id + '_review',
            type: 'REVIEW_COMPLETED',
            description: `AI Code Review completed`,
            timestamp: r.processingCompletedAt,
          });
        }
      });

      timeline.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      return timeline;
    });
  }

  async rebuildAnalyticsCache(userId: string) {
    // This is called by the AnalyticsWorker
    await Promise.all([
      cacheService.delete(CacheKeys.dashboard.summary(userId)),
      cacheService.delete(CacheKeys.coding.analytics(userId)),
      cacheService.delete(CacheKeys.coding.statistics(userId)),
      cacheService.delete(CacheKeys.coding.achievements(userId)),
      cacheService.delete(CacheKeys.coding.learning(userId)),
      cacheService.delete(CacheKeys.coding.timeline(userId))
    ]);

    // Pre-warm the cache
    await Promise.all([
      this.getReports(userId),
      this.getAnalytics(userId),
      this.getStatistics(userId),
      this.getAchievements(userId),
      this.getLearning(userId),
      this.getTimeline(userId)
    ]);
  }
}
