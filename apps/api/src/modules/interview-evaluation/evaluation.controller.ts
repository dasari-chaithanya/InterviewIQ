import { Request, Response, NextFunction } from 'express';
import { InterviewEvaluationService } from './evaluation.service';

export class InterviewEvaluationController {
  private evaluationService: InterviewEvaluationService;

  constructor() {
    this.evaluationService = new InterviewEvaluationService();
  }

  evaluate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const evaluation = await this.evaluationService.evaluate(userId, sessionId);

      res.status(202).json({
        status: 'success',
        data: { evaluation },
      });
    } catch (error) {
      next(error);
    }
  };

  getEvaluation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const evaluation = await this.evaluationService.getEvaluation(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { evaluation },
      });
    } catch (error) {
      next(error);
    }
  };

  getReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const report = await this.evaluationService.getReport(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { report },
      });
    } catch (error) {
      next(error);
    }
  };

  deleteEvaluation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      await this.evaluationService.deleteEvaluation(userId, sessionId);

      res.status(200).json({
        status: 'success',
        message: 'Evaluation deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  reanalyze = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const evaluation = await this.evaluationService.reanalyze(userId, sessionId);

      res.status(202).json({
        status: 'success',
        data: { evaluation },
      });
    } catch (error) {
      next(error);
    }
  };
}
