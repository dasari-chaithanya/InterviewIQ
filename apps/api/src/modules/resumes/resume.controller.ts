import { Request, Response, NextFunction } from 'express';
import { ResumeService } from './resume.service';
import { uploadResumeSchema, updateResumeSchema, resumeQuerySchema } from './resume.validation';
import { AppError } from '../../common/errors/AppError';

export class ResumeController {
  private resumeService: ResumeService;

  constructor() {
    this.resumeService = new ResumeService();
  }

  upload = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const file = req.file;

      if (!file) {
        throw new AppError('No file provided', 400);
      }

      const data = uploadResumeSchema.parse(req.body);
      const resume = await this.resumeService.uploadResume(userId, data, file);

      res.status(201).json({
        status: 'success',
        data: { resume },
      });
    } catch (error) {
      next(error);
    }
  };

  getAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const query = resumeQuerySchema.parse(req.query);
      
      const { page, limit, sortBy, sortOrder, status, isPrimary } = query;
      const filters = { status, isPrimary };
      const pagination = { page, limit, sortBy, sortOrder };

      const result = await this.resumeService.getResumes(userId, filters, pagination);

      res.status(200).json({
        status: 'success',
        data: { resumes: result.data },
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      const resume = await this.resumeService.getResume(userId, resumeId);

      res.status(200).json({
        status: 'success',
        data: { resume },
      });
    } catch (error) {
      next(error);
    }
  };

  getFile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const { mimeType, content } = await this.resumeService.getFile(userId, req.params.resumeId as string);
      res.type(mimeType).send(content);
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;
      const data = updateResumeSchema.parse(req.body);

      const resume = await this.resumeService.updateResume(userId, resumeId, data);

      res.status(200).json({
        status: 'success',
        data: { resume },
      });
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      await this.resumeService.deleteResume(userId, resumeId);

      res.status(200).json({
        status: 'success',
        message: 'Resume deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  setPrimary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      const resume = await this.resumeService.setPrimary(userId, resumeId);

      res.status(200).json({
        status: 'success',
        data: { resume },
      });
    } catch (error) {
      next(error);
    }
  };

  getPrimary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;

      const resume = await this.resumeService.getPrimary(userId);

      res.status(200).json({
        status: 'success',
        data: { resume },
      });
    } catch (error) {
      next(error);
    }
  };

  getVersions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const resumeId = req.params.resumeId as string;

      const versions = await this.resumeService.getVersions(userId, resumeId);

      res.status(200).json({
        status: 'success',
        data: { versions },
      });
    } catch (error) {
      next(error);
    }
  };
}
