import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { QuestionStatus, TaxonomyStatus } from '@prisma/client';

const TS = Date.now().toString().slice(-6);

/**
 * QB-5C select-from-bank route integration tests.
 * Sessions are created through the real API; temp taxonomy fixtures use
 * QB5C prefixes and are removed in afterAll. Curated bank rows untouched.
 */
describe('Select-from-bank route tests (QB-5C)', () => {
  const owner = {
    email: `qb5c-owner-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Owner',
    lastName: 'Tester',
  };
  const stranger = {
    email: `qb5c-stranger-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Stranger',
    lastName: 'Tester',
  };

  let ownerToken = '';
  let ownerId = '';
  let strangerToken = '';
  let strangerId = '';
  const sessionIds: string[] = [];

  async function createSession(token: string, overrides: Record<string, unknown> = {}) {
    const res = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `QB5C session ${TS}`,
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        ...overrides,
      });
    expect(res.status).toBe(201);
    sessionIds.push(res.body.data.session.id as string);
    return res.body.data.session.id as string;
  }

  const select = (token: string | null, sessionId: string, body: Record<string, unknown> = {}) => {
    const req = request(app).post(`/api/v1/interviews/${sessionId}/select-from-bank`);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req.send(body);
  };

  beforeAll(async () => {
    const resA = await request(app).post('/api/v1/auth/register').send(owner);
    ownerToken = resA.body.data.accessToken;
    ownerId = resA.body.data.user.id;
    const resB = await request(app).post('/api/v1/auth/register').send(stranger);
    strangerToken = resB.body.data.accessToken;
    strangerId = resB.body.data.user.id;
  }, 120000);

  afterAll(async () => {
    if (sessionIds.length > 0) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.skill.deleteMany({ where: { slug: { startsWith: `qb5c-${TS}-` } } });
    await prisma.topic.deleteMany({ where: { slug: { startsWith: `qb5c-${TS}-` } } });
    await prisma.role.deleteMany({ where: { slug: { startsWith: `qb5c-${TS}-` } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, strangerId] } } });
    await prisma.$disconnect();
  });

  describe('AUTH (1-4)', () => {
    it('1. rejects unauthenticated requests with 401', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(null, sessionId, {});
      expect(res.status).toBe(401);
    });

    it('2. owner selects successfully with 201 and candidate-safe shape', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { seed: 42 });
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.reused).toBe(false);
      expect(res.body.data.sessionId).toBe(sessionId);
      expect(res.body.data.seed).toBe(42);
      expect(res.body.data.questions).toHaveLength(5);
      for (const [index, q] of res.body.data.questions.entries()) {
        expect(q.order).toBe(index + 1);
        expect(q.sourceQuestionId).toBeDefined();
        expect(q.sourceVersion).toBeDefined();
        expect(q.text).toBeDefined();
        expect(q.estimatedMinutes).toBeGreaterThan(0);
      }
      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('expectedAnswer');
      expect(raw).not.toContain('correctOption');
      expect(raw).not.toContain('createdById');
    });

    it('3. rejects foreign sessions with 403', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(strangerToken, sessionId, {});
      expect(res.status).toBe(403);
    });

    it('4. returns 404 for missing sessions', async () => {
      const res = await select(ownerToken, '00000000-0000-0000-0000-000000000000', {});
      expect(res.status).toBe(404);
    });
  });

  describe('SESSION STATE (5-11)', () => {
    it('5. DRAFT succeeds', async () => {
      const sessionId = await createSession(ownerToken);
      expect((await select(ownerToken, sessionId, { seed: 1 })).status).toBe(201);
    });

    it('6. READY with zero questions succeeds', async () => {
      const sessionId = await createSession(ownerToken);
      await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'READY' } });
      expect((await select(ownerToken, sessionId, { seed: 1 })).status).toBe(201);
    });

    it.each([
      ['7. IN_PROGRESS', 'IN_PROGRESS'],
      ['8. PAUSED', 'PAUSED'],
      ['9. COMPLETED', 'COMPLETED'],
      ['10. CANCELLED', 'CANCELLED'],
      ['11. ABANDONED', 'ABANDONED'],
    ])('%s returns 400 INVALID_SESSION_STATE', async (_label, status) => {
      const sessionId = await createSession(ownerToken);
      await prisma.interviewSession.update({
        where: { id: sessionId },
        data: { status: status as never },
      });
      const res = await select(ownerToken, sessionId, {});
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_SESSION_STATE');
    });
  });

  describe('IDEMPOTENCY (12-15)', () => {
    it('12-15. first 201, replays 200 reused with identical rows', async () => {
      const sessionId = await createSession(ownerToken);
      const body = { seed: 77, count: 4 };
      const first = await select(ownerToken, sessionId, body);
      expect(first.status).toBe(201);
      expect(first.body.data.reused).toBe(false);
      const before = await prisma.interviewQuestion.count({ where: { sessionId } });

      const second = await select(ownerToken, sessionId, body);
      expect(second.status).toBe(200);
      expect(second.body.data.reused).toBe(true);
      expect(second.body.data.questions.map((q: { interviewQuestionId: string }) => q.interviewQuestionId)).toEqual(
        first.body.data.questions.map((q: { interviewQuestionId: string }) => q.interviewQuestionId),
      );

      const different = await select(ownerToken, sessionId, { seed: 78, count: 3 });
      expect(different.status).toBe(200);
      expect(different.body.data.reused).toBe(true);
      expect(different.body.data.questions).toHaveLength(4);

      const after = await prisma.interviewQuestion.count({ where: { sessionId } });
      expect(after).toBe(before);
    });
  });

  describe('LEGACY CONFLICT (16-17)', () => {
    it('16-17. legacy rows yield 409 SELECTION_CONFLICT and stay untouched', async () => {
      const sessionId = await createSession(ownerToken);
      await prisma.interviewQuestion.createMany({
        data: [
          { sessionId, order: 1, type: 'Technical', title: 'Legacy one', description: 'd', difficulty: 'MEDIUM', expectedDurationSeconds: 120 },
          { sessionId, order: 2, type: 'Technical', title: 'Legacy two', description: 'd', difficulty: 'MEDIUM', expectedDurationSeconds: 120 },
        ],
      });
      const before = await prisma.interviewQuestion.findMany({ where: { sessionId } });
      const res = await select(ownerToken, sessionId, { seed: 1 });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('SELECTION_CONFLICT');
      const after = await prisma.interviewQuestion.findMany({ where: { sessionId } });
      expect(after).toHaveLength(before.length);
      expect(after.every((q) => q.sourceQuestionId === null)).toBe(true);
    });
  });

  describe('VALIDATION (18-24)', () => {
    it.each([
      ['18. count 0', { count: 0 }],
      ['19. count 21', { count: 21 }],
      ['20. malformed seed', { seed: 'abc' }],
      ['21. invalid question type', { questionTypes: ['NOPE'] }],
      ['22. duplicate questionTypes', { questionTypes: ['MCQ', 'MCQ'] }],
      ['24. malformed exclude ID', { excludeQuestionIds: ['not-a-uuid'] }],
    ])('%s returns 400', async (_label, body) => {
      const sessionId = await createSession(ownerToken);
      expect((await select(ownerToken, sessionId, body)).status).toBe(400);
    });

    it('23. mismatched distribution sum returns 400', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, {
        count: 5,
        difficultyDistribution: { EASY: 1, MEDIUM: 1 },
      });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_DIFFICULTY_DISTRIBUTION');
    });
  });

  describe('ROLE (25-29)', () => {
    it('25. explicit valid roleSlug succeeds', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { roleSlug: 'frontend-engineer', seed: 5 });
      expect(res.status).toBe(201);
    });

    it('26. invalid roleSlug returns 400 INVALID_ROLE', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { roleSlug: 'no-such-role' });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_ROLE');
    });

    it('27. disabled role returns 400', async () => {
      const slug = `qb5c-${TS}-disabled-role`;
      await prisma.role.create({
        data: { slug, name: `Qb5c Disabled ${TS}`, normalizedName: slug, status: TaxonomyStatus.DISABLED },
      });
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { roleSlug: slug });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_ROLE');
    });

    it('28. canonical session role resolves without roleSlug', async () => {
      const sessionId = await createSession(ownerToken, { role: 'Frontend Engineer' });
      expect((await select(ownerToken, sessionId, { seed: 6 })).status).toBe(201);
    });

    it('29. unmappable free-text role returns 400', async () => {
      const sessionId = await createSession(ownerToken, { role: 'Senior Wizard of Oz' });
      const res = await select(ownerToken, sessionId, {});
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_ROLE');
    });
  });

  describe('SKILLS (30-33)', () => {
    it('30. valid skill succeeds', async () => {
      const sessionId = await createSession(ownerToken);
      expect((await select(ownerToken, sessionId, { skillSlugs: ['javascript'], seed: 7 })).status).toBe(201);
    });

    it('31. skill outside the role returns 400 INVALID_SKILL', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { skillSlugs: ['sql'] });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_SKILL');
    });

    it('32. disabled skill returns 400', async () => {
      const slug = `qb5c-${TS}-disabled-skill`;
      await prisma.skill.create({
        data: { slug, name: `Qb5c Disabled Skill ${TS}`, normalizedName: slug, status: TaxonomyStatus.DISABLED },
      });
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { skillSlugs: [slug] });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_SKILL');
    });

    it('33. multiple skills use OR semantics', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, {
        skillSlugs: ['javascript', 'typescript'],
        questionTypes: ['MCQ'],
        count: 6,
        seed: 8,
      });
      expect(res.status).toBe(201);
      for (const q of res.body.data.questions as { tags: string[] }[]) {
        expect(q.tags.some((t) => t === 'javascript' || t === 'typescript')).toBe(true);
      }
    });
  });

  describe('TOPICS (34-36)', () => {
    it('34. valid topic succeeds', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, {
        skillSlugs: ['javascript'],
        topicSlugs: ['promises'],
        questionTypes: ['MCQ'],
        difficultyMode: 'MIXED',
        count: 2,
        seed: 9,
      });
      expect(res.status).toBe(201);
      expect(res.body.data.questions).toHaveLength(2);
    });

    it('35. incoherent topic returns 400', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, {
        skillSlugs: ['javascript'],
        topicSlugs: ['collections'],
      });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INCOHERENT_TAXONOMY');
    });

    it('36. disabled topic returns 400', async () => {
      const slug = `qb5c-${TS}-disabled-topic`;
      await prisma.topic.create({
        data: { slug, name: `Qb5c Disabled Topic ${TS}`, normalizedName: slug, status: TaxonomyStatus.DISABLED },
      });
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { topicSlugs: [slug] });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_TOPIC');
    });
  });

  describe('DIFFICULTY (37-41)', () => {
    it.each([
      ['37. EASY', 'EASY'],
      ['38. MEDIUM', 'MEDIUM'],
      ['39. HARD', 'HARD'],
    ])('%s exact mode', async (_label, difficultyMode) => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { difficultyMode, count: 4, seed: 10 });
      expect(res.status).toBe(201);
      expect(res.body.data.questions.every((q: { difficulty: string }) => q.difficulty === difficultyMode)).toBe(true);
    });

    it('40. MIXED blends difficulties', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { difficultyMode: 'MIXED', count: 5, seed: 11 });
      expect(res.status).toBe(201);
      expect(res.body.data.questions).toHaveLength(5);
    });

    it('41. explicit distribution is honored exactly', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, {
        count: 5,
        difficultyMode: 'MIXED',
        difficultyDistribution: { EASY: 2, MEDIUM: 2, HARD: 1 },
        seed: 12,
      });
      expect(res.status).toBe(201);
      const counts: Record<string, number> = { EASY: 0, MEDIUM: 0, HARD: 0 };
      for (const q of res.body.data.questions as { difficulty: string }[]) counts[q.difficulty]! += 1;
      expect(counts).toEqual({ EASY: 2, MEDIUM: 2, HARD: 1 });
    });
  });

  describe('QUESTION TYPES (42-47)', () => {
    it('42. MCQ-only selection', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { questionTypes: ['MCQ'], count: 5, seed: 13 });
      expect(res.status).toBe(201);
      expect(res.body.data.questions.every((q: { category: string }) => q.category === 'MCQ')).toBe(true);
    });

    it('43. TECHNICAL mapping excludes BEHAVIORAL', async () => {
      const sessionId = await createSession(ownerToken, { interviewType: 'TECHNICAL' });
      const res = await select(ownerToken, sessionId, { count: 5, seed: 14 });
      expect(res.status).toBe(201);
      expect(res.body.data.questions.some((q: { category: string }) => q.category === 'BEHAVIORAL')).toBe(false);
    });

    it('44. BEHAVIORAL mapping selects only BEHAVIORAL', async () => {
      const sessionId = await createSession(ownerToken, { interviewType: 'BEHAVIORAL', questionCount: 2 });
      const res = await select(ownerToken, sessionId, { count: 2, difficultyMode: 'MIXED', seed: 15 });
      expect(res.status).toBe(201);
      expect(res.body.data.questions.every((q: { category: string }) => q.category === 'BEHAVIORAL')).toBe(true);
    });

    it('45. MIXED mapping succeeds', async () => {
      const sessionId = await createSession(ownerToken, { interviewType: 'MIXED', questionCount: 4 });
      const res = await select(ownerToken, sessionId, { count: 4, seed: 16 });
      expect(res.status).toBe(201);
    });

    it('46. coding disabled excludes CODING', async () => {
      const sessionId = await createSession(ownerToken, { interviewType: 'TECHNICAL', questionCount: 10 });
      const res = await select(ownerToken, sessionId, { count: 10, seed: 17 });
      expect(res.status).toBe(201);
      expect(res.body.data.questions.some((q: { category: string }) => q.category === 'CODING')).toBe(false);
    });

    it('47. coding enabled permits CODING', async () => {
      const topic = await prisma.topic.findFirstOrThrow({ where: { normalizedName: 'hash tables' } });
      const sessionId = await createSession(ownerToken, {
        role: 'Software Engineer',
        interviewType: 'TECHNICAL',
        questionCount: 2,
        codingChallengeEnabled: true,
      });
      const res = await select(ownerToken, sessionId, {
        roleSlug: 'software-engineer',
        skillSlugs: ['data-structures'],
        topicSlugs: [topic.slug],
        questionTypes: ['CODING'],
        difficultyMode: 'MIXED',
        count: 1,
        seed: 18,
      });
      expect(res.status).toBe(201);
      expect(res.body.data.questions[0].category).toBe('CODING');
      expect(res.body.data.questions[0].sourceQuestionId).toBeDefined();
    });
  });

  describe('EXCLUSION (48-50)', () => {
    it('48-50. exclusions apply, unknown IDs ignored, exclude-all 409s', async () => {
      const firstId = await createSession(ownerToken);
      const first = await select(ownerToken, firstId, { count: 5, seed: 44 });
      expect(first.status).toBe(201);
      const sourceIds = first.body.data.questions.map((q: { sourceQuestionId: string }) => q.sourceQuestionId);

      const secondId = await createSession(ownerToken);
      const second = await select(ownerToken, secondId, { count: 5, seed: 44, excludeQuestionIds: [sourceIds[0]] });
      expect(second.status).toBe(201);
      expect(second.body.data.questions.map((q: { sourceQuestionId: string }) => q.sourceQuestionId)).not.toContain(
        sourceIds[0],
      );

      const thirdId = await createSession(ownerToken);
      const third = await select(ownerToken, thirdId, {
        count: 5,
        seed: 44,
        excludeQuestionIds: ['00000000-0000-0000-0000-000000000000'],
      });
      expect(third.status).toBe(201);

      const springPool = await prisma.question.findMany({
        where: { status: 'ACTIVE', type: 'MCQ', questionSkills: { some: { skill: { slug: 'spring' } } } },
        select: { id: true },
      });
      expect(springPool.length).toBeGreaterThan(0);
      const fourthId = await createSession(ownerToken);
      const fourth = await select(ownerToken, fourthId, {
        roleSlug: 'java-developer',
        skillSlugs: ['spring'],
        questionTypes: ['MCQ'],
        count: 5,
        seed: 44,
        excludeQuestionIds: springPool.map((q) => q.id),
      });
      expect(fourth.status).toBe(409);
      expect(fourth.body.code).toBe('INSUFFICIENT_QUESTION_POOL');
    });
  });

  describe('SNAPSHOT (51-56)', () => {
    it('freezes content and survives later bank edits', async () => {
      const sessionId = await createSession(ownerToken);
      const res = await select(ownerToken, sessionId, { count: 3, seed: 55 });
      expect(res.status).toBe(201);
      const [first] = res.body.data.questions as {
        sourceQuestionId: string;
        sourceVersion: number;
        title?: string;
        text: string;
        difficulty: string;
      }[];
      expect(first.sourceQuestionId).toBeDefined();
      expect(first.sourceVersion).toBeGreaterThanOrEqual(1);

      const live = await prisma.question.findUniqueOrThrow({ where: { id: first.sourceQuestionId } });
      expect(res.body.data.questions[0].text).toContain(live.prompt.slice(0, 40));
      expect(res.body.data.questions[0].difficulty).toBe(live.difficulty);

      try {
        await prisma.question.update({
          where: { id: live.id },
          data: { prompt: `${live.prompt} [edited ${TS}]`, explanation: 'changed', version: live.version + 1 },
        });
        const reread = await request(app)
          .get(`/api/v1/interviews/${sessionId}/questions`)
          .set('Authorization', `Bearer ${ownerToken}`);
        expect(reread.status).toBe(200);
        expect(reread.body.data.questions[0].text).not.toContain('[edited');
        const row = await prisma.interviewQuestion.findFirstOrThrow({
          where: { sessionId, order: 1 },
        });
        expect(row.sourceVersion).toBe(first.sourceVersion);
      } finally {
        await prisma.question.update({
          where: { id: live.id },
          data: { prompt: live.prompt, explanation: live.explanation, version: live.version },
        });
      }
    });
  });

  describe('ORDER (57-58)', () => {
    it('produces contiguous 1..N orders deterministically across sessions', async () => {
      const body = { count: 5, seed: 66 };
      const aId = await createSession(ownerToken);
      const bId = await createSession(ownerToken);
      const [a, b] = await Promise.all([
        select(ownerToken, aId, body),
        select(ownerToken, bId, body),
      ]);
      expect(a.status).toBe(201);
      expect(b.status).toBe(201);
      for (const res of [a, b]) {
        expect(res.body.data.questions.map((q: { order: number }) => q.order)).toEqual([1, 2, 3, 4, 5]);
      }
      expect(a.body.data.questions.map((q: { sourceQuestionId: string }) => q.sourceQuestionId)).toEqual(
        b.body.data.questions.map((q: { sourceQuestionId: string }) => q.sourceQuestionId),
      );
    });
  });

  describe('CONCURRENCY (59-62)', () => {
    it('parallel selects yield exactly one question set', async () => {
      const sessionId = await createSession(ownerToken);
      const [a, b] = await Promise.all([
        select(ownerToken, sessionId, { count: 5, seed: 88 }),
        select(ownerToken, sessionId, { count: 5, seed: 99 }),
      ]);
      const statuses = [a.status, b.status].sort();
      expect(statuses).toEqual([200, 201]);
      const rows = await prisma.interviewQuestion.findMany({ where: { sessionId }, orderBy: { order: 'asc' } });
      expect(rows).toHaveLength(5);
      expect(rows.map((r) => r.order)).toEqual([1, 2, 3, 4, 5]);
      expect(new Set(rows.map((r) => r.sourceQuestionId)).size).toBe(5);
    });
  });

  describe('CONFIGURATION (63-64)', () => {
    it('persists selection metadata and preserves unrelated config', async () => {
      const sessionId = await createSession(ownerToken, { voiceMode: 'Text', codingChallengeEnabled: false });
      const res = await select(ownerToken, sessionId, { seed: 91 });
      expect(res.status).toBe(201);
      const session = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
      expect(session.status).toBe('READY');
      const config = session.configuration as Record<string, unknown>;
      expect(config['voiceMode']).toBe('Text');
      expect(config['codingChallengeEnabled']).toBe(false);
      const selection = config['selection'] as Record<string, unknown>;
      expect(selection['source']).toBe('question-bank');
      expect(selection['seed']).toBe(91);
      expect(selection['roleSlug']).toBe('frontend-engineer');
      expect(selection['selectedAt']).toBeDefined();
    });
  });

  describe('RUNTIME COMPATIBILITY (64)', () => {
    it('selected sessions flow through GET questions and start', async () => {
      const sessionId = await createSession(ownerToken);
      expect((await select(ownerToken, sessionId, { seed: 92 })).status).toBe(201);
      const questions = await request(app)
        .get(`/api/v1/interviews/${sessionId}/questions`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(questions.status).toBe(200);
      expect(questions.body.data.questions).toHaveLength(5);
      const started = await request(app)
        .post(`/api/v1/interviews/${sessionId}/start`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(started.status).toBe(200);
    });
  });

  describe('INSUFFICIENT POOL + REPLAY SEED', () => {
    it('returns 409 with pool metadata when the bank is too thin', async () => {
      const sessionId = await createSession(ownerToken, { questionCount: 20 });
      const res = await select(ownerToken, sessionId, {
        count: 20,
        skillSlugs: ['javascript'],
        topicSlugs: ['promises'],
        questionTypes: ['MCQ'],
        seed: 100,
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('INSUFFICIENT_QUESTION_POOL');
      expect(res.body.details.requested).toBe(20);
      expect(res.body.details.eligible).toBeLessThan(20);
      expect(res.body.details.roleSlug).toBe('frontend-engineer');
    });

    it('replay echoes the persisted seed', async () => {
      const sessionId = await createSession(ownerToken);
      const first = await select(ownerToken, sessionId, { seed: 101 });
      expect(first.body.data.seed).toBe(101);
      const second = await select(ownerToken, sessionId, {});
      expect(second.body.data.seed).toBe(101);
      expect(second.body.data.reused).toBe(true);
    });
  });

  describe('QB-5F HARDENING (10x concurrency + failure atomicity)', () => {
    it('ten simultaneous selects yield exactly one coherent set', async () => {
      const sessionId = await createSession(ownerToken);
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, i) => select(ownerToken, sessionId, { count: 5, seed: 1000 + i })),
      );
      const statuses = results.map((r) => r.status).sort((a, b) => a - b);
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect(statuses.filter((s) => s === 200)).toHaveLength(9);
      const rows = await prisma.interviewQuestion.findMany({ where: { sessionId }, orderBy: { order: 'asc' } });
      expect(rows).toHaveLength(5);
      expect(rows.map((r) => r.order)).toEqual([1, 2, 3, 4, 5]);
      expect(new Set(rows.map((r) => r.id)).size).toBe(5);
      expect(new Set(rows.map((r) => r.sourceQuestionId)).size).toBe(5);
      const session = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
      expect(session.status).toBe('READY');
      const selection = (session.configuration as Record<string, unknown>)['selection'] as Record<string, unknown>;
      expect(selection['source']).toBe('question-bank');
      expect(typeof selection['seed']).toBe('number');
    });

    it('failed selection leaves zero rows, DRAFT status and clean configuration', async () => {
      const sessionId = await createSession(ownerToken, { questionCount: 20 });
      const before = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
      const res = await select(ownerToken, sessionId, {
        count: 20,
        skillSlugs: ['javascript'],
        topicSlugs: ['promises'],
        questionTypes: ['MCQ'],
        seed: 2000,
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('INSUFFICIENT_QUESTION_POOL');
      const rows = await prisma.interviewQuestion.findMany({ where: { sessionId } });
      expect(rows).toHaveLength(0);
      const after = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
      expect(after.status).toBe('DRAFT');
      expect(after.configuration).toEqual(before.configuration);
    });
  });
});
