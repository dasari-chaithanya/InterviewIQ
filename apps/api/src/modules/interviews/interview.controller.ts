import { Request, Response, NextFunction } from 'express';
import { InterviewService } from './interview.service';
import { SchedulingService } from './scheduling.service';
import { createSessionSchema, updateSessionSchema, queryParamsSchema, scheduleSessionSchema } from './interview.validation';

/**
 * Candidate-safe question projection (Phase 4D).
 * Session snapshots carry bank internals (metadata.rubric/expectedAnswer,
 * sourceQuestionId) that must never reach candidates. Mirrors the safe
 * shape used by getQuestions; internal service callers are untouched.
 */
function toCandidateSessionQuestion(q: any) {
  return {
    id: q.id,
    order: q.order,
    type: q.type,
    title: q.title,
    description: q.description,
    difficulty: q.difficulty,
    expectedDurationSeconds: q.expectedDurationSeconds,
    createdAt: q.createdAt,
  };
}

function toCandidateSession(session: any) {
  if (!session || !Array.isArray(session.questions)) return session;
  const { questions, ...rest } = session;
  return { ...rest, questions: questions.map(toCandidateSessionQuestion) };
}

export class InterviewController {
  private interviewService: InterviewService;
  private schedulingService: SchedulingService;

  constructor() {
    this.interviewService = new InterviewService();
    this.schedulingService = new SchedulingService();
  }

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const data = createSessionSchema.parse(req.body);

      const session = await this.interviewService.createSession(userId, {
        ...data,
        configuration: req.body
      });

      res.status(201).json({
        status: 'success',
        data: { session },
      });
    } catch (error) {
      next(error);
    }
  };

  getAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const query = queryParamsSchema.parse(req.query);

      const { page, limit, sortBy, sortOrder, status, role, company, interviewType, difficulty } = query;
      const filters = { status, role, company, interviewType, difficulty };
      const pagination = { page, limit, sortBy, sortOrder };

      const result = await this.interviewService.getSessions(userId, filters, pagination);

      res.status(200).json({
        status: 'success',
        data: { sessions: result.data },
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const session = await this.interviewService.getSession(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { session: toCandidateSession(session) },
      });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const data = updateSessionSchema.parse(req.body);

      const session = await this.interviewService.updateSession(userId, sessionId, data);

      res.status(200).json({
        status: 'success',
        data: { session },
      });
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      await this.interviewService.deleteSession(userId, sessionId);

      res.status(200).json({
        status: 'success',
        message: 'Session deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  generateQuestions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const result = await this.interviewService.generateQuestions(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getQuestions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;

      const questions = await this.interviewService.getQuestions(userId, sessionId);

      res.status(200).json({
        status: 'success',
        data: { questions },
      });
    } catch (error) {
      next(error);
    }
  };

  schedule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const body = scheduleSessionSchema.parse(req.body);

      const scheduled = await this.schedulingService.schedule(userId, sessionId, body);

      res.status(200).json({
        status: 'success',
        data: { session: scheduled },
      });
    } catch (error) {
      next(error);
    }
  };

  reschedule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const sessionId = req.params.sessionId as string;
      const body = scheduleSessionSchema.parse(req.body);

      const scheduled = await this.schedulingService.reschedule(userId, sessionId, body);

      res.status(200).json({
        status: 'success',
        data: { session: scheduled },
      });
    } catch (error) {
      next(error);
    }
  };
}
