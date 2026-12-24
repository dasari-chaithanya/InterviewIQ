import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { InterviewQuestionRepository } from '../../src/modules/interviews/interview.repository';

describe('Phase 3C — Quick Interview Check & Attempt Foundation Test Suite', () => {
  const userA = {
    email: `qc-user-a-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Quick',
    lastName: 'Checker',
  };

  const userB = {
    email: `qc-user-b-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Other',
    lastName: 'User',
  };

  let tokenA: string;
  let userIdA: string;
  let tokenB: string;
  let userIdB: string;

  let attempt1SessionId: string;
  let attempt2SessionId: string;
  let attempt1Questions: any[] = [];
  let attempt2Questions: any[] = [];

  const questionRepo = new InterviewQuestionRepository();

  beforeAll(async () => {
    // Register User A
    const resA = await request(app).post('/api/v1/auth/register').send(userA);
    tokenA = resA.body.data.accessToken;
    userIdA = resA.body.data.user.id;

    // Register User B
    const resB = await request(app).post('/api/v1/auth/register').send(userB);
    tokenB = resB.body.data.accessToken;
    userIdB = resB.body.data.user.id;
  });

  afterAll(async () => {
    const sessionIds = [attempt1SessionId, attempt2SessionId].filter(Boolean);
    if (sessionIds.length > 0) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [userIdA, userIdB] } } });
    await prisma.$disconnect();
  });

  describe('1. Quick Check Session Creation & Attempt Uniqueness', () => {
    it('should create Attempt 1 with 10 questions and quick check configuration', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Quick Interview Readiness Check — Attempt 1',
          role: 'Full Stack Engineer',
          company: 'General Assessment',
          difficulty: 'MEDIUM',
          durationMinutes: 20,
          questionCount: 10,
          interviewType: 'MIXED',
        });

      expect(res.status).toBe(201);
      attempt1SessionId = res.body.data.session.id;
      expect(attempt1SessionId).toBeDefined();

      // Seed 10 distinct questions for attempt 1
      const samplePool = Array.from({ length: 10 }, (_, i) => ({
        order: i + 1,
        type: i % 2 === 0 ? 'TECHNICAL' : 'BEHAVIORAL',
        title: `Question ${i + 1}: Topic Assessment`,
        description: `Detailed description for question ${i + 1}`,
        difficulty: 'MEDIUM' as const,
        expectedDurationSeconds: 120,
      }));
      await questionRepo.createMany(attempt1SessionId, samplePool);
      await prisma.interviewSession.update({
        where: { id: attempt1SessionId },
        data: { status: 'READY' },
      });
    });

    it('should create Attempt 2 for the same user with distinct session ID', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Quick Interview Readiness Check — Attempt 2',
          role: 'Full Stack Engineer',
          company: 'General Assessment',
          difficulty: 'MEDIUM',
          durationMinutes: 20,
          questionCount: 10,
          interviewType: 'MIXED',
        });

      expect(res.status).toBe(201);
      attempt2SessionId = res.body.data.session.id;
      expect(attempt2SessionId).toBeDefined();
      expect(attempt2SessionId).not.toBe(attempt1SessionId);

      // Seed Attempt 2 questions in a different order
      const samplePool2 = Array.from({ length: 10 }, (_, i) => ({
        order: i + 1,
        type: i % 2 === 0 ? 'BEHAVIORAL' : 'TECHNICAL',
        title: `Question ${10 - i}: Topic Assessment`,
        description: `Variant description for question ${10 - i}`,
        difficulty: 'MEDIUM' as const,
        expectedDurationSeconds: 120,
      }));
      await questionRepo.createMany(attempt2SessionId, samplePool2);
      await prisma.interviewSession.update({
        where: { id: attempt2SessionId },
        data: { status: 'READY' },
      });
    });
  });

  describe('2. Question Sequence Persistence & Immutability', () => {
    it('should retrieve Attempt 1 questions in exact persisted order', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${attempt1SessionId}/questions`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      attempt1Questions = res.body.data.questions;
      expect(attempt1Questions.length).toBe(10);
      for (let i = 0; i < attempt1Questions.length; i++) {
        expect(attempt1Questions[i].order).toBe(i + 1);
      }
    });

    it('should maintain immutable question order on subsequent fetch (no reshuffle)', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${attempt1SessionId}/questions`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      const recheckedQuestions = res.body.data.questions;
      expect(recheckedQuestions.map((q: any) => q.id)).toEqual(attempt1Questions.map((q: any) => q.id));
    });

    it('should retrieve Attempt 2 with its own distinct question sequence', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${attempt2SessionId}/questions`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      attempt2Questions = res.body.data.questions;
      expect(attempt2Questions.length).toBe(10);
      expect(attempt2Questions[0].text).not.toEqual(attempt1Questions[0].text);
    });
  });

  describe('3. Answers & Structured Self-Reflection Persistence', () => {
    it('should start Attempt 1', async () => {
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/start`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.session.status).toBe('IN_PROGRESS');
    });

    it('should persist answer and structured reflection tag on Question 1 of Attempt 1', async () => {
      const q1 = attempt1Questions[0];
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/questions/${q1.id}/answer`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          answer: 'Detailed response covering core architecture concepts.',
          answerFormat: 'TEXT',
          durationSeconds: 65,
          metadata: {
            reflection: {
              reflectionType: 'NEED_MORE_PRACTICE',
              note: 'Could structure the trade-offs more clearly.',
              flagged: true,
            },
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.answer.answer).toContain('Detailed response');

      // Check PostgreSQL record directly
      const dbAnswer = await prisma.interviewAnswer.findUnique({
        where: { sessionId_questionId: { sessionId: attempt1SessionId, questionId: q1.id } },
      });
      expect(dbAnswer).not.toBeNull();
      expect((dbAnswer?.metadata as any)?.reflection?.reflectionType).toBe('NEED_MORE_PRACTICE');
      expect((dbAnswer?.metadata as any)?.reflection?.note).toBe('Could structure the trade-offs more clearly.');
    });

    it('should persist reflection tag without text answer on Question 2 of Attempt 1', async () => {
      const q2 = attempt1Questions[1];
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/questions/${q2.id}/answer`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          metadata: {
            reflection: {
              reflectionType: 'DID_NOT_KNOW',
              note: 'Review distributed caching algorithms.',
            },
          },
        });

      expect(res.status).toBe(200);

      const dbAnswer = await prisma.interviewAnswer.findUnique({
        where: { sessionId_questionId: { sessionId: attempt1SessionId, questionId: q2.id } },
      });
      expect(dbAnswer).not.toBeNull();
      expect((dbAnswer?.metadata as any)?.reflection?.reflectionType).toBe('DID_NOT_KNOW');
    });

    it('should rehydrate both answers and reflections from GET /runtime', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${attempt1SessionId}/runtime`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      const answers = res.body.data.runtimeState.answers;
      expect(answers.length).toBe(2);

      const a1 = answers.find((a: any) => a.questionId === attempt1Questions[0].id);
      expect(a1.answer).toContain('Detailed response');
      expect(a1.metadata.reflection.reflectionType).toBe('NEED_MORE_PRACTICE');

      const a2 = answers.find((a: any) => a.questionId === attempt1Questions[1].id);
      expect(a2.metadata.reflection.reflectionType).toBe('DID_NOT_KNOW');
    });
  });

  describe('4. Completion Safety & Idempotency', () => {
    it('should complete Attempt 1 and set status to COMPLETED', async () => {
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/end`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.session.status).toBe('COMPLETED');
    });

    it('should safely handle repeated completion requests without error (idempotent)', async () => {
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/end`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.session.status).toBe('COMPLETED');
    });

    it('should reject answer modifications on completed Attempt 1 (400)', async () => {
      const q1 = attempt1Questions[0];
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/questions/${q1.id}/answer`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          answer: 'Attempting to overwrite after completion.',
        });

      expect(res.status).toBe(400);
    });

    it('should reject resume requests on completed Attempt 1 (400)', async () => {
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/resume`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(400);
    });
  });

  describe('5. Multi-Attempt Isolation', () => {
    it('should start and answer Attempt 2 independently without affecting Attempt 1', async () => {
      // Start Attempt 2
      await request(app)
        .post(`/api/v1/interviews/${attempt2SessionId}/start`)
        .set('Authorization', `Bearer ${tokenA}`);

      // Answer Q1 on Attempt 2 with different content
      const q1Attempt2 = attempt2Questions[0];
      await request(app)
        .post(`/api/v1/interviews/${attempt2SessionId}/questions/${q1Attempt2.id}/answer`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          answer: 'Attempt 2 brand new answer.',
          metadata: {
            reflection: {
              reflectionType: 'COULD_NOT_EXPLAIN',
            },
          },
        });

      // Verify Attempt 1 answers remain intact and untouched
      const q1Attempt1 = attempt1Questions[0];
      const dbAnswer1 = await prisma.interviewAnswer.findUnique({
        where: { sessionId_questionId: { sessionId: attempt1SessionId, questionId: q1Attempt1.id } },
      });
      expect(dbAnswer1?.answer).toContain('Detailed response covering core architecture');
      expect((dbAnswer1?.metadata as any)?.reflection?.reflectionType).toBe('NEED_MORE_PRACTICE');

      // Verify Attempt 2 answer has its own independent data
      const dbAnswer2 = await prisma.interviewAnswer.findUnique({
        where: { sessionId_questionId: { sessionId: attempt2SessionId, questionId: q1Attempt2.id } },
      });
      expect(dbAnswer2?.answer).toBe('Attempt 2 brand new answer.');
      expect((dbAnswer2?.metadata as any)?.reflection?.reflectionType).toBe('COULD_NOT_EXPLAIN');
    });
  });

  describe('6. Security & User Isolation', () => {
    it('should prevent User B from accessing User A Quick Check attempt (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${attempt1SessionId}/runtime`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(403);
    });

    it('should prevent User B from submitting answers to User A Quick Check attempt (403)', async () => {
      const q1 = attempt1Questions[0];
      const res = await request(app)
        .post(`/api/v1/interviews/${attempt1SessionId}/questions/${q1.id}/answer`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ answer: 'Unauthorized intrusion attempt.' });

      expect(res.status).toBe(403);
    });
  });
});
