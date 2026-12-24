import { Request, Response, NextFunction } from 'express';
import { UserService } from './user.service';
import { updateProfileSchema, updatePreferencesSchema } from './user.validation';

export class UserController {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  getProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const profile = await this.userService.getProfile(userId);

      res.status(200).json({
        status: 'success',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const data = updateProfileSchema.parse(req.body);
      
      const profile = await this.userService.updateProfile(userId, data);

      res.status(200).json({
        status: 'success',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  };

  updatePreferences = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const data = updatePreferencesSchema.parse(req.body);

      const profile = await this.userService.updatePreferences(userId, data);

      res.status(200).json({
        status: 'success',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  };

  updateAvatar = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const file = req.file;

      if (!file) {
        return res.status(400).json({
          status: 'error',
          message: 'No image file provided',
        });
      }

      const profile = await this.userService.uploadAvatar(userId, file);

      res.status(200).json({
        status: 'success',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  };

  deleteAvatar = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      
      const profile = await this.userService.deleteAvatar(userId);

      res.status(200).json({
        status: 'success',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  };

  getDashboard = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const dashboard = await this.userService.getDashboard(userId);

      res.status(200).json({
        status: 'success',
        data: { dashboard },
      });
    } catch (error) {
      next(error);
    }
  };
}
