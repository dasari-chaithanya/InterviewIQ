import { prisma } from '../../config/database';
import { Prisma, User, RefreshToken, Session, PasswordResetToken, Account } from '@prisma/client';

export class AuthRepository {
  async createUser(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findUserById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async updateUser(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return prisma.user.update({
      where: { id },
      data,
    });
  }

  async deleteUser(id: string): Promise<void> {
    await prisma.user.delete({ where: { id } });
  }

  async createRefreshToken(data: Prisma.RefreshTokenCreateInput): Promise<RefreshToken> {
    return prisma.refreshToken.create({ data });
  }

  async findRefreshToken(tokenHash: string): Promise<(RefreshToken & { session: Session | null }) | null> {
    return prisma.refreshToken.findUnique({ where: { tokenHash }, include: { session: true } });
  }

  async revokeRefreshToken(tokenHash: string): Promise<RefreshToken> {
    return prisma.refreshToken.update({
      where: { tokenHash },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserRefreshTokens(userId: string): Promise<Prisma.BatchPayload> {
    return prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<Prisma.BatchPayload> {
    return prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revokeSession(sessionId: string): Promise<void> {
    await prisma.$transaction([
      prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } }),
      prisma.refreshToken.updateMany({ where: { sessionId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  }

  async isSessionRevoked(sessionId: string): Promise<boolean> {
    const session = await prisma.session.findUnique({ where: { id: sessionId }, select: { revokedAt: true } });
    return !session || session.revokedAt !== null;
  }

  async createPasswordResetToken(data: Prisma.PasswordResetTokenUncheckedCreateInput): Promise<PasswordResetToken> {
    return prisma.passwordResetToken.create({ data });
  }

  async findPasswordResetToken(tokenHash: string): Promise<PasswordResetToken | null> {
    return prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  }

  async consumePasswordResetToken(id: string): Promise<void> {
    await prisma.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
  }

  async deletePasswordResetTokens(userId: string): Promise<Prisma.BatchPayload> {
    return prisma.passwordResetToken.deleteMany({ where: { userId } });
  }

  async createEmailVerificationToken(data: Prisma.EmailVerificationTokenUncheckedCreateInput): Promise<Prisma.EmailVerificationTokenGetPayload<{}>> {
    return prisma.emailVerificationToken.create({ data });
  }

  async findEmailVerificationToken(tokenHash: string) {
    return prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
  }

  async consumeEmailVerificationToken(id: string): Promise<void> {
    await prisma.emailVerificationToken.update({ where: { id }, data: { usedAt: new Date() } });
  }

  async deleteEmailVerificationTokens(userId: string): Promise<Prisma.BatchPayload> {
    return prisma.emailVerificationToken.deleteMany({ where: { userId } });
  }

  async findAccount(provider: string, providerAccountId: string): Promise<Account | null> {
    return prisma.account.findUnique({ where: { provider_providerAccountId: { provider, providerAccountId } } });
  }

  async createAccount(data: Prisma.AccountUncheckedCreateInput): Promise<Account> {
    return prisma.account.create({ data });
  }

  async createSession(data: Prisma.SessionCreateInput): Promise<Session> {
    return prisma.session.create({ data });
  }
}
