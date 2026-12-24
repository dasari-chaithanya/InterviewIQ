import { InterviewRuntimeRepository, InterviewAnswerRepository } from './runtime.repository';
import { AppError } from '../../common/errors/AppError';
import { RuntimeState } from './types';
import { InterviewStatus } from '@prisma/client';

export class InterviewRuntimeService {
  private runtimeRepo: InterviewRuntimeRepository;
  private answerRepo: InterviewAnswerRepository;

  constructor() {
    this.runtimeRepo = new InterviewRuntimeRepository();
    this.answerRepo = new InterviewAnswerRepository();
  }

  private async getValidSession(userId: string, sessionId: string) {
    const session = await this.runtimeRepo.getSessionWithQuestions(sessionId);
    if (!session) {
      throw new AppError('Interview session not found', 404);
    }
    if (session.userId !== userId) {
      throw new AppError('Forbidden', 403);
    }
    return session;
  }

  private calculateRuntimeState(session: any): RuntimeState {
    const totalQuestions = session.questions ? session.questions.length : 0;
    const answersList = (session.answers || []).map((a: any) => ({
      questionId: a.questionId,
      answer: a.answer,
      answerFormat: a.answerFormat,
      durationSeconds: a.durationSeconds,
      lastSavedAt: a.lastSavedAt,
      completedAt: a.completedAt,
      metadata: a.metadata,
    }));
    const answeredCount = answersList.filter((a: any) => a.answer && a.answer.trim().length > 0).length;

    let remainingSeconds: number = session.durationMinutes * 60;
    if (session.status === 'IN_PROGRESS') {
      if (session.startedAt) {
        const elapsed = Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000);
        remainingSeconds = Math.max(0, (session.durationMinutes * 60) - elapsed);
      }
    } else if (session.status === 'PAUSED') {
      remainingSeconds = session.remainingSeconds ?? (session.durationMinutes * 60);
    } else if (session.status === 'COMPLETED') {
      remainingSeconds = 0;
    }
    
