import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { InterviewQuestionRepository } from '../../src/modules/interviews/interview.repository';

const TS = Date.now().toString().slice(-6);

/**
 * QB-5D runtime compatibility: bank snapshots flow through the UNMODIFIED
 * runtime (questions/start/answer/navigate/pause/resume/end) and the legacy
 * generate path still works. No production code under test was changed for
 * this suite except the frontend orchestration (covered by e2e).
 */
describe('Bank-backed runtime compatibility (QB-5D)', () => {
  const user = {
    email: `qb5d-user-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Bank',
    lastName: 'Runner',
  };

  let token = '';
  let userId = '';
  const sessionIds: string[] = [];
  const questionRepo = new InterviewQuestionRepository();

  async function createSession(overrides: Record<string, unknown> = {}) {
    const res = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `QB5D session ${TS}`,
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
        ...overrides,
      });
    expect(res.status).toBe(201);
    sessionIds.push(res.body.data.session.id as string);
    return res.body.data.session.id as string;
  }

  const select = (sessionId: string, body: Record<string, unknown> = {}) =>
    request(app).post(`/api/v1/interviews/${sessionId}/select-from-bank`).set('Authorization', `Bearer ${token}`).send(body);

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
  }, 120000);

  afterAll(async () => {
    if (sessionIds.length > 0) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('bank session flows DRAFT → select → READY → questions → start → IN_PROGRESS', async () => {
    const sessionId = await createSession();
    expect((await select(sessionId, { seed: 5 })).status).toBe(201);

    const session = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(session.status).toBe('READY');

    const questions = await request(app)
      .get(`/api/v1/interviews/${sessionId}/questions`)
      .set('Authorization', `Bearer ${token}`);
    expect(questions.status).toBe(200);
    expect(questions.body.data.questions).toHaveLength(5);
    expect(
      questions.body.data.questions.every((q: { id: string }) => typeof q.id === 'string'),
    ).toBe(true);

    const started = await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set('Authorization', `Bearer ${token}`);
    expect(started.status).toBe(200);
  });

  it('bank snapshots carry source provenance through GET questions', async () => {
    const sessionId = await createSession();
    await select(sessionId, { seed: 6 });
    const rows = await prisma.interviewQuestion.findMany({ where: { sessionId }, orderBy: { order: 'asc' } });
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.order)).toEqual([1, 2, 3, 4, 5]);
    expect(rows.every((r) => typeof r.sourceQuestionId === 'string' && typeof r.sourceVersion === 'number' && r.sourceVersion >= 1)).toBe(true);
  });

  it('answers persist across navigation and refresh on bank questions', async () => {
    const sessionId = await createSession();
    await select(sessionId, { seed: 7 });
    await request(app).post(`/api/v1/interviews/${sessionId}/start`).set('Authorization', `Bearer ${token}`);
    const questions = await prisma.interviewQuestion.findMany({ where: { sessionId }, orderBy: { order: 'asc' } });
    const [first, second] = questions;

    const save = await request(app)
      .post(`/api/v1/interviews/${sessionId}/questions/${first!.id}/answer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ answer: 'A closure captures scope.', answerFormat: 'TEXT', durationSeconds: 30 });
    expect(save.status).toBe(200);

    const nav = await request(app)
      .patch(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'NEXT' });
    expect(nav.status).toBe(200);

    const update = await request(app)
      .patch(`/api/v1/interviews/${sessionId}/questions/${first!.id}/answer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ answer: 'A closure captures scope, updated.', answerFormat: 'TEXT', durationSeconds: 45 });
    expect(update.status).toBe(200);

    // Simulate refresh: re-read answer + runtime state.
    const reread = await request(app)
      .get(`/api/v1/interviews/${sessionId}/questions/${first!.id}/answer`)
      .set('Authorization', `Bearer ${token}`);
    expect(reread.status).toBe(200);
    expect(reread.body.data.answer.answer).toContain('updated');
    const runtime = await request(app)
      .get(`/api/v1/interviews/${sessionId}/runtime`)
      .set('Authorization', `Bearer ${token}`);
    expect(runtime.status).toBe(200);
    expect(second).toBeDefined();
  });

  it('pause/resume/end work on bank-backed sessions', async () => {
    const sessionId = await createSession();
    await select(sessionId, { seed: 8 });
    const auth = { Authorization: `Bearer ${token}` };
    expect((await request(app).post(`/api/v1/interviews/${sessionId}/start`).set(auth)).status).toBe(200);
    expect((await request(app).post(`/api/v1/interviews/${sessionId}/pause`).set(auth)).status).toBe(200);
    expect((await request(app).post(`/api/v1/interviews/${sessionId}/resume`).set(auth)).status).toBe(200);
    expect((await request(app).post(`/api/v1/interviews/${sessionId}/end`).set(auth)).status).toBe(200);
    const session = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(session.status).toBe('COMPLETED');
  });

  it('renders all supported snapshot types through GET questions', async () => {
    const cases: { type: string; role: string; skill: string; topic: string }[] = [
      { type: 'MCQ', role: 'Frontend Engineer', skill: 'javascript', topic: 'promises' },
      { type: 'TECHNICAL', role: 'Frontend Engineer', skill: 'javascript', topic: 'closures' },
      { type: 'SHORT_ANSWER', role: 'Python Developer', skill: 'python', topic: 'functions' },
      { type: 'BEHAVIORAL', role: 'QA / Test Engineer', skill: 'testing', topic: 'fundamentals' },
      { type: 'SCENARIO', role: 'QA / Test Engineer', skill: 'testing', topic: 'integration-testing' },
      { type: 'SYSTEM_DESIGN', role: 'Software Engineer', skill: 'system-design', topic: 'scalability' },
      { type: 'SQL', role: 'Backend Engineer', skill: 'sql', topic: 'joins' },
    ];
    for (const c of cases) {
      const sessionId = await createSession({ role: c.role });
      const roleSlug = c.role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const res = await select(sessionId, {
        roleSlug,
        skillSlugs: [c.skill],
        topicSlugs: [c.topic],
        questionTypes: [c.type],
        difficultyMode: 'MIXED',
        count: 1,
        seed: 21,
      });
      expect(res.status).toBe(201);
      const questions = await request(app)
        .get(`/api/v1/interviews/${sessionId}/questions`)
        .set('Authorization', `Bearer ${token}`);
      expect(questions.body.data.questions[0].category).toBe(c.type);
    }
  });

  it('legacy generate path still works end to end', async () => {
    const sessionId = await createSession({ questionSource: 'LEGACY' });
    const generated = await request(app)
      .post(`/api/v1/interviews/${sessionId}/generate`)
      .set('Authorization', `Bearer ${token}`);
    expect(generated.status).toBe(200);
    // Mirror the Quick Check foundation pattern: legacy rows carry no provenance.
    await questionRepo.createMany(sessionId, [
      { order: 1, type: 'Technical', title: 'Legacy runtime check', description: 'd', difficulty: 'MEDIUM', expectedDurationSeconds: 120 },
    ]);
    const started = await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set('Authorization', `Bearer ${token}`);
    expect(started.status).toBe(200);
    const questions = await request(app)
      .get(`/api/v1/interviews/${sessionId}/questions`)
      .set('Authorization', `Bearer ${token}`);
    expect(questions.body.data.questions.length).toBeGreaterThanOrEqual(1);
  });
});
