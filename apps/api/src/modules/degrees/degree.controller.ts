import { Request, Response, NextFunction } from 'express';
import { degreeService } from './degree.service';

export class DegreeController {
  getDegrees = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const degrees = await degreeService.listActiveDegrees(search);

      res.status(200).json({
        status: 'success',
        data: {
          degrees,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}

export const degreeController = new DegreeController();