    return {
      sessionId: session.id,
      currentQuestionIndex: session.currentQuestionIndex ?? 0,
      totalQuestions,
      answeredCount,
      remainingQuestions: Math.max(0, totalQuestions - answeredCount),
      completionPercentage: totalQuestions === 0 ? 0 : Math.round((answeredCount / totalQuestions) * 100),
      remainingSeconds,
      status: session.status,
      startedAt: session.startedAt,
      pausedAt: session.pausedAt,
      durationMinutes: session.durationMinutes,
      answers: answersList,
    };
  }

  async startInterview(userId: string, sessionId: string) {
    const session = await this.getValidSession(userId, sessionId);

    if (session.status === 'IN_PROGRESS') {
      return session;
    }

    // Phase 5 start gate (server authority): a SCHEDULED session may start
    // only once its scheduled instant has arrived. Legacy sessions have no
    // scheduledAt and behave exactly as before.
    if (session.status === InterviewStatus.SCHEDULED) {
      const dueAt = session.scheduledAt ? new Date(session.scheduledAt).getTime() : null;
      if (dueAt === null || Number.isNaN(dueAt) || Date.now() < dueAt) {
        const notDue = new AppError('Interview is scheduled for a future time and cannot start yet', 400);
        (notDue as AppError & { code?: string }).code = 'INTERVIEW_NOT_DUE';
        throw notDue;
      }
      // Late starts (serverNow >= scheduledAt) fall through to the normal
      // transition below.
    } else if (session.status !== 'READY') {
      throw new AppError('Session is not ready to start', 400);
    }

    // The status turns READY when generation is requested, before the questions exist.
    if (session.questions.length === 0) {
      throw new AppError('The questions for this interview are not ready yet', 400);
    }

    const updatedSession = await this.runtimeRepo.updateSessionRuntime(sessionId, {
      status: 'IN_PROGRESS',
      startedAt: new Date(),
      lastActivityAt: new Date(),
      currentQuestionIndex: 0,
      remainingSeconds: session.durationMinutes * 60,
    });

    return updatedSession;
  }

  async pauseInterview(userId: string, sessionId: string) {
    const session = await this.getValidSession(userId, sessionId);

    if (session.status === 'PAUSED') {
      return session;
    }

    if (session.status !== 'IN_PROGRESS') {
      throw new AppError('Only in-progress sessions can be paused', 400);
    }

    let remaining = session.durationMinutes * 60;
    if (session.startedAt) {
      const elapsed = Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000);
      remaining = Math.max(0, (session.durationMinutes * 60) - elapsed);
    }

    const updatedSession = await this.runtimeRepo.updateSessionRuntime(sessionId, {
      status: 'PAUSED',
      pausedAt: new Date(),
      remainingSeconds: remaining,
      lastActivityAt: new Date(),
    });

    return updatedSession;
  }

  async resumeInterview(userId: string, sessionId: string) {
    const session = await this.getValidSession(userId, sessionId);

    if (session.status === 'IN_PROGRESS') {
      return session;
    }

    if (session.status !== 'PAUSED') {
      throw new AppError('Only paused sessions can be resumed', 400);
    }

    const remaining = session.remainingSeconds ?? (session.durationMinutes * 60);
    const adjustedStartedAt = new Date(Date.now() - ((session.durationMinutes * 60 - remaining) * 1000));

    const updatedSession = await this.runtimeRepo.updateSessionRuntime(sessionId, {
      status: 'IN_PROGRESS',
      startedAt: adjustedStartedAt,
      pausedAt: null,
      lastActivityAt: new Date(),
    });

    return updatedSession;
  }

  async endInterview(userId: string, sessionId: string) {
    const session = await this.getValidSession(userId, sessionId);

    if (session.status === 'COMPLETED') {
      return session;
    }

    if (['CANCELLED', 'ABANDONED'].includes(session.status)) {
      throw new AppError('Session is already finished', 400);
    }

    const updatedSession = await this.runtimeRepo.updateSessionRuntime(sessionId, {
      status: 'COMPLETED',
      endedAt: new Date(),
      completedAt: new Date(),
      lastActivityAt: new Date(),
    });

    return updatedSession;
  }

  async getRuntimeState(userId: string, sessionId: string) {
    const session = await this.getValidSession(userId, sessionId);
    return this.calculateRuntimeState(session);
  }

  async navigateQuestion(userId: string, sessionId: string, action: 'NEXT' | 'PREV' | 'JUMP', targetIndex?: number) {
    const session = await this.getValidSession(userId, sessionId);

    if (session.status !== 'IN_PROGRESS' && session.status !== 'PAUSED') {
      throw new AppError('Cannot navigate unless session is active', 400);
    }

    let newIndex = session.currentQuestionIndex;

    if (action === 'NEXT') {
      newIndex += 1;
    } else if (action === 'PREV') {
      newIndex -= 1;
    } else if (action === 'JUMP' && targetIndex !== undefined) {
      newIndex = targetIndex;
    }

    if (newIndex < 0 || (session.questions && newIndex >= session.questions.length)) {
      throw new AppError('Question index out of bounds', 400);
    }

    await this.runtimeRepo.updateSessionRuntime(sessionId, {
      currentQuestionIndex: newIndex,
      lastActivityAt: new Date(),
    });

    return this.calculateRuntimeState({ ...session, currentQuestionIndex: newIndex });
  }

  async saveAnswer(userId: string, sessionId: string, questionId: string, data: any) {
    const session = await this.getValidSession(userId, sessionId);

    if (session.status !== 'IN_PROGRESS') {
      throw new AppError('Cannot save answer unless session is in progress', 400);
    }

    const question = session.questions.find((q: any) => q.id === questionId);
    if (!question) {
      throw new AppError('Question not found in this session', 404);
    }

    const existingAnswer = await this.answerRepo.getAnswer(sessionId, questionId);
    if (existingAnswer?.completedAt) {
      throw new AppError('Answer is locked because it was already marked complete', 400);
    }

    const isFirstSave = !existingAnswer;
    const now = new Date();

    const mergedMetadata = (data.metadata !== undefined || existingAnswer?.metadata) ? {
      ...(typeof existingAnswer?.metadata === 'object' && existingAnswer.metadata !== null ? existingAnswer.metadata : {}),
      ...(typeof data.metadata === 'object' && data.metadata !== null ? data.metadata : {}),
    } : undefined;

    const answer = await this.answerRepo.upsertAnswer(sessionId, questionId, {
      answer: data.answer !== undefined ? data.answer : (existingAnswer?.answer || ''),
      answerFormat: data.answerFormat || existingAnswer?.answerFormat || 'TEXT',
      durationSeconds: data.durationSeconds !== undefined ? data.durationSeconds : (existingAnswer?.durationSeconds || 0),
      startedAt: isFirstSave ? now : existingAnswer.startedAt,
      lastSavedAt: now,
      metadata: mergedMetadata,
      ...(data.isComplete && { completedAt: now }),
    });

    await this.runtimeRepo.updateSessionRuntime(sessionId, {
      lastActivityAt: now,
    });

    return answer;
  }

  async getAnswer(userId: string, sessionId: string, questionId: string) {
    await this.getValidSession(userId, sessionId);
    const answer = await this.answerRepo.getAnswer(sessionId, questionId);
    return answer || null;
  }
}
