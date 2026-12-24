import { Request, Response, NextFunction } from 'express';
import { CodeExecutionService } from './execution.service';
import { runExecutionSchema } from './execution.validation';

export class CodeExecutionController {
  private service: CodeExecutionService;

  constructor() {
    this.service = new CodeExecutionService();
  }

  run = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const { workspaceId, language, sourceCode, stdin } = runExecutionSchema.parse(req.body);

      const execution = await this.service.runCode(userId, workspaceId, language, sourceCode, stdin);

      // Return 202 Accepted because execution happens in background
      res.status(202).json({
        status: 'success',
        data: { execution },
      });
    } catch (error) {
      next(error);
    }
  };

  getExecution = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const executionId = req.params.executionId as string;

      const execution = await this.service.getExecution(userId, executionId);

      res.status(200).json({
        status: 'success',
        data: { execution },
      });
    } catch (error) {
      next(error);
    }
  };

  getExecutionHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const workspaceId = req.params.workspaceId as string;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await this.service.getExecutionHistory(userId, workspaceId, page, limit);

      res.status(200).json({
        status: 'success',
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteExecution = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const executionId = req.params.executionId as string;

      await this.service.deleteExecution(userId, executionId);

      res.status(200).json({
        status: 'success',
        message: 'Execution deleted',
      });
    } catch (error) {
      next(error);
    }
  };
}
