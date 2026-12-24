import { AuthRepository } from './auth.repository';
import { RegisterInput, LoginInput, UpdatePasswordInput } from './auth.validation';
import { hashPassword, comparePasswords } from '../../utils/password.util';
import { generateAccessToken, generateRefreshToken } from '../../utils/jwt.util';
import { AppError, ValidationError } from '../../common/errors/AppError';
import crypto from 'crypto';
import { Prisma, User } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env';

import { emailService } from '../../lib/email/email.service';
import { degreeService } from '../degrees/degree.service';

export class AuthService {
  private repository: AuthRepository;
  private googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

  constructor() {
    this.repository = new AuthRepository();
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async register(data: RegisterInput, ipAddress?: string, userAgent?: string) {
    const existingUser = await this.repository.findUserByEmail(data.email);
    if (existingUser) {
      throw new ValidationError('Email already in use');
    }

    const passwordHash = await hashPassword(data.password);
    
    const user = await this.repository.createUser({
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      passwordHash,
    });

    // Generate and send verification email
    try {
      const rawVerificationToken = crypto.randomBytes(32).toString('hex');
      await this.repository.createEmailVerificationToken({
        tokenHash: this.hashToken(rawVerificationToken),
        userId: user.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      });
      await emailService.sendVerificationEmail(user.email, rawVerificationToken);
    } catch {
      // Non-fatal if email dispatch fails during signup
    }

    return this.generateAuthTokens(user, ipAddress, userAgent);
  }

  async login(data: LoginInput, ipAddress?: string, userAgent?: string) {
    const user = await this.repository.findUserByEmail(data.email);
    if (!user) {
      throw new ValidationError('Invalid email or password');
    }

    if (!user.isActive || !user.passwordHash) {
      throw new ValidationError('Invalid email or password');
    }

    const isPasswordValid = await comparePasswords(data.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new ValidationError('Invalid email or password');
    }

    return this.generateAuthTokens(user, ipAddress, userAgent);
  }

  async refresh(token: string, ipAddress?: string, userAgent?: string) {
    const tokenHash = this.hashToken(token);
    const storedToken = await this.repository.findRefreshToken(tokenHash);

    if (!storedToken) {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    const sessionRevoked = storedToken.sessionId ? await this.repository.isSessionRevoked(storedToken.sessionId) : false;
    if (storedToken.revokedAt || storedToken.expiresAt < new Date() || sessionRevoked) {
      if (storedToken.revokedAt && storedToken.sessionId) {
        await this.repository.revokeAllUserSessions(storedToken.userId);
      }
      throw new AppError('Invalid or expired refresh token', 401);
    }

    // Revoke old token (token rotation)
    await this.repository.revokeRefreshToken(tokenHash);

    const user = await this.repository.findUserById(storedToken.userId);
    if (!user) {
      throw new AppError('User no longer exists', 401);
    }

    if (!user.isActive) throw new AppError('Account is unavailable', 401);
    return this.generateAuthTokens(user, ipAddress, userAgent);
  }

  async logout(token: string) {
    if (!token) return;
    const tokenHash = this.hashToken(token);
    const storedToken = await this.repository.findRefreshToken(tokenHash);
    if (storedToken?.sessionId) {
      await this.repository.revokeSession(storedToken.sessionId);
    } else {
      await this.repository.revokeRefreshToken(tokenHash);
    }
  }

  async updatePassword(userId: string, data: UpdatePasswordInput) {
    const user = await this.repository.findUserById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    if (!user.passwordHash) throw new ValidationError('Password authentication is not configured for this account');
    const isPasswordValid = await comparePasswords(data.currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      throw new ValidationError('Invalid current password');
    }

    const passwordHash = await hashPassword(data.newPassword);
    
    await this.repository.updateUser(userId, { passwordHash });
    await this.repository.revokeAllUserRefreshTokens(userId);
    await this.repository.revokeAllUserSessions(userId);

    return { success: true };
  }

  async getCurrentUser(userId: string) {
    const user = await this.repository.findUserById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }

  async updateOnboarding(userId: string, data: { onboardingData: Record<string, unknown>; onboardingStep: number; hasCompletedOnboarding: boolean }) {
    if (data.onboardingData && typeof data.onboardingData.degree === 'string' && data.onboardingData.degree.trim()) {
      try {
        const canonicalDegree = await degreeService.recordDegreeSelection(userId, data.onboardingData.degree);
        data.onboardingData.degree = canonicalDegree;
      } catch (err) {
        // If validation fails on degree, bubble up if it's a validation error
        if (err instanceof ValidationError) {
          throw err;
        }
      }
    }

    const user = await this.repository.updateUser(userId, {
      ...data,
      onboardingData: data.onboardingData as Prisma.InputJsonValue,
    });
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }

  async requestPasswordReset(email: string) {
    const user = await this.repository.findUserByEmail(email);
    if (!user || !user.isActive) return;

    await this.repository.deletePasswordResetTokens(user.id);
    const rawToken = crypto.randomBytes(32).toString('hex');
    await this.repository.createPasswordResetToken({
      tokenHash: this.hashToken(rawToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
    });

    await emailService.sendPasswordResetEmail(user.email, rawToken);
  }

  async resetPassword(token: string, newPassword: string) {
    const resetToken = await this.repository.findPasswordResetToken(this.hashToken(token));
    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      throw new ValidationError('Invalid or expired reset token');
    }

    const passwordHash = await hashPassword(newPassword);
    await this.repository.updateUser(resetToken.userId, { passwordHash });
    await this.repository.consumePasswordResetToken(resetToken.id);
    await this.repository.revokeAllUserRefreshTokens(resetToken.userId);
    await this.repository.revokeAllUserSessions(resetToken.userId);
  }

  async requestEmailVerification(email: string) {
    const user = await this.repository.findUserByEmail(email);
    if (!user || !user.isActive || user.isVerified) return;

    await this.repository.deleteEmailVerificationTokens(user.id);
    const rawToken = crypto.randomBytes(32).toString('hex');
    await this.repository.createEmailVerificationToken({
      tokenHash: this.hashToken(rawToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });

    await emailService.sendVerificationEmail(user.email, rawToken);
  }

  async verifyEmail(token: string) {
    const verificationToken = await this.repository.findEmailVerificationToken(this.hashToken(token));
    if (!verificationToken || verificationToken.usedAt || verificationToken.expiresAt < new Date()) {
      throw new ValidationError('Invalid or expired verification token');
    }

    await this.repository.updateUser(verificationToken.userId, { isVerified: true });
    await this.repository.consumeEmailVerificationToken(verificationToken.id);
  }

  async googleLogin(idToken: string, ipAddress?: string, userAgent?: string) {
    const payload = await this.verifyGoogleToken(idToken);
    const existingAccount = await this.repository.findAccount('google', payload.sub);
    let user: User | null = null;

    if (existingAccount) {
      user = await this.repository.findUserById(existingAccount.userId);
    } else {
      user = await this.repository.findUserByEmail(payload.email);
      if (user) {
        throw new ValidationError('An account already exists for this email. Sign in with your password and link Google from account settings.');
      }
      user = await this.repository.createUser({
        email: payload.email,
        firstName: payload.givenName || payload.name.split(' ')[0] || 'Google',
        lastName: payload.familyName || payload.name.split(' ').slice(1).join(' ') || 'User',
        passwordHash: null,
        isVerified: true,
      });
      await this.repository.createAccount({ userId: user.id, provider: 'google', providerAccountId: payload.sub });
    }

    if (!user || !user.isActive) throw new AppError('Account is unavailable', 401);
    return this.generateAuthTokens(user, ipAddress, userAgent);
  }

  async linkGoogleAccount(userId: string, idToken: string) {
    const payload = await this.verifyGoogleToken(idToken);
    const user = await this.repository.findUserById(userId);
    if (!user || user.email !== payload.email) {
      throw new ValidationError('The verified Google email must match the signed-in account email.');
    }
    const existingAccount = await this.repository.findAccount('google', payload.sub);
    if (existingAccount && existingAccount.userId !== userId) {
      throw new ValidationError('This Google account is already linked to another account.');
    }
    if (!existingAccount) await this.repository.createAccount({ userId, provider: 'google', providerAccountId: payload.sub });
  }

  async deleteAccount(userId: string, password?: string) {
    const user = await this.repository.findUserById(userId);
    if (!user) throw new AppError('User not found', 404);
    if (user.passwordHash && (!password || !(await comparePasswords(password, user.passwordHash)))) {
      throw new ValidationError('Current password is required');
    }
    await this.repository.deleteUser(userId);
  }

  private async verifyGoogleToken(idToken: string) {
    if (!env.GOOGLE_CLIENT_ID) throw new AppError('Google authentication is not configured', 503);
    try {
      const ticket = await this.googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email || payload.email_verified !== true) {
        throw new ValidationError('Invalid Google identity');
      }
      return {
        sub: payload.sub,
        email: payload.email.trim().toLowerCase(),
        name: payload.name || 'Google User',
        givenName: payload.given_name,
        familyName: payload.family_name,
      };
    } catch (error: any) {
      if (error instanceof ValidationError || error instanceof AppError) {
        throw error;
      }
      throw new ValidationError(`Google token verification failed: ${error?.message || 'Invalid or malformed ID token'}`);
    }
  }

  private async generateAuthTokens(user: User, ipAddress?: string, userAgent?: string) {
    const session = await this.repository.createSession({
      ipAddress: ipAddress || 'unknown',
      userAgent: userAgent || 'unknown',
      user: { connect: { id: user.id } },
    });
    const accessToken = generateAccessToken({ userId: user.id, role: user.role, sessionId: session.id });
    const rawRefreshToken = generateRefreshToken({ userId: user.id, role: user.role, sessionId: session.id });
    
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.repository.createRefreshToken({
      tokenHash,
      expiresAt,
      session: { connect: { id: session.id } },
      user: { connect: { id: user.id } },
    });

    await this.repository.updateUser(user.id, { lastLoginAt: new Date() });

    const { passwordHash, ...safeUser } = user;

    return {
      user: safeUser,
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }
}
