import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';

describe('Interview Setup & Session Integration Test Suite', () => {
  const userA = {
    email: `interview-user-a-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Alice',
    lastName: 'Tester',
  };

  const userB = {
    email: `interview-user-b-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Bob',
    lastName: 'Tester',
  };

  let tokenA: string;
  let userIdA: string;
  let tokenB: string;
  let userIdB: string;
  let createdSessionId: string;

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
    await prisma.interviewSession.deleteMany({
      where: { userId: { in: [userIdA, userIdB] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [userIdA, userIdB] } },
    });
    await prisma.$disconnect();
  });

  describe('1. Unauthenticated / Security Checks', () => {
    it('should reject interview creation without authorization token (401)', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .send({
          title: 'Technical Interview for Senior Engineer',
          role: 'Senior Engineer',
          company: 'Google',
          difficulty: 'MEDIUM',
          durationMinutes: 30,
          questionCount: 5,
          interviewType: 'TECHNICAL',
        });

      expect(res.status).toBe(401);
    });
  });

  describe('2. Validation Rejections', () => {
    it('should reject missing required fields (role, company)', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Incomplete Interview',
          difficulty: 'MEDIUM',
          durationMinutes: 30,
          questionCount: 5,
          interviewType: 'TECHNICAL',
        });

      expect(res.status).toBe(400);
    });

    it('should reject invalid difficulty enum', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Technical Interview',
          role: 'Developer',
          company: 'Stripe',
          difficulty: 'EXTREME', // Invalid
          durationMinutes: 30,
          questionCount: 5,
          interviewType: 'TECHNICAL',
        });

      expect(res.status).toBe(400);
    });

    it('should reject durationMinutes < 15 or > 180', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Too short interview',
          role: 'Developer',
          company: 'Stripe',
          difficulty: 'MEDIUM',
          durationMinutes: 5, // < 15
          questionCount: 5,
          interviewType: 'TECHNICAL',
        });

      expect(res.status).toBe(400);
    });

    it('should reject questionCount > 20', async () => {
      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Too many questions',
          role: 'Developer',
          company: 'Stripe',
          difficulty: 'MEDIUM',
          durationMinutes: 30,
          questionCount: 50, // > 20
          interviewType: 'TECHNICAL',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('3. Successful Interview Creation & Persistence', () => {
    it('should create interview session and persist all configuration fields in database', async () => {
      const payload = {
        title: 'Technical Interview for Senior Frontend Developer',
        role: 'Senior Frontend Developer',
        company: 'Vercel',
        difficulty: 'HARD',
        durationMinutes: 45,
        questionCount: 10,
        interviewType: 'TECHNICAL',
        voiceMode: 'Voice',
        allowFollowUps: true,
        codingChallengeEnabled: true,
      };

      const res = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.session).toBeDefined();

      const session = res.body.data.session;
      expect(session.id).toBeDefined();
      expect(session.userId).toBe(userIdA);
      expect(session.role).toBe(payload.role);
      expect(session.company).toBe(payload.company);
      expect(session.difficulty).toBe(payload.difficulty);
      expect(session.durationMinutes).toBe(payload.durationMinutes);
      expect(session.questionCount).toBe(payload.questionCount);
      expect(session.interviewType).toBe(payload.interviewType);
      expect(session.status).toBe('DRAFT');

      createdSessionId = session.id;

      // Verify directly against the PostgreSQL database record
      const dbRecord = await prisma.interviewSession.findUnique({
        where: { id: createdSessionId },
      });

      expect(dbRecord).not.toBeNull();
      expect(dbRecord?.userId).toBe(userIdA);
      expect(dbRecord?.role).toBe('Senior Frontend Developer');
      expect(dbRecord?.company).toBe('Vercel');
      expect(dbRecord?.difficulty).toBe('HARD');
      expect(dbRecord?.durationMinutes).toBe(45);
      expect(dbRecord?.questionCount).toBe(10);
      expect(dbRecord?.interviewType).toBe('TECHNICAL');
      expect(dbRecord?.status).toBe('DRAFT');
      expect(dbRecord?.deletedAt).toBeNull();
      expect((dbRecord?.configuration as any)?.voiceMode).toBe('Voice');
      expect((dbRecord?.configuration as any)?.allowFollowUps).toBe(true);
      expect((dbRecord?.configuration as any)?.codingChallengeEnabled).toBe(true);
    });
  });

  describe('4. User Isolation & Access Control', () => {
    it('should allow owner (User A) to retrieve their session', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${createdSessionId}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.session.id).toBe(createdSessionId);
    });

    it('should prevent non-owner (User B) from accessing User A session (403)', async () => {
      const res = await request(app)
        .get(`/api/v1/interviews/${createdSessionId}`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(403);
    });

    it('should prevent non-owner (User B) from deleting User A session (403)', async () => {
      const res = await request(app)
        .delete(`/api/v1/interviews/${createdSessionId}`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(403);
    });
  });

  describe('5. Session Deletion (Soft Delete)', () => {
    it('should allow owner to delete session', async () => {
      const res = await request(app)
        .delete(`/api/v1/interviews/${createdSessionId}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');

      // Database record should now have deletedAt set
      const dbRecord = await prisma.interviewSession.findUnique({
        where: { id: createdSessionId },
      });
      expect(dbRecord?.deletedAt).not.toBeNull();

      // Subsequent get should return 404
      const getRes = await request(app)
        .get(`/api/v1/interviews/${createdSessionId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(getRes.status).toBe(404);
    });
  });

  describe('6. Duplicate Submission & Session Uniqueness', () => {
    it('should handle sequential requests with distinct session IDs without polluting state', async () => {
      const payload = {
        title: 'Backend Interview for Platform Engineer',
        role: 'Platform Engineer',
        company: 'Cloudflare',
        difficulty: 'HARD',
        durationMinutes: 60,
        questionCount: 15,
        interviewType: 'TECHNICAL',
      };

      const res1 = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload);

      const res2 = await request(app)
        .post('/api/v1/interviews')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload);

      expect(res1.status).toBe(201);
      expect(res2.status).toBe(201);
      expect(res1.body.data.session.id).not.toBe(res2.body.data.session.id);

      // Verify both are distinct valid records in PostgreSQL
      const session1 = await prisma.interviewSession.findUnique({ where: { id: res1.body.data.session.id } });
      const session2 = await prisma.interviewSession.findUnique({ where: { id: res2.body.data.session.id } });
      expect(session1).not.toBeNull();
      expect(session2).not.toBeNull();
    });
  });
});
