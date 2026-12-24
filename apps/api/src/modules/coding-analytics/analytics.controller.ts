import { Request, Response, NextFunction } from 'express';
import { CodingAnalyticsService } from './analytics.service';
import { historyQuerySchema, analyticsQuerySchema, learningQuerySchema } from './analytics.validation';

export class CodingAnalyticsController {
  private service: CodingAnalyticsService;

  constructor() {
    this.service = new CodingAnalyticsService();
  }

  getReports = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const reports = await this.service.getReports(userId);
      res.status(200).json({ status: 'success', data: reports });
    } catch (error) {
      next(error);
    }
  };

  getHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const filters = historyQuerySchema.parse(req.query);
      const { page, limit, ...restFilters } = filters;

      const result = await this.service.getHistory(userId, restFilters, page, limit);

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
      const analytics = await this.service.getAnalytics(userId);
      res.status(200).json({ status: 'success', data: analytics });
    } catch (error) {
      next(error);
    }
  };

  getStatistics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const statistics = await this.service.getStatistics(userId);
      res.status(200).json({ status: 'success', data: statistics });
    } catch (error) {
      next(error);
    }
  };

  getAchievements = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const achievements = await this.service.getAchievements(userId);
      res.status(200).json({ status: 'success', data: achievements });
    } catch (error) {
      next(error);
    }
  };

  getLearning = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const { targetCompany } = learningQuerySchema.parse(req.query);
      const learning = await this.service.getLearning(userId, targetCompany);
      res.status(200).json({ status: 'success', data: learning });
    } catch (error) {
      next(error);
    }
  };

  getTimeline = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const timeline = await this.service.getTimeline(userId);
      res.status(200).json({ status: 'success', data: timeline });
    } catch (error) {
      next(error);
    }
  };
}
