import { Request, Response, NextFunction } from 'express';
import { CodeSubmissionService } from './submission.service';
import { submitSolutionSchema } from './submission.validation';

export class CodeSubmissionController {
  private service: CodeSubmissionService;

  constructor() {
    this.service = new CodeSubmissionService();
  }

  submit = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const { workspaceId, language, sourceCode } = submitSolutionSchema.parse(req.body);

      const submission = await this.service.submitCode(userId, workspaceId, language, sourceCode);

      // Return 202 Accepted because evaluation happens in background
      res.status(202).json({
        status: 'success',
        data: { submission },
      });
    } catch (error) {
      next(error);
    }
  };

  getSubmission = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const submissionId = req.params.submissionId as string;

      const submission = await this.service.getSubmission(userId, submissionId);

      res.status(200).json({
        status: 'success',
        data: { submission },
      });
    } catch (error) {
      next(error);
    }
  };

  getWorkspaceHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const workspaceId = req.params.workspaceId as string;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await this.service.getSubmissionHistoryByWorkspace(userId, workspaceId, page, limit);

      res.status(200).json({
        status: 'success',
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  getProblemHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const problemId = req.params.problemId as string;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await this.service.getSubmissionHistoryByProblem(userId, problemId, page, limit);

      res.status(200).json({
        status: 'success',
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteSubmission = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const submissionId = req.params.submissionId as string;

      await this.service.deleteSubmission(userId, submissionId);

      res.status(200).json({
        status: 'success',
        message: 'Submission deleted',
      });
    } catch (error) {
      next(error);
    }
  };
}
