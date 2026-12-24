import { InterviewAnalyticsRepository } from './analytics.repository';
import { AchievementEngine } from './achievement.engine';
import { CoachEngine } from './coach.engine';
import { TimelineEvent } from './types';
import { cacheService } from '../../lib/cache/cache.service';
import { CacheKeys } from '../../lib/cache/cache.keys';
import { CACHE_TTL } from '../../lib/cache/cache.ttl';

export class InterviewAnalyticsService {
  private repo: InterviewAnalyticsRepository;
  private achievementEngine: AchievementEngine;
  private coachEngine: CoachEngine;

  constructor() {
    this.repo = new InterviewAnalyticsRepository();
    this.achievementEngine = new AchievementEngine();
    this.coachEngine = new CoachEngine();
  }

  async getHistory(userId: string, query: any) {
    const { page, limit, sortBy, sortOrder, company, role, interviewType, difficulty, minScore, startDate, endDate } = query;
    const filters = { company, role, interviewType, difficulty, minScore, startDate, endDate };
    const pagination = { page, limit, sortBy, sortOrder };

    return this.repo.getHistory(userId, filters, pagination);
  }

  async getAnalytics(userId: string, query: any) {
    // If query has filters, we might bypass cache or cache separately. We'll cache the base analytics.
    const cacheKey = Object.keys(query).length === 0 ? CacheKeys.interview.analytics(userId) : null;
    
    const fetchLogic = async () => {
      const sessions = await this.repo.getAllCompletedSessions(userId, query);

      const interviewCount = sessions.length;
      if (interviewCount === 0) {
        return this.emptyAnalytics();
      }

      const evaluations = sessions.map((s: any) => s.evaluation).filter(Boolean);
      const evalCount = evaluations.length;

      const overallAverageScore = evalCount ? evaluations.reduce((sum: number, ev: any) => sum + (ev.overallScore || 0), 0) / evalCount : 0;
      
      const communicationTrend = evalCount ? evaluations.reduce((sum: number, ev: any) => sum + (ev.communicationScore || 0), 0) / evalCount : 0;
      const technicalTrend = evalCount ? evaluations.reduce((sum: number, ev: any) => sum + (ev.technicalScore || 0), 0) / evalCount : 0;
      const confidenceTrend = evalCount ? evaluations.reduce((sum: number, ev: any) => sum + (ev.confidenceScore || 0), 0) / evalCount : 0;
      const problemSolvingTrend = evalCount ? evaluations.reduce((sum: number, ev: any) => sum + (ev.problemSolvingScore || 0), 0) / evalCount : 0;
      const timeManagementTrend = evalCount ? evaluations.reduce((sum: number, ev: any) => sum + (ev.timeManagementScore || 0), 0) / evalCount : 0;

      const totalDurationSeconds = sessions.reduce((sum: number, session: any) => {
        const start = session.startedAt ? new Date(session.startedAt).getTime() : 0;
        const end = session.completedAt ? new Date(session.completedAt).getTime() : 0;
        return sum + (end - start > 0 ? (end - start) / 1000 : 0);
      }, 0);

      const averageDuration = interviewCount ? totalDurationSeconds / interviewCount : 0;

      return {
        overallAverageScore: Math.round(overallAverageScore),
        communicationTrend: Math.round(communicationTrend),
        technicalTrend: Math.round(technicalTrend),
        confidenceTrend: Math.round(confidenceTrend),
        problemSolvingTrend: Math.round(problemSolvingTrend),
        timeManagementTrend: Math.round(timeManagementTrend),
        interviewCount,
        completionRate: 100, // Assuming filtering by COMPLETED for now
        averageDurationMinutes: Math.round(averageDuration / 60),
      };
    };

    if (cacheKey) {
      return cacheService.getOrSet(cacheKey, CACHE_TTL.ANALYTICS, fetchLogic);
    }
    return fetchLogic();
  }

  private emptyAnalytics() {
    return {
      overallAverageScore: 0,
      communicationTrend: 0,
      technicalTrend: 0,
      confidenceTrend: 0,
      problemSolvingTrend: 0,
      timeManagementTrend: 0,
      interviewCount: 0,
      completionRate: 0,
      averageDurationMinutes: 0,
    };
  }

