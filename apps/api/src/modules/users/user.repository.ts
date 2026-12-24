import { prisma } from '../../config/database';
import { User, Prisma } from '@prisma/client';
import { UpdateProfileInput, UpdatePreferencesInput } from './user.types';

export class UserRepository {
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  }

  async updateProfile(id: string, data: UpdateProfileInput): Promise<User> {
    return prisma.user.update({
      where: { id },
      data,
    });
  }

  async updatePreferences(id: string, preferences: any): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { preferences },
    });
  }

  async updateAvatar(id: string, avatarUrl: string): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { avatarUrl },
    });
  }

  async deleteAvatar(id: string): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { avatarUrl: null },
    });
  }

  async getDashboardSummary(userId: string) {
    const resumeCount = await prisma.resume.count({
      where: { userId, deletedAt: null }
    });

    const sessions = await prisma.interviewSession.findMany({
      where: { userId, status: 'COMPLETED', deletedAt: null },
      orderBy: { completedAt: 'asc' },
      select: { completedAt: true, evaluation: { select: { overallScore: true } } }
    });

    const interviewsCompleted = sessions.length;
    
    let currentStreak = 0;
    if (sessions.length > 0) {
      // In a real app, calculate contiguous days. For this phase, use unique days or simple check.
      const uniqueDays = new Set(sessions.map((s) => s.completedAt?.toISOString().split('T')[0]).filter(Boolean));
      currentStreak = uniqueDays.size; 
    }

    const evaluatedSessions = sessions.filter(s => s.evaluation?.overallScore != null);
    const overallScore = evaluatedSessions.length > 0
      ? Math.round(evaluatedSessions.reduce((sum, s) => sum + (s.evaluation!.overallScore!), 0) / evaluatedSessions.length)
      : null;

    const codingProblemsSolved = await prisma.codeSubmission.count({
      where: { workspace: { userId }, status: 'ACCEPTED' }
    });

    return {
      resumeCount,
      interviewsCompleted,
      codingProblemsSolved,
      currentStreak,
      overallScore
    };
  }
}
