import { Router } from 'express';
import { AuthController } from './auth.controller';
import { requireAuth } from '../../middleware/auth';
import { rateLimit } from 'express-rate-limit';

const router = Router();
const authController = new AuthController();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  skip: () => process.env.NODE_ENV === 'test',
  message: { status: 'error', message: 'Too many login attempts, please try again later' },
});

const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skip: () => process.env.NODE_ENV === 'test',
  message: { status: 'error', message: 'Too many password recovery attempts, please try again later' },
});

router.post('/register', authController.register);
router.post('/login', loginLimiter, authController.login);
router.post('/google', loginLimiter, authController.googleLogin);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// Protected routes
router.get('/me', requireAuth, authController.getCurrentUser);
router.delete('/me', requireAuth, authController.deleteAccount);
router.patch('/password', requireAuth, authController.updatePassword);
router.post('/google/link', requireAuth, authController.linkGoogleAccount);

// Password recovery & email verification
router.post('/forgot-password', recoveryLimiter, authController.forgotPassword);
router.post('/reset-password', recoveryLimiter, authController.resetPassword);
router.post('/verify-email', recoveryLimiter, authController.verifyEmail);
router.post('/resend-verification', recoveryLimiter, authController.resendVerification);
router.patch('/onboarding', requireAuth, authController.updateOnboarding);

export default router;
