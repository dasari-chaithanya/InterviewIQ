import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { InterviewService } from '../../src/modules/interviews/interview.service';
import { InterviewEvaluationService } from '../../src/modules/interview-evaluation/evaluation.service';

const TS = Date.now().toString().slice(-6);

/**
 * Phase 2 local-AI integration: proves the interview generation + evaluation
 * flow works through Ollama with NO OpenAI API key present. Uses the real
 * local model (qwen2.5:3b-instruct), so this suite needs Ollama running.
 * curated Question Bank rows are never modified.
 */
describe('Local Ollama interview flow (Phase 2)', () => {
  const user = {
    email: `ollama-user-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Ollama',
    lastName: 'Tester',
  };

  let token = '';
  let userId = '';
  let sessionId = '';
  let bankBefore: unknown;
  const readBank = () => prisma.question.findMany({ orderBy: { id: 'asc' }, select: { id: true, status: true, updatedAt: true } });
  const savedOpenAIKey = process.env.OPENAI_API_KEY;

  beforeAll(async () => {
    process.env.AI_PROVIDER = 'ollama';
    delete process.env.OPENAI_API_KEY;
    expect(process.env.OPENAI_API_KEY).toBeUndefined();

    bankBefore = await readBank();
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
  }, 120000);

  afterAll(async () => {
    if (savedOpenAIKey !== undefined) process.env.OPENAI_API_KEY = savedOpenAIKey;
    if (sessionId) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId } });
      await prisma.interviewEvaluation.deleteMany({ where: { sessionId } });
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('generates real interview questions through Ollama', async () => {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Ollama interview ${TS}`,
        role: 'Backend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 15,
        questionCount: 2,
        interviewType: 'TECHNICAL',
      });
    expect(create.status).toBe(201);
    sessionId = create.body.data.session.id;

    const interviewService = new InterviewService();
    await interviewService.executeBackgroundQuestionGeneration(sessionId);

    const questions = await prisma.interviewQuestion.findMany({
      where: { sessionId },
      orderBy: { order: 'asc' },
    });
    expect(questions).toHaveLength(2);
    for (const q of questions) {
      expect(q.title.length).toBeGreaterThan(10);
      expect(q.title).not.toContain('Mock Question');
      expect(q.sourceQuestionId).toBeNull();
    }
  }, 300000);

  it('evaluates the completed interview through Ollama with a full contract', async () => {
    const questions = await prisma.interviewQuestion.findMany({
      where: { sessionId },
      orderBy: { order: 'asc' },
    });
    expect(questions.length).toBeGreaterThan(0);

    await prisma.interviewSession.update({
      where: { id: sessionId },
      data: { status: 'IN_PROGRESS', startedAt: new Date() },
    });
    for (const q of questions) {
      await prisma.interviewAnswer.create({
        data: {
          sessionId,
          questionId: q.id,
          answer: 'A detailed technical answer explaining approach, trade-offs, and verification steps.',
          answerFormat: 'TEXT',
          durationSeconds: 120,
        },
      });
    }
    await prisma.interviewSession.update({
      where: { id: sessionId },
      data: { status: 'COMPLETED', endedAt: new Date(), completedAt: new Date() },
    });

    const evaluationService = new InterviewEvaluationService();
    const created = await evaluationService.evaluate(userId, sessionId);
    const session = await prisma.interviewSession.findFirstOrThrow({
      where: { id: sessionId },
      include: { questions: true, answers: true },
    });
    await evaluationService.executeBackgroundEvaluation(session as never, created.id);

    const evaluation = await prisma.interviewEvaluation.findUniqueOrThrow({ where: { sessionId } });
    expect(evaluation.processingStatus).toBe('COMPLETED');
    for (const score of [
      evaluation.overallScore,
      evaluation.communicationScore,
      evaluation.technicalScore,
      evaluation.problemSolvingScore,
      evaluation.confidenceScore,
      evaluation.timeManagementScore,
    ]) {
      expect(score).not.toBeNull();
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
    expect(typeof evaluation.summary).toBe('string');
    expect(Array.isArray(evaluation.strengths)).toBe(true);
    expect(Array.isArray(evaluation.weaknesses)).toBe(true);
    expect(Array.isArray(evaluation.recommendations)).toBe(true);
    expect(Array.isArray(evaluation.questionBreakdown)).toBe(true);
    expect((evaluation.questionBreakdown as unknown[]).length).toBe(questions.length);
  }, 300000);

  it('leaves curated Question Bank content untouched', async () => {
    expect(await readBank()).toEqual(bankBefore);
  });
});
