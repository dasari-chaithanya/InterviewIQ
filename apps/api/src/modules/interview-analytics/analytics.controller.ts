import { Request, Response, NextFunction } from 'express';
import { InterviewAnalyticsService } from './analytics.service';
import { historyQuerySchema, analyticsQuerySchema } from './analytics.validation';

export class InterviewAnalyticsController {
  private analyticsService: InterviewAnalyticsService;

  constructor() {
    this.analyticsService = new InterviewAnalyticsService();
  }

  getHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const query = historyQuerySchema.parse(req.query);

      const result = await this.analyticsService.getHistory(userId, query);

      res.status(200).json({
        status: 'success',
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  getAnalytics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const query = analyticsQuerySchema.parse(req.query);

      const analytics = await this.analyticsService.getAnalytics(userId, query);

      res.status(200).json({
        status: 'success',
        data: { analytics },
      });
    } catch (error) {
      next(error);
    }
  };

  getStatistics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;

      const statistics = await this.analyticsService.getStatistics(userId);

      res.status(200).json({
        status: 'success',
        data: { statistics },
      });
    } catch (error) {
      next(error);
    }
  };

  getAchievements = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;

      const achievements = await this.analyticsService.getAchievements(userId);

      res.status(200).json({
        status: 'success',
        data: { achievements },
      });
    } catch (error) {
      next(error);
    }
  };

  getCoachRecommendations = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;

      const recommendations = await this.analyticsService.getCoachRecommendations(userId);

      res.status(200).json({
        status: 'success',
        data: { recommendations },
      });
    } catch (error) {
      next(error);
    }
  };

  getTimeline = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;

      const timeline = await this.analyticsService.getTimeline(userId);

      res.status(200).json({
        status: 'success',
        data: { timeline },
      });
    } catch (error) {
      next(error);
    }
  };
}
