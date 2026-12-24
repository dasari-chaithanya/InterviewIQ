import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { TaxonomyStatus } from '@prisma/client';

const TS = Date.now().toString().slice(-6);

/**
 * QB-5E Quick Check preset tests: explicit preset + canonical role +
 * enforced 10-MCQ MIXED diversity policy over the existing selection flow.
 * No taxonomy or bank content is modified; sessions/users are cleaned up.
 */
describe('Quick Check preset tests (QB-5E)', () => {
  const owner = {
    email: `qb5e-owner-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Quick',
    lastName: 'Checker',
  };
  const stranger = {
    email: `qb5e-stranger-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Stranger',
    lastName: 'Tester',
  };

  let ownerToken = '';
  let ownerId = '';
  let strangerToken = '';
  let strangerId = '';
  const sessionIds: string[] = [];
  const rolesByName = new Map<string, string>();

  async function createQuickCheck(
    token: string,
    roleSlug: string,
    roleName: string,
    maxPerSkill = 3,
    extra: Record<string, unknown> = {},
  ) {
    const res = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Quick Check ${roleName} ${TS}`,
        role: roleName,
        company: 'Quick Check',
        difficulty: 'MEDIUM',
        durationMinutes: 20,
        questionCount: 10,
        interviewType: 'MIXED',
        questionSource: 'QUESTION_BANK',
        preset: 'QUICK_CHECK',
        roleSlug,
        quickCheck: { count: 10, maxPerSkill },
        ...extra,
      });
    expect(res.status).toBe(201);
    sessionIds.push(res.body.data.session.id as string);
    return res.body.data.session.id as string;
  }

  /** Attack body: tries to turn Quick Check into a 20-question TECHNICAL set. */
  const attackBody = {
    questionTypes: ['TECHNICAL'],
    count: 20,
    difficultyMode: 'HARD',
    diversity: { maxPerSkill: 10 },
    seed: 4242,
  };

  const select = (token: string | null, sessionId: string, body: Record<string, unknown> = {}) => {
    const req = request(app).post(`/api/v1/interviews/${sessionId}/select-from-bank`);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req.send(body);
  };

  function skillCounts(questions: { tags: string[] }[]) {
    // Primary-skill attribution matches QB-5B diversity semantics:
    // each question consumes the budget of its first sorted skill slug.
    const counts = new Map<string, number>();
    for (const q of questions) {
      const primary = [...q.tags].sort()[0];
      if (primary) counts.set(primary, (counts.get(primary) ?? 0) + 1);
    }
    return counts;
  }

  beforeAll(async () => {
    const resA = await request(app).post('/api/v1/auth/register').send(owner);
    ownerToken = resA.body.data.accessToken;
    ownerId = resA.body.data.user.id;
    const resB = await request(app).post('/api/v1/auth/register').send(stranger);
    strangerToken = resB.body.data.accessToken;
    strangerId = resB.body.data.user.id;
    const roles = await prisma.role.findMany({
      where: { status: TaxonomyStatus.ACTIVE },
      orderBy: { name: 'asc' },
    });
    for (const role of roles) rolesByName.set(role.name, role.slug);
  }, 120000);

  afterAll(async () => {
    if (sessionIds.length > 0) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.role.deleteMany({ where: { slug: { startsWith: `qb5e-${TS}-` } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, strangerId] } } });
    await prisma.$disconnect();
  });

  describe('PRESET (1-7)', () => {
    it('persists preset, source, roleSlug and policy in configuration', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      const session = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
      const config = session.configuration as Record<string, unknown>;
      expect(config['preset']).toBe('QUICK_CHECK');
      expect(config['questionSource']).toBe('QUESTION_BANK');
      expect(config['roleSlug']).toBe('frontend-engineer');
      expect(config['quickCheck']).toMatchObject({ count: 10, maxPerSkill: 3 });
      expect(session.status).toBe('DRAFT');
    });

    it('enforces 10 MCQs with maxPerSkill 3 despite hostile request body', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      const res = await select(ownerToken, sessionId, attackBody);
      expect(res.status).toBe(201);
      const questions = res.body.data.questions as { category: string; tags: string[]; difficulty: string }[];
      expect(questions).toHaveLength(10);
      expect(questions.every((q) => q.category === 'MCQ')).toBe(true);
      for (const [, count] of skillCounts(questions)) expect(count).toBeLessThanOrEqual(3);
      for (const q of questions) expect(['EASY', 'MEDIUM', 'HARD']).toContain(q.difficulty);
    });
  });

  describe('ROLE (8-12)', () => {
    it('rejects unknown roleSlug', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'no-such-role', 'No Such Role');
      const res = await select(ownerToken, sessionId, {});
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_ROLE');
    });

    it('rejects disabled roles', async () => {
      const slug = `qb5e-${TS}-disabled-role`;
      await prisma.role.create({
        data: { slug, name: `Qb5e Disabled ${TS}`, normalizedName: slug, status: TaxonomyStatus.DISABLED },
      });
      const sessionId = await createQuickCheck(ownerToken, slug, `Qb5e Disabled ${TS}`);
      const res = await select(ownerToken, sessionId, {});
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_ROLE');
    });

    it('rejects unresolvable free-text roles', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'senior-wizard-of-oz', 'Senior Wizard of Oz');
      const res = await select(ownerToken, sessionId, {});
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_ROLE');
    });
  });

  describe('ROLE COVERAGE (31-45)', () => {
    it('all 15 seeded roles succeed with diversity respected', async () => {
      expect(rolesByName.size).toBe(15);
      for (const [name, slug] of rolesByName) {
        const sessionId = await createQuickCheck(ownerToken, slug, name);
        const res = await select(ownerToken, sessionId, { seed: 20240 });
        expect(res.status).toBe(201);
        const questions = res.body.data.questions as {
          interviewQuestionId: string;
          sourceQuestionId: string;
          category: string;
          tags: string[];
        }[];
        expect(questions).toHaveLength(10);
        expect(questions.every((q) => q.category === 'MCQ')).toBe(true);
        expect(new Set(questions.map((q) => q.sourceQuestionId)).size).toBe(10);
        expect(new Set(questions.map((q) => q.interviewQuestionId)).size).toBe(10);
        for (const [, count] of skillCounts(questions)) expect(count).toBeLessThanOrEqual(3);
      }
    }, 300000);
  });

  describe('DIVERSITY / INSUFFICIENT (19-22)', () => {
    it('returns 409 when the cap makes 10 impossible', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer', 1);
      const res = await select(ownerToken, sessionId, {});
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('INSUFFICIENT_QUESTION_POOL');
    });

    it('honors configured maxPerSkill from session configuration', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'full-stack-developer', 'Full-Stack Developer', 2);
      const res = await select(ownerToken, sessionId, { seed: 99 });
      expect(res.status).toBe(201);
      const questions = res.body.data.questions as { tags: string[] }[];
      for (const [, count] of skillCounts(questions)) expect(count).toBeLessThanOrEqual(2);
    });
  });

  describe('DETERMINISM / ATTEMPTS / IDEMPOTENCY (24-30)', () => {
    it('same seed across separate sessions yields the same order', async () => {
      const a = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      const b = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      const [ra, rb] = await Promise.all([
        select(ownerToken, a, { seed: 555 }),
        select(ownerToken, b, { seed: 555 }),
      ]);
      expect(ra.status).toBe(201);
      expect(rb.status).toBe(201);
      expect(ra.body.data.questions.map((q: { sourceQuestionId: string }) => q.sourceQuestionId)).toEqual(
        rb.body.data.questions.map((q: { sourceQuestionId: string }) => q.sourceQuestionId),
      );
    });

    it('attempts are isolated sessions with isolated answers', async () => {
      const attemptA = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      await select(ownerToken, attemptA, { seed: 601 });
      await request(app).post(`/api/v1/interviews/${attemptA}/start`).set('Authorization', `Bearer ${ownerToken}`);
      const questionsA = await prisma.interviewQuestion.findMany({
        where: { sessionId: attemptA },
        orderBy: { order: 'asc' },
      });
      await prisma.interviewAnswer.create({
        data: {
          sessionId: attemptA,
          questionId: questionsA[0]!.id,
          answer: 'attempt A answer',
          answerFormat: 'TEXT',
          durationSeconds: 10,
        },
      });

      const attemptB = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      expect(attemptB).not.toBe(attemptA);
      await select(ownerToken, attemptB, { seed: 602 });
      const answersB = await prisma.interviewAnswer.findMany({ where: { sessionId: attemptB } });
      expect(answersB).toHaveLength(0);
      const questionsB = await prisma.interviewQuestion.findMany({ where: { sessionId: attemptB } });
      expect(questionsB).toHaveLength(10);
      expect(questionsB.every((q) => q.sessionId === attemptB)).toBe(true);
    });

    it('replay after selection is first-write-wins', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      const first = await select(ownerToken, sessionId, { seed: 603 });
      expect(first.status).toBe(201);
      const second = await select(ownerToken, sessionId, {
        seed: 604,
        count: 5,
        questionTypes: ['TECHNICAL'],
        difficultyMode: 'HARD',
      });
      expect(second.status).toBe(200);
      expect(second.body.data.reused).toBe(true);
      expect(second.body.data.questions).toHaveLength(10);
    });
  });

  describe('SECURITY (46-47)', () => {
    it('rejects foreign sessions with 403', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      expect((await select(strangerToken, sessionId, {})).status).toBe(403);
    });

    it('rejects unauthenticated selection with 401', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      expect((await select(null, sessionId, {})).status).toBe(401);
    });
  });

  describe('RUNTIME (48-50)', () => {
    it('Quick Check bank session starts, serves questions and accepts answers', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      expect((await select(ownerToken, sessionId, { seed: 604 })).status).toBe(201);
      const auth = { Authorization: `Bearer ${ownerToken}` };
      expect((await request(app).post(`/api/v1/interviews/${sessionId}/start`).set(auth)).status).toBe(200);
      const questions = await request(app).get(`/api/v1/interviews/${sessionId}/questions`).set(auth);
      expect(questions.body.data.questions).toHaveLength(10);
      const qid = questions.body.data.questions[0].id as string;
      const saved = await request(app)
        .post(`/api/v1/interviews/${sessionId}/questions/${qid}/answer`)
        .set(auth)
        .send({ answer: 'QC answer', answerFormat: 'TEXT', durationSeconds: 20 });
      expect(saved.status).toBe(200);
    });
  });

  describe('SELECTION SOURCE (13-14)', () => {
    it('uses bank snapshots, never legacy rows', async () => {
      const sessionId = await createQuickCheck(ownerToken, 'frontend-engineer', 'Frontend Engineer');
      await select(ownerToken, sessionId, { seed: 605 });
      const rows = await prisma.interviewQuestion.findMany({ where: { sessionId } });
      expect(rows).toHaveLength(10);
      expect(rows.every((r) => typeof r.sourceQuestionId === 'string')).toBe(true);
      const bankIds = rows.map((r) => r.sourceQuestionId as string);
      const bankRows = await prisma.question.findMany({ where: { id: { in: bankIds } } });
      expect(bankRows).toHaveLength(10);
      expect(bankRows.every((q) => q.status === 'ACTIVE' && q.type === 'MCQ')).toBe(true);
    });
  });
});
