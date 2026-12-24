import { Request, Response, NextFunction } from 'express';
import { InterviewRuntimeService } from './runtime.service';
import { updateRuntimeSchema, saveAnswerSchema } from './runtime.validation';

export class InterviewRuntimeController {
  private runtimeService: InterviewRuntimeService;

  constructor() {
    this.runtimeService = new InterviewRuntimeService();
  }

  start = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const session = await this.runtimeService.startInterview(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { session },
      });
    } catch (error) {
      next(error);
    }
  };

  pause = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const session = await this.runtimeService.pauseInterview(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { session },
      });
    } catch (error) {
      next(error);
    }
  };

  resume = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const session = await this.runtimeService.resumeInterview(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { session },
      });
    } catch (error) {
      next(error);
    }
  };

  end = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const session = await this.runtimeService.endInterview(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { session },
      });
    } catch (error) {
      next(error);
    }
  };

  getRuntime = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const runtimeState = await this.runtimeService.getRuntimeState(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { runtimeState },
      });
    } catch (error) {
      next(error);
    }
  };

  updateRuntime = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const data = updateRuntimeSchema.parse(req.body);

      const runtimeState = await this.runtimeService.navigateQuestion(userId, sessionId, data.action, data.targetIndex);

      res.status(200).json({
        status: 'success',
        data: { runtimeState },
      });
    } catch (error) {
      next(error);
    }
  };

  saveAnswer = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const questionId = req.params.questionId as string;
      const data = saveAnswerSchema.parse(req.body);

      const answer = await this.runtimeService.saveAnswer(userId, sessionId, questionId, data);

      res.status(200).json({
        status: 'success',
        data: { answer },
      });
    } catch (error) {
      next(error);
    }
  };

  getAnswer = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const questionId = req.params.questionId as string;

      const answer = await this.runtimeService.getAnswer(userId, sessionId, questionId);

      res.status(200).json({
        status: 'success',
        data: { answer },
      });
    } catch (error) {
      next(error);
    }
  };
}
