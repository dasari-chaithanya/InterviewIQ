import { Request, Response, NextFunction } from 'express';
import { CodingProblemService } from './problem.service';
import { problemQuerySchema } from './problem.validation';

export class CodingProblemController {
  private service: CodingProblemService;

  constructor() {
    this.service = new CodingProblemService();
  }

  getProblems = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId; // Optional for public access, but populated if token present
      const query = problemQuerySchema.parse(req.query);

      const result = await this.service.getProblems(query, userId);

      res.status(200).json({
        status: 'success',
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  };

  getFeatured = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const problems = await this.service.getFeaturedProblems();

      res.status(200).json({
        status: 'success',
        data: { problems },
      });
    } catch (error) {
      next(error);
    }
  };

  getProblem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId;
      const problemId = req.params.problemId as string;

      const problem = await this.service.getProblemById(problemId, userId);

      res.status(200).json({
        status: 'success',
        data: { problem },
      });
    } catch (error) {
      next(error);
    }
  };

  bookmark = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const problemId = req.params.problemId as string;

      await this.service.bookmarkProblem(userId, problemId);

      res.status(200).json({
        status: 'success',
        message: 'Problem bookmarked',
      });
    } catch (error) {
      next(error);
    }
  };

  removeBookmark = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const problemId = req.params.problemId as string;

      await this.service.removeBookmark(userId, problemId);

      res.status(200).json({
        status: 'success',
        message: 'Bookmark removed',
      });
    } catch (error) {
      next(error);
    }
  };

  getBookmarks = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;

      const bookmarks = await this.service.getUserBookmarks(userId);

      res.status(200).json({
        status: 'success',
        data: { bookmarks },
      });
    } catch (error) {
      next(error);
    }
  };
}
