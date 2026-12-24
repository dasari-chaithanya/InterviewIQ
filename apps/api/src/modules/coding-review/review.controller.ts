import { Request, Response, NextFunction } from 'express';
import { CodeReviewService } from './review.service';

export class CodeReviewController {
  private service: CodeReviewService;

  constructor() {
    this.service = new CodeReviewService();
  }

  analyze = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const submissionId = req.params.submissionId as string;

      const review = await this.service.analyzeSubmission(userId, submissionId);

      // Return 202 Accepted because evaluation happens in background
      res.status(202).json({
        status: 'success',
        data: { review },
      });
    } catch (error) {
      next(error);
    }
  };

  getReview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const submissionId = req.params.submissionId as string;

      const review = await this.service.getReview(userId, submissionId);

      res.status(200).json({
        status: 'success',
        data: { review },
      });
    } catch (error) {
      next(error);
    }
  };

  reanalyze = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const submissionId = req.params.submissionId as string;

      const review = await this.service.reanalyzeSubmission(userId, submissionId);

      res.status(202).json({
        status: 'success',
        data: { review },
      });
    } catch (error) {
      next(error);
    }
  };

  deleteReview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const submissionId = req.params.submissionId as string;

      await this.service.deleteReview(userId, submissionId);

      res.status(200).json({
        status: 'success',
        message: 'Review deleted',
      });
    } catch (error) {
      next(error);
    }
  };
}
