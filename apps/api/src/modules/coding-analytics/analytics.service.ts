import { CodingAnalyticsRepository } from './analytics.repository';
import { AchievementEngine } from './achievement.engine';
import { buildCodingAnalytics } from './analytics.builder';
import { TimelineEvent } from './types';
import { cacheService } from '../../lib/cache/cache.service';
import { CacheKeys } from '../../lib/cache/cache.keys';
import { CACHE_TTL } from '../../lib/cache/cache.ttl';

export class CodingAnalyticsService {
  private repo: CodingAnalyticsRepository;
  private achievementEngine: AchievementEngine;

  constructor() {
    this.repo = new CodingAnalyticsRepository();
    this.achievementEngine = new AchievementEngine();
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

  /**
   * Counts come from judged submissions only. Submissions that failed because the
   * runner was unavailable are left out. Not cached, so a new result shows at once.
   */
  async getAnalytics(userId: string) {
    const { submissions, problems } = await this.repo.getAnalyticsBaseData(userId);
    return buildCodingAnalytics(submissions, problems);
  }

  async getAchievements(userId: string) {
    const { submissions, problems } = await this.repo.getAnalyticsBaseData(userId);
    return this.achievementEngine.generateAchievements(submissions, problems.length);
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
      cacheService.delete(CacheKeys.coding.timeline(userId))
    ]);

    // Pre-warm the cache
    await Promise.all([
      this.getReports(userId),
      this.getTimeline(userId)
    ]);
  }
}
