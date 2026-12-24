import { Request, Response, NextFunction } from 'express';
import { ResumeAnalysisService } from './resume-analysis.service';

export class ResumeAnalysisController {
  private analysisService: ResumeAnalysisService;

  constructor() {
    this.analysisService = new ResumeAnalysisService();
  }

  analyze = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      const analysis = await this.analysisService.analyze(userId, resumeId);

      res.status(202).json({
        status: 'success',
        data: { analysis },
      });
    } catch (error) {
      next(error);
    }
  };

  getAnalysis = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      const analysis = await this.analysisService.getAnalysis(userId, resumeId);

      res.status(200).json({
        status: 'success',
        data: { analysis },
      });
    } catch (error) {
      next(error);
    }
  };

  deleteAnalysis = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      await this.analysisService.deleteAnalysis(userId, resumeId);

      res.status(200).json({
        status: 'success',
        message: 'Analysis deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  reanalyze = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      const analysis = await this.analysisService.reanalyze(userId, resumeId);

      res.status(202).json({
        status: 'success',
        data: { analysis },
      });
    } catch (error) {
      next(error);
    }
  };
}
