import { InterviewEvaluationRepository } from './evaluation.repository';
import { InterviewEvaluationProvider } from './evaluation.provider';
import { AIProviderFactory } from '../../lib/ai/provider.factory';
import { QueueFactory } from '../../lib/queue/queue.factory';
import { InterviewRuntimeRepository } from '../interview-runtime/runtime.repository';
import { AppError } from '../../common/errors/AppError';
import { computeEvaluationMetrics, EvaluationMetrics } from './evaluation.metrics';
import { checkEvaluationConsistency } from './evaluation.consistency';
import { readFollowUps } from './ollama.provider';

export interface ReportQuestion {
  order: number;
  title: string;
  description: string;
  type: string;
  difficulty: string;
  answer: string;
  durationSeconds: number;
  followUps: { question: string; answer: string }[];
}

export interface EvaluationReport {
  evaluation: unknown;
  session: {
    id: string;
    role: string;
    company: string | null;
    difficulty: string;
    interviewType: string;
    status: string;
  };
  questions: ReportQuestion[];
  metrics: EvaluationMetrics;
}

export class InterviewEvaluationService {
  private evaluationRepo: InterviewEvaluationRepository;
  private runtimeRepo: InterviewRuntimeRepository;
  private aiProvider: InterviewEvaluationProvider;

  constructor() {
    this.evaluationRepo = new InterviewEvaluationRepository();
    this.runtimeRepo = new InterviewRuntimeRepository();
    this.aiProvider = AIProviderFactory.interviewEvaluation();
  }

  async validateSessionForEvaluation(userId: string, sessionId: string) {
    const session = await this.runtimeRepo.getSessionWithQuestions(sessionId);
    if (!session) {
      throw new AppError('Interview session not found', 404);
    }
    if (session.userId !== userId) {
      throw new AppError('Forbidden', 403);
    }
    if (session.status !== 'COMPLETED') {
      throw new AppError('Only COMPLETED interviews can be evaluated', 400);
    }
    return session;
  }

  async evaluate(userId: string, sessionId: string) {
    const session = await this.validateSessionForEvaluation(userId, sessionId);

    const existingEvaluation = await this.evaluationRepo.findBySessionId(sessionId);
    if (existingEvaluation) {
      if (['PENDING', 'PROCESSING'].includes(existingEvaluation.processingStatus)) {
        throw new AppError('Evaluation is already in progress', 400);
      }
      throw new AppError('Evaluation already exists for this session', 400);
    }

    // Create initial pending record
    const evaluation = await this.evaluationRepo.create({
      sessionId,
      processingStatus: 'PENDING',
    });

    // Start background processing via Queue
    await QueueFactory.interviewEvaluation().add('evaluate', {
      userId,
      sessionId,
      evaluationId: evaluation.id
    });

    return evaluation;
  }

  async getEvaluation(userId: string, sessionId: string) {
    // Only check ownership, doesn't matter if it's completed or not here
    const session = await this.runtimeRepo.getSessionWithQuestions(sessionId);
    if (!session || session.userId !== userId) {
      throw new AppError('Forbidden or not found', 404);
    }

    const evaluation = await this.evaluationRepo.findBySessionId(sessionId);
    if (!evaluation) {
      throw new AppError('Evaluation not found', 404);
    }

    return evaluation;
  }

