import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { registerSchema, loginSchema, updatePasswordSchema, forgotPasswordSchema, resetPasswordSchema, onboardingSchema, googleAuthSchema, deleteAccountSchema, verifyEmailSchema, resendVerificationSchema } from './auth.validation';
import { setRefreshTokenCookie, clearRefreshTokenCookie } from '../../utils/cookie.util';

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = registerSchema.parse(req.body);
      const result = await this.authService.register(data, req.ip, req.headers['user-agent']);
      
      setRefreshTokenCookie(res, result.refreshToken);
      
      res.status(201).json({
        status: 'success',
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = loginSchema.parse(req.body);
      const result = await this.authService.login(data, req.ip, req.headers['user-agent']);
      
      setRefreshTokenCookie(res, result.refreshToken);
      
      res.status(200).json({
        status: 'success',
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.cookies?.refreshToken;
      if (!token) {
        return res.status(401).json({ status: 'error', message: 'Invalid or expired refresh token' });
      }

      const result = await this.authService.refresh(token, req.ip, req.headers['user-agent']);
      
      setRefreshTokenCookie(res, result.refreshToken);
      
      res.status(200).json({
        status: 'success',
        data: {
          user: result.user,
          accessToken: result.accessToken,
        },
      });
    } catch (error) {
      clearRefreshTokenCookie(res);
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.cookies?.refreshToken;
      await this.authService.logout(token);
      
      clearRefreshTokenCookie(res);
      
      res.status(200).json({
        status: 'success',
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  updatePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = updatePasswordSchema.parse(req.body);
      // Assuming requireAuth middleware adds req.user
      const userId = (req as any).user.userId;
      
      await this.authService.updatePassword(userId, data);
      
      res.status(200).json({
        status: 'success',
        message: 'Password updated successfully. Please log in again.',
      });
    } catch (error) {
      next(error);
    }
  };

  forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = forgotPasswordSchema.parse(req.body);
      await this.authService.requestPasswordReset(data.email);
      res.status(202).json({
        status: 'success',
        message: 'If an account exists for that email, password reset instructions will be sent.',
      });
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = resetPasswordSchema.parse(req.body);
      await this.authService.resetPassword(data.token, data.newPassword);
      res.status(200).json({ status: 'success', message: 'Password has been reset successfully.' });
    } catch (error) {
      next(error);
    }
  };

  verifyEmail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = verifyEmailSchema.parse(req.body);
      await this.authService.verifyEmail(data.token);
      res.status(200).json({ status: 'success', message: 'Email verified successfully.' });
    } catch (error) {
      next(error);
    }
  };

  resendVerification = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = resendVerificationSchema.parse(req.body);
      await this.authService.requestEmailVerification(data.email);
      res.status(202).json({
        status: 'success',
        message: 'If an unverified account exists for that email, a verification link will be sent.',
      });
    } catch (error) {
      next(error);
    }
  };

  googleLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { idToken } = googleAuthSchema.parse(req.body);
      const result = await this.authService.googleLogin(idToken, req.ip, req.headers['user-agent']);
      setRefreshTokenCookie(res, result.refreshToken);
      res.status(200).json({ status: 'success', data: { user: result.user, accessToken: result.accessToken } });
    } catch (error) {
      next(error);
    }
  };

  linkGoogleAccount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { idToken } = googleAuthSchema.parse(req.body);
      await this.authService.linkGoogleAccount((req as any).user.userId, idToken);
      res.status(200).json({ status: 'success', message: 'Google account linked successfully.' });
    } catch (error) {
      next(error);
    }
  };

  deleteAccount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { password } = deleteAccountSchema.parse(req.body || {});
      await this.authService.deleteAccount((req as any).user.userId, password);
      clearRefreshTokenCookie(res);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  updateOnboarding = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = onboardingSchema.parse(req.body);
      const userId = (req as any).user.userId;
      const user = await this.authService.updateOnboarding(userId, data);
      res.status(200).json({ status: 'success', data: { user } });
    } catch (error) {
      next(error);
    }
  };

  getCurrentUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const user = await this.authService.getCurrentUser(userId);
      
      res.status(200).json({
        status: 'success',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };
}
