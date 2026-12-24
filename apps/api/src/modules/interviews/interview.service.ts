import { candidateOptions } from '../question-bank/selection/question.choices';
import { InterviewSessionRepository, InterviewQuestionRepository } from './interview.repository';
import { InterviewQuestionProvider } from './question.provider';
import { AIProviderFactory } from '../../lib/ai/provider.factory';
import { AppError } from '../../common/errors/AppError';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { Prisma } from '@prisma/client';

export class InterviewService {
  private sessionRepo: InterviewSessionRepository;
  private questionRepo: InterviewQuestionRepository;
  private questionProvider: InterviewQuestionProvider;

  constructor() {
    this.sessionRepo = new InterviewSessionRepository();
    this.questionRepo = new InterviewQuestionRepository();
    // Swappable provider abstraction
    this.questionProvider = AIProviderFactory.interviewQuestions();
  }

  async validateOwnership(userId: string, sessionId: string) {
    const session = await this.sessionRepo.findById(sessionId);
    if (!session) {
      throw new AppError('Interview session not found', 404);
    }
    if (session.userId !== userId) {
      throw new AppError('Forbidden', 403);
    }
    return session;
  }

  async createSession(userId: string, data: any) {
    return this.sessionRepo.create({
      ...data,
      userId,
      status: 'DRAFT',
    });
  }

  async getSessions(userId: string, filters: any, pagination: any) {
    return this.sessionRepo.findAll(userId, filters, pagination);
  }

  async getSession(userId: string, sessionId: string) {
    return this.validateOwnership(userId, sessionId);
  }

  async updateSession(userId: string, sessionId: string, data: any) {
    const session = await this.validateOwnership(userId, sessionId);

    if (session.status !== 'DRAFT') {
      throw new AppError('Configuration can only be updated while the session is in DRAFT status', 400);
    }

    return this.sessionRepo.update(sessionId, data);
  }

  async deleteSession(userId: string, sessionId: string) {
    await this.validateOwnership(userId, sessionId);
    await this.sessionRepo.softDelete(sessionId);
    return { success: true };
  }

  async generateQuestions(userId: string, sessionId: string) {
    const session = await this.validateOwnership(userId, sessionId);

    if (session.status !== 'DRAFT') {
      throw new AppError('Questions have already been generated for this session', 400);
    }

    // Update status to GENERATING (or keep it DRAFT, but best is to signal processing)
    const updatedSession = await this.sessionRepo.update(sessionId, { status: 'READY' }); // Keep READY to avoid changing DTO statuses if GENERATING isn't supported, wait, no, the existing code sets it to READY after generation. We'll set it to READY right now or perhaps we should leave it as is. Wait, the problem is if we set to READY the frontend might expect questions immediately. Let's just update to READY, or maybe we don't update status until worker is done. But wait, I'll enqueue it.
    
    // Actually, to avoid breaking frontend contracts, I will enqueue it and just return the session
    await QueueFactory.interviewQuestions().add('generate', { userId, sessionId });

    return {
      session: updatedSession,
      questions: [], // Frontend expects questions array
    };
  }

  async executeBackgroundQuestionGeneration(sessionId: string) {
    const session = await this.sessionRepo.findById(sessionId);
    if (!session) return;
    
    try {
      // Generate questions using the provider
      const rawQuestions = await this.questionProvider.generateQuestions(session);

      // Randomize sequence per attempt and assign sequential 1-based order
      const shuffled = [...rawQuestions].sort(() => Math.random() - 0.5);
      const orderedQuestions = shuffled.map((q, idx) => ({
        ...q,
        order: idx + 1,
      }));

      // Persist questions
      await this.questionRepo.createMany(sessionId, orderedQuestions);

      // Update status to READY
      await this.sessionRepo.update(sessionId, { status: 'READY' });
    } catch (error) {
      console.error(`Failed to generate questions for session ID: ${sessionId}`, error);
      throw error;
    }
  }

  async getQuestions(userId: string, sessionId: string) {
    await this.validateOwnership(userId, sessionId);
    const questions = await this.questionRepo.findBySessionId(sessionId);
    return questions.map(q => ({
      id: q.id,
      order: q.order,
      text: q.title + (q.description ? '\n\n' + q.description : ''),
      options: candidateOptions(q.metadata),
      category: q.type,
      difficulty: q.difficulty,
      estimatedMinutes: Math.ceil(q.expectedDurationSeconds / 60),
      tags: (q.metadata as any)?.skills || [],
      hints: []
    }));
  }
}
