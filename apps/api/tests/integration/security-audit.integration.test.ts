import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';

const TS = Date.now().toString().slice(-6);

const BANNED_KEYS = new Set([
  'expectedAnswer',
  'rubric',
  'correctOption',
  'sourceQuestionId',
  'createdById',
  'systemPrompt',
]);

function bannedKeysIn(node: unknown, path = '$'): string[] {
  const hits: string[] = [];
  if (Array.isArray(node)) {
    node.forEach((item, i) => hits.push(...bannedKeysIn(item, `${path}[${i}]`)));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (BANNED_KEYS.has(key)) hits.push(`${path}.${key}`);
      hits.push(...bannedKeysIn(value, `${path}.${key}`));
    }
  }
  return hits;
}

/**
 * Phase 4D candidate-output audit: every candidate-facing GET surface is
 * recursively scanned for hidden bank/evaluation internals.
 */
describe('Candidate-safe output audit (Phase 4D)', () => {
  const user = {
    email: `audit-4d-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Audit',
    lastName: 'FourD',
  };

  let token = '';
  let userId = '';
  let sessionId = '';
  const sessionIds: string[] = [];

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;

    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Audit session ${TS}`,
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 3,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
      });
    sessionId = created.body.data.session.id;
    sessionIds.push(sessionId);
    await request(app)
      .post(`/api/v1/interviews/${sessionId}/select-from-bank`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
  }, 120000);

  afterAll(async () => {
    if (sessionIds.length > 0) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  const auth = (req: request.Test) => req.set('Authorization', `Bearer ${token}`);

  it('session detail exposes no hidden keys', async () => {
    const res = await auth(request(app).get(`/api/v1/interviews/${sessionId}`));
    expect(res.status).toBe(200);
    expect(bannedKeysIn(res.body)).toEqual([]);
  });

  it('session questions expose no hidden keys', async () => {
    const res = await auth(request(app).get(`/api/v1/interviews/${sessionId}/questions`));
    expect(res.status).toBe(200);
    expect(bannedKeysIn(res.body)).toEqual([]);
  });

  it('runtime state exposes no hidden keys', async () => {
    const res = await auth(request(app).get(`/api/v1/interviews/${sessionId}/runtime`));
    expect(res.status).toBe(200);
    expect(bannedKeysIn(res.body)).toEqual([]);
  });

  it('history exposes no hidden keys', async () => {
    const res = await auth(request(app).get('/api/v1/interviews/history'));
    expect(res.status).toBe(200);
    expect(bannedKeysIn(res.body)).toEqual([]);
  });

  it('question-bank candidate list exposes no hidden keys', async () => {
    const res = await auth(
      request(app).get('/api/v1/question-bank/questions').query({ skill: 'javascript', pageSize: 3 }),
    );
    expect(res.status).toBe(200);
    expect(bannedKeysIn(res.body)).toEqual([]);
  });

  it('taxonomy roles expose no hidden keys', async () => {
    const res = await auth(request(app).get('/api/v1/question-bank/roles'));
    expect(res.status).toBe(200);
    expect(bannedKeysIn(res.body)).toEqual([]);
  });

  it('schedule/reschedule/start responses expose no hidden keys', async () => {
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Audit sched ${TS}`, role: 'Frontend Engineer', company: 'Acme',
        difficulty: 'MEDIUM', durationMinutes: 30, questionCount: 2,
        interviewType: 'TECHNICAL', questionSource: 'QUESTION_BANK',
      });
    const sid = created.body.data.session.id as string;
    sessionIds.push(sid);
    await auth(request(app).post(`/api/v1/interviews/${sid}/select-from-bank`).send({}));
    const future = new Date(Date.now() + 3600 * 1000);
    const p = (n: number) => String(n).padStart(2, '0');
    const wall = `${future.getFullYear()}-${p(future.getMonth() + 1)}-${p(future.getDate())}T${p(future.getHours())}:${p(future.getMinutes())}`;
    const scheduled = await auth(
      request(app).post(`/api/v1/interviews/${sid}/schedule`).send({ scheduledAtLocal: wall, timeZone: 'UTC' }),
    );
    expect(scheduled.status).toBe(200);
    expect(bannedKeysIn(scheduled.body)).toEqual([]);
    const rescheduled = await auth(
      request(app).patch(`/api/v1/interviews/${sid}/schedule`).send({ scheduledAtLocal: wall, timeZone: 'UTC' }),
    );
    expect(rescheduled.status).toBe(200);
    expect(bannedKeysIn(rescheduled.body)).toEqual([]);
    // Not-due start error carries no internals either.
    const early = await auth(request(app).post(`/api/v1/interviews/${sid}/start`).send({}));
    expect(early.status).toBe(400);
    expect(bannedKeysIn(early.body)).toEqual([]);
  });
});