  /**
   * Candidate-safe report composition (Phase 4B, additive).
   * Combines the persisted evaluation row, session metadata, per-question
   * answers with follow-up exchanges, and backend-computed deterministic
   * metrics. Never exposes expected answers, rubrics, bank IDs, prompts,
   * or provider internals (none of those leave this method).
   */
  async getReport(userId: string, sessionId: string): Promise<EvaluationReport> {
    const session = await this.runtimeRepo.getSessionWithQuestions(sessionId);
    if (!session || session.userId !== userId) {
      throw new AppError('Forbidden or not found', 404);
    }
    const evaluation = await this.evaluationRepo.findBySessionId(sessionId);
    if (!evaluation) {
      throw new AppError('Evaluation not found', 404);
    }
    const answersByQuestion = new Map(
      (session.answers ?? []).map((a: { questionId: string }) => [a.questionId, a]),
    );
    const questions: ReportQuestion[] = (session.questions ?? []).map(
      (q: {
        id: string;
        order: number;
        title: string;
        description: string;
        type: string;
        difficulty: string;
      }) => {
        const a = answersByQuestion.get(q.id) as
          | { answer?: string; durationSeconds?: number; metadata?: unknown }
          | undefined;
        return {
          order: q.order,
          title: q.title,
          description: q.description,
          type: String(q.type ?? 'General'),
          difficulty: String(q.difficulty ?? 'MEDIUM'),
          answer: typeof a?.answer === 'string' ? a.answer : '',
          durationSeconds: typeof a?.durationSeconds === 'number' ? a.durationSeconds : 0,
          followUps: readFollowUps(a),
        };
      },
    );
    return {
      evaluation,
      session: {
        id: session.id,
        role: session.role,
        company: session.company ?? null,
        difficulty: String(session.difficulty),
        interviewType: String(session.interviewType),
        status: String(session.status),
      },
      questions,
      metrics: computeEvaluationMetrics(session.questions ?? [], session.answers ?? [], {
        startedAt: session.startedAt ?? null,
        endedAt: session.endedAt ?? null,
        lastActivityAt: session.lastActivityAt ?? null,
      }),
    };
  }

  async deleteEvaluation(userId: string, sessionId: string) {
    const session = await this.runtimeRepo.getSessionWithQuestions(sessionId);
    if (!session || session.userId !== userId) {
      throw new AppError('Forbidden or not found', 404);
    }

    const evaluation = await this.evaluationRepo.findBySessionId(sessionId);
    if (!evaluation) {
      throw new AppError('Evaluation not found', 404);
    }

    await this.evaluationRepo.delete(sessionId);
    return { success: true };
  }

  async reanalyze(userId: string, sessionId: string) {
    const session = await this.validateSessionForEvaluation(userId, sessionId);

    const existingEvaluation = await this.evaluationRepo.findBySessionId(sessionId);
    if (!existingEvaluation) {
      throw new AppError('Evaluation not found. Please create one first.', 404);
    }

    if (['PENDING', 'PROCESSING'].includes(existingEvaluation.processingStatus)) {
      throw new AppError('Evaluation is already in progress', 400);
    }

    // Reset status to pending
    const updatedEvaluation = await this.evaluationRepo.updateStatus(sessionId, 'PENDING');

    // Start background processing via Queue
    await QueueFactory.interviewEvaluation().add('reevaluate', {
      userId,
      sessionId,
      evaluationId: updatedEvaluation.id
    });

    return updatedEvaluation;
  }

  async executeBackgroundEvaluation(session: any, evaluationId: string) {
    try {
      await this.evaluationRepo.updateStatus(session.id, 'PROCESSING');

      // Generate evaluation results using provider
      const results = await this.aiProvider.evaluateInterview(session, session.questions, session.answers);

      // Phase 4C consistency gate: structural validation + deterministic
      // re-association of breakdown entries to real question IDs happens
      // BEFORE anything is persisted. Failure → FAILED, no partial scores.
      const consistent = checkEvaluationConsistency(
        results,
        (session.questions ?? []).map((q: { id: string }) => q.id),
      );

      await this.evaluationRepo.update(evaluationId, {
        overallScore: consistent.result.overallScore,
        communicationScore: consistent.result.communicationScore,
        technicalScore: consistent.result.technicalScore,
        problemSolvingScore: consistent.result.problemSolvingScore,
        confidenceScore: consistent.result.confidenceScore,
        timeManagementScore: consistent.result.timeManagementScore,
        summary: consistent.result.summary,
        strengths: consistent.result.strengths,
        weaknesses: consistent.result.weaknesses,
        recommendations: consistent.result.recommendations,
        questionBreakdown: consistent.result.questionBreakdown,
        processingStatus: 'COMPLETED',
        processingCompletedAt: new Date(),
      });

      // Trigger analytics rebuild since new evaluation alters stats
      await QueueFactory.analytics().add('rebuild', { userId: session.userId });
    } catch (error) {
      await this.evaluationRepo.updateStatus(session.id, 'FAILED');
      throw error;
    }
  }
}
