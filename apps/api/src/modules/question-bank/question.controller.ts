import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { questionService } from './question.service';
import { QuestionFilterQuery } from './question.types';

export class QuestionController {
  async createQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const createdById = req.user?.userId;
      const question = await questionService.createQuestion(req.body, createdById);
      res.status(201).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async updateQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const question = await questionService.updateQuestion(id, req.body);
      res.status(200).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async submitReview(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const question = await questionService.submitReview(id);
      res.status(200).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async approveQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const question = await questionService.approveQuestion(id);
      res.status(200).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async rejectQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const question = await questionService.rejectQuestion(id, req.body.reviewNote);
      res.status(200).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async retireQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const question = await questionService.retireQuestion(id);
      res.status(200).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      await questionService.deleteQuestion(id);
      res.status(200).json({
        success: true,
        message: 'Question deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  async getQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const isAdmin = req.user?.role === 'ADMIN';
      const question = await questionService.getQuestionById(id, isAdmin);
      res.status(200).json({
        success: true,
        data: { question },
      });
    } catch (error) {
      next(error);
    }
  }

  async listQuestions(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const isAdmin = req.user?.role === 'ADMIN';
      const query = req.query as unknown as QuestionFilterQuery;
      const result = await questionService.listQuestions(query, isAdmin);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const questionController = new QuestionController();
