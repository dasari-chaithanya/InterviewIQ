import { Request, Response, NextFunction } from 'express';
import { CodingWorkspaceService } from './workspace.service';
import { createWorkspaceSchema, updateWorkspaceSchema, changeLanguageSchema } from './workspace.validation';

export class CodingWorkspaceController {
  private service: CodingWorkspaceService;

  constructor() {
    this.service = new CodingWorkspaceService();
  }

  createOrGetWorkspace = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const { problemId, language } = createWorkspaceSchema.parse(req.body);

      const workspace = await this.service.getOrCreateWorkspace(userId, problemId, language);

      res.status(200).json({
        status: 'success',
        data: { workspace },
      });
    } catch (error) {
      next(error);
    }
  };

  getWorkspaceByProblem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const problemId = req.params.problemId as string;

      const workspace = await this.service.getOrCreateWorkspace(userId, problemId);

      res.status(200).json({
        status: 'success',
        data: { workspace },
      });
    } catch (error) {
      next(error);
    }
  };

  getWorkspaceById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const workspaceId = req.params.workspaceId as string;

      const workspace = await this.service.getWorkspaceById(userId, workspaceId);

      res.status(200).json({
        status: 'success',
        data: { workspace },
      });
    } catch (error) {
      next(error);
    }
  };

  updateWorkspace = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const workspaceId = req.params.workspaceId as string;
      const { currentCode, isAutosave, metadata } = updateWorkspaceSchema.parse(req.body);

      const workspace = await this.service.updateWorkspace(userId, workspaceId, currentCode, isAutosave, metadata);

      res.status(200).json({
        status: 'success',
        data: { workspace },
      });
    } catch (error) {
      next(error);
    }
  };

  resetWorkspace = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const workspaceId = req.params.workspaceId as string;

      const workspace = await this.service.resetWorkspace(userId, workspaceId);

      res.status(200).json({
        status: 'success',
        data: { workspace },
      });
    } catch (error) {
      next(error);
    }
  };

  changeLanguage = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const workspaceId = req.params.workspaceId as string;
      const { language } = changeLanguageSchema.parse(req.body);

      const workspace = await this.service.changeLanguage(userId, workspaceId, language);

      res.status(200).json({
        status: 'success',
        data: { workspace },
      });
    } catch (error) {
      next(error);
    }
  };

  getUserWorkspaces = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await this.service.getUserWorkspaces(userId, page, limit);

      res.status(200).json({
        status: 'success',
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };
}