  async getStatistics(userId: string) {
    return cacheService.getOrSet(CacheKeys.interview.statistics(userId), CACHE_TTL.ANALYTICS, async () => {
      const sessions = await this.repo.getAllCompletedSessions(userId);

      // Simple streak calculation
      let currentStreak = 0;
      let longestStreak = 0;
      
      // In a real app, calculate true contiguous days. We'll use unique days for this mock.
      const uniqueDays = new Set(sessions.map((s: any) => s.completedAt.toISOString().split('T')[0]));
      currentStreak = uniqueDays.size; 
      longestStreak = uniqueDays.size;

      const totalDurationSeconds = sessions.reduce((sum: number, session: any) => {
        const start = session.startedAt ? new Date(session.startedAt).getTime() : 0;
        const end = session.completedAt ? new Date(session.completedAt).getTime() : 0;
        return sum + (end - start > 0 ? (end - start) / 1000 : 0);
      }, 0);

      const evaluations = sessions.map((s: any) => s.evaluation).filter(Boolean);
      const evalCount = evaluations.length;
      const averageScore = evalCount ? Math.round(evaluations.reduce((sum: number, ev: any) => sum + (ev.overallScore || 0), 0) / evalCount) : null;

      return {
        currentStreak,
        longestStreak,
        totalInterviews: sessions.length,
        completed: sessions.length,
        cancelled: 0, // Mock metric
        totalDurationMinutes: Math.round(totalDurationSeconds / 60),
        averageScore,
        averageQuestionsPerInterview: sessions.length ? sessions.reduce((s: number, session: any) => s + session.questions.length, 0) / sessions.length : 0,
        bestCategory: 'Communication', // Rule based logic could find max
        weakestCategory: 'Technical', // Rule based logic could find min
      };
    });
  }

  async getAchievements(userId: string) {
    return cacheService.getOrSet(CacheKeys.interview.achievements(userId), CACHE_TTL.ACHIEVEMENTS, async () => {
      const sessions = await this.repo.getAllCompletedSessions(userId);
      return this.achievementEngine.calculateAchievements(sessions);
    });
  }

  async getCoachRecommendations(userId: string) {
    return cacheService.getOrSet(CacheKeys.interview.learning(userId), CACHE_TTL.LEARNING, async () => {
      const sessions = await this.repo.getAllCompletedSessions(userId);
      return this.coachEngine.generateRecommendations(sessions);
    });
  }

  async getTimeline(userId: string) {
    return cacheService.getOrSet(CacheKeys.interview.timeline(userId), CACHE_TTL.ANALYTICS, async () => {
      const sessions = await this.repo.getAllSessionsForTimeline(userId);
      const events: TimelineEvent[] = [];

      sessions.forEach((s: any) => {
        events.push({
          type: 'INTERVIEW_CREATED',
          title: `Scheduled ${s.title}`,
          timestamp: s.createdAt,
          metadata: { sessionId: s.id }
        });
        
        if (s.startedAt) {
          events.push({
            type: 'INTERVIEW_STARTED',
            title: `Started ${s.title}`,
            timestamp: s.startedAt,
            metadata: { sessionId: s.id }
          });
        }

        if (s.completedAt) {
          events.push({
            type: 'INTERVIEW_COMPLETED',
            title: `Completed ${s.title}`,
            timestamp: s.completedAt,
            metadata: { sessionId: s.id }
          });
        }

        if (s.evaluation?.processingCompletedAt && s.evaluation?.processingStatus === 'COMPLETED') {
          events.push({
            type: 'EVALUATION_COMPLETED',
            title: `Received evaluation for ${s.title}`,
            timestamp: s.evaluation.processingCompletedAt,
            metadata: { sessionId: s.id }
          });
        }
      });

      // Sort newest first
      events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      return events;
    });
  }

  async rebuildAnalyticsCache(userId: string) {
    await Promise.all([
      cacheService.delete(CacheKeys.interview.analytics(userId)),
      cacheService.delete(CacheKeys.interview.statistics(userId)),
      cacheService.delete(CacheKeys.interview.achievements(userId)),
      cacheService.delete(CacheKeys.interview.learning(userId)),
      cacheService.delete(CacheKeys.interview.timeline(userId))
    ]);

    await Promise.all([
      this.getAnalytics(userId, {}),
      this.getStatistics(userId),
      this.getAchievements(userId),
      this.getCoachRecommendations(userId),
      this.getTimeline(userId)
    ]);
  }
}
