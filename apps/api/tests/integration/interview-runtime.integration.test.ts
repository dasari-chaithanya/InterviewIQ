import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { InterviewQuestionRepository } from '../../src/modules/interviews/interview.repository';

describe('Interview Runtime Integration Test Suite (Phase 3B)', () => {
  const user = {
    email: `runtime-test-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Runtime',
    lastName: 'Tester',
  };

  let token: string;
  let userId: string;
  let sessionId: string;
  let questionIds: string[] = [];
  const questionRepo = new InterviewQuestionRepository();

  beforeAll(async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send(user);
    token = regRes.body.data.accessToken;
    userId = regRes.body.data.user.id;

    // Create session
    const sessionRes = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Fullstack Runtime Test Session',
        role: 'Fullstack Engineer',
        company: 'Stripe',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
      });

    sessionId = sessionRes.body.data.session.id;

    // Setup deterministic test questions
    await questionRepo.createMany(sessionId, [
      {
        order: 1,
        type: 'BEHAVIORAL',
        title: 'Describe the STAR method',
        description: 'Explain Situation, Task, Action, Result.',
        difficulty: 'MEDIUM',
        expectedDurationSeconds: 180,
      },
      {
        order: 2,
        type: 'TECHNICAL',
        title: 'Explain React reconciliation',
        description: 'How does the Virtual DOM diffing algorithm work?',
        difficulty: 'HARD',
        expectedDurationSeconds: 300,
      },
      {
        order: 3,
        type: 'SYSTEM_DESIGN',
        title: 'Design a URL shortener',
        description: 'Design TinyURL architecture.',
        difficulty: 'HARD',
        expectedDurationSeconds: 600,
      },
      {
        order: 4,
        type: 'TECHNICAL',
        title: 'PostgreSQL indexing strategies',
        description: 'Compare B-Tree and GIN indexes.',
        difficulty: 'MEDIUM',
        expectedDurationSeconds: 240,
      },
      {
        order: 5,
        type: 'BEHAVIORAL',
        title: 'Tell me about a difficult conflict at work',
        description: 'How did you handle the situation?',
        difficulty: 'EASY',
        expectedDurationSeconds: 180,
      },
    ]);

    await prisma.interviewSession.update({
      where: { id: sessionId },
      data: { status: 'READY' },
    });
  });

  afterAll(async () => {
    if (sessionId) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId } });
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
  });

  it('1. should retrieve generated questions for the session', async () => {
    const qRes = await request(app)
      .get(`/api/v1/interviews/${sessionId}/questions`)
      .set('Authorization', `Bearer ${token}`);

    expect(qRes.status).toBe(200);
    expect(qRes.body.data.questions).toBeDefined();
    expect(qRes.body.data.questions.length).toBe(5);

    questionIds = qRes.body.data.questions.map((q: any) => q.id);
  });

  it('does not start an interview before its questions exist', async () => {
    const empty = await prisma.interviewSession.create({
      data: {
        userId,
        title: 'No questions yet',
        role: 'Backend Engineer',
        company: 'Stripe',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        status: 'READY',
      },
    });
    const res = await request(app)
      .post(`/api/v1/interviews/${empty.id}/start`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not ready yet/);
    await prisma.interviewSession.delete({ where: { id: empty.id } });
  });

  it('2. should start the interview session and initialize timer timestamps', async () => {
    const startRes = await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set('Authorization', `Bearer ${token}`);

    expect(startRes.status).toBe(200);
    expect(startRes.body.data.session.status).toBe('IN_PROGRESS');
    expect(startRes.body.data.session.startedAt).toBeDefined();

    // Idempotency check: calling start again does not crash or error
    const secondStart = await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set('Authorization', `Bearer ${token}`);
    expect(secondStart.status).toBe(200);
  });

  it('3. should persist answer draft to PostgreSQL database', async () => {
    const answerText = 'The STAR method stands for Situation, Task, Action, and Result.';
    const ansRes = await request(app)
      .post(`/api/v1/interviews/${sessionId}/questions/${questionIds[0]}/answer`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        answer: answerText,
        answerFormat: 'TEXT',
        durationSeconds: 45,
      });

    expect(ansRes.status).toBe(200);

    // Verify directly in PostgreSQL
    const dbAnswer = await prisma.interviewAnswer.findFirst({
      where: { sessionId, questionId: questionIds[0] },
    });
    expect(dbAnswer).not.toBeNull();
    expect(dbAnswer?.answer).toBe(answerText);
  });

  it('4. should navigate to NEXT question and synchronize index to backend', async () => {
    const navRes = await request(app)
      .patch(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'NEXT' });

    expect(navRes.status).toBe(200);
    expect(navRes.body.data.runtimeState.currentQuestionIndex).toBe(1);
  });

  it('5. should JUMP to specific question index and synchronize to backend', async () => {
    const jumpRes = await request(app)
      .patch(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'JUMP', targetIndex: 3 });

    expect(jumpRes.status).toBe(200);
    expect(jumpRes.body.data.runtimeState.currentQuestionIndex).toBe(3);
  });

  it('6. should rehydrate answers and return server-authoritative timer in GET /runtime', async () => {
    const stateRes = await request(app)
      .get(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`);

    expect(stateRes.status).toBe(200);
    const rt = stateRes.body.data.runtimeState;

    expect(rt.sessionId).toBe(sessionId);
    expect(rt.currentQuestionIndex).toBe(3);
    expect(rt.status).toBe('IN_PROGRESS');
    expect(rt.remainingSeconds).toBeGreaterThan(0);
    expect(rt.remainingSeconds).toBeLessThanOrEqual(30 * 60);
    expect(rt.startedAt).toBeDefined();

    // Verify answer rehydration list
    expect(Array.isArray(rt.answers)).toBe(true);
    expect(rt.answers.length).toBeGreaterThan(0);
    const q1Ans = rt.answers.find((a: any) => a.questionId === questionIds[0]);
    expect(q1Ans).toBeDefined();
    expect(q1Ans.answer).toContain('STAR method');
  });

  it('7. should PAUSE and RESUME interview session accurately', async () => {
    // Pause
    const pauseRes = await request(app)
      .post(`/api/v1/interviews/${sessionId}/pause`)
      .set('Authorization', `Bearer ${token}`);

    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.session.status).toBe('PAUSED');

    const pauseRuntime = await request(app)
      .get(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`);
    expect(pauseRuntime.body.data.runtimeState.status).toBe('PAUSED');
    expect(pauseRuntime.body.data.runtimeState.pausedAt).toBeDefined();

    // Resume
    const resumeRes = await request(app)
      .post(`/api/v1/interviews/${sessionId}/resume`)
      .set('Authorization', `Bearer ${token}`);

    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.session.status).toBe('IN_PROGRESS');

    const resumeRuntime = await request(app)
      .get(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`);
    expect(resumeRuntime.body.data.runtimeState.status).toBe('IN_PROGRESS');
    expect(resumeRuntime.body.data.runtimeState.pausedAt).toBeNull();
  });
});
