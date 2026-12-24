import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';

const TS = Date.now().toString().slice(-6);

/** Wall-clock time `minutesAhead` from now, as read in `timeZone`. */
function futureLocal(minutesAhead: number, timeZone = 'UTC'): string {
  return new Date(Date.now() + minutesAhead * 60000)
    .toLocaleString('sv-SE', { timeZone })
    .slice(0, 16)
    .replace(' ', 'T');
}

/**
 * Phase 5 scheduling: READY -> SCHEDULED -> IN_PROGRESS, server-owned time,
 * explicit IANA zones, no background jobs. Fixtures fully cleaned.
 */
describe('Interview scheduling (Phase 5)', () => {
  const user = {
    email: `sched-5-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Sched',
    lastName: 'Five',
  };
  const stranger = {
    email: `sched-stranger-5-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Stranger',
    lastName: 'Five',
  };

  let token = '';
  let userId = '';
  let strangerToken = '';
  let strangerId = '';
  const sessionIds: string[] = [];

  async function makeReadySession(): Promise<string> {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Sched session ${TS}`,
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 3,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
      });
    expect(create.status).toBe(201);
    const id = create.body.data.session.id as string;
    sessionIds.push(id);
    const selected = await request(app)
      .post(`/api/v1/interviews/${id}/select-from-bank`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect([200, 201]).toContain(selected.status);
    return id;
  }

  const schedule = (tok: string, sid: string, body: Record<string, unknown>) =>
    request(app).post(`/api/v1/interviews/${sid}/schedule`).set('Authorization', `Bearer ${tok}`).send(body);

  const reschedule = (tok: string, sid: string, body: Record<string, unknown>) =>
    request(app).patch(`/api/v1/interviews/${sid}/schedule`).set('Authorization', `Bearer ${tok}`).send(body);

  const start = (tok: string, sid: string) =>
    request(app).post(`/api/v1/interviews/${sid}/start`).set('Authorization', `Bearer ${tok}`).send({});

  beforeAll(async () => {
    const resA = await request(app).post('/api/v1/auth/register').send(user);
    token = resA.body.data.accessToken;
    userId = resA.body.data.user.id;
    const resB = await request(app).post('/api/v1/auth/register').send(stranger);
    strangerToken = resB.body.data.accessToken;
    strangerId = resB.body.data.user.id;
  }, 120000);

  afterAll(async () => {
    if (sessionIds.length > 0) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewEvaluation.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [userId, strangerId] } } });
    await prisma.$disconnect();
  });

  it('instant READY start still works with NULL scheduling fields', async () => {
    const sid = await makeReadySession();
    const res = await start(token, sid);
    expect(res.status).toBe(200);
    const row = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } });
    expect(row.status).toBe('IN_PROGRESS');
    expect(row.scheduledAt).toBeNull();
    expect(row.scheduledTimezone).toBeNull();
  });

  it('rejects scheduling a DRAFT session', async () => {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Sched draft ${TS}`, role: 'Frontend Engineer', company: 'Acme',
        difficulty: 'MEDIUM', durationMinutes: 30, questionCount: 3, interviewType: 'TECHNICAL',
      });
    const sid = create.body.data.session.id as string;
    sessionIds.push(sid);
    const res = await schedule(token, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SCHEDULE_NOT_ALLOWED');
  });

  it('schedules a READY session with candidate-safe DTO', async () => {
    const sid = await makeReadySession();
    const res = await schedule(token, sid, { scheduledAtLocal: futureLocal(120, 'Asia/Kolkata'), timeZone: 'Asia/Kolkata' });
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data.session).sort()).toEqual(
      ['id', 'scheduledAt', 'scheduledTimezone', 'status'].sort(),
    );
    expect(res.body.data.session).toMatchObject({ id: sid, status: 'SCHEDULED', scheduledTimezone: 'Asia/Kolkata' });
    expect(typeof res.body.data.session.scheduledAt).toBe('string');
    const row = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } });
    expect(row.status).toBe('SCHEDULED');
    // Questions untouched by scheduling.
    expect(await prisma.interviewQuestion.count({ where: { sessionId: sid } })).toBe(3);
  });

  it('rejects past times, bad zones, and malformed datetimes', async () => {
    const sid = await makeReadySession();
    const past = await schedule(token, sid, { scheduledAtLocal: '2020-01-01T10:00', timeZone: 'UTC' });
    expect(past.status).toBe(400);
    expect(past.body.code).toBe('SCHEDULED_AT_MUST_BE_FUTURE');
    const zone = await schedule(token, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'Mars/Olympus' });
    expect(zone.status).toBe(400);
    expect(zone.body.code).toBe('INVALID_TIMEZONE');
    const malformed = await schedule(token, sid, { scheduledAtLocal: 'next Friday-ish', timeZone: 'UTC' });
    expect(malformed.status).toBe(400);
    const row = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } });
    expect(row.status).toBe('READY');
  });

  it('converts the same wall clock per-zone (Kolkata/UTC/New_York/London + DST)', async () => {
    const wall = futureLocal(60 * 26);
    const nextYear = new Date().getUTCFullYear() + 1;
    const at = async (tz: string) => {
      const sid = await makeReadySession();
      const res = await schedule(token, sid, { scheduledAtLocal: wall, timeZone: tz });
      expect(res.status).toBe(200);
      return new Date(res.body.data.session.scheduledAt).getTime();
    };
    const kolkata = await at('Asia/Kolkata');
    const utc = await at('UTC');
    const ny = await at('America/New_York');
    const london = await at('Europe/London');
    // Kolkata is UTC+5:30 (no DST): same wall clock = 5.5h earlier instant.
    expect(utc - kolkata).toBe(5.5 * 3600 * 1000);
    // New York is 4-5h behind UTC; London equals UTC in winter and is 1h ahead in summer.
    expect([4, 5]).toContain((ny - utc) / 3600000);
    expect([0, 1]).toContain((utc - london) / 3600000);
    // DST: winter noon (EST, UTC-5 → 17:00Z) vs summer noon (EDT, UTC-4 → 16:00Z).
    const winterSid = await makeReadySession();
    const winter = await schedule(token, winterSid, { scheduledAtLocal: `${nextYear}-01-15T12:00`, timeZone: 'America/New_York' });
    expect(winter.status).toBe(200);
    expect(new Date(winter.body.data.session.scheduledAt).getTime()).toBe(Date.UTC(nextYear, 0, 15, 17, 0));
    const summerSid = await makeReadySession();
    const summer = await schedule(token, summerSid, { scheduledAtLocal: `${nextYear}-07-15T12:00`, timeZone: 'America/New_York' });
    expect(summer.status).toBe(200);
    expect(new Date(summer.body.data.session.scheduledAt).getTime()).toBe(Date.UTC(nextYear, 6, 15, 16, 0));
    const row = await prisma.interviewSession.findFirstOrThrow({
      where: { scheduledTimezone: 'America/New_York' },
      orderBy: { createdAt: 'desc' },
    });
    expect(row.scheduledTimezone).toBe('America/New_York');
    expect(row.scheduledAt!.toISOString()).toMatch(/Z$/);
  });

  it('rejects rescheduling non-SCHEDULED sessions', async () => {
    const ready = await makeReadySession();
    const r1 = await reschedule(token, ready, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' });
    expect(r1.status).toBe(400);
    expect(r1.body.code).toBe('RESCHEDULE_NOT_ALLOWED');
    const started = await makeReadySession();
    expect((await start(token, started)).status).toBe(200);
    const r2 = await reschedule(token, started, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' });
    expect(r2.status).toBe(400);
  });

  it('reschedules a SCHEDULED session without touching content', async () => {
    const sid = await makeReadySession();
    const first = await schedule(token, sid, { scheduledAtLocal: futureLocal(120), timeZone: 'UTC' });
    expect(first.status).toBe(200);
    const before = await prisma.interviewQuestion.findMany({ where: { sessionId: sid }, orderBy: { order: 'asc' } });
    const second = await reschedule(token, sid, { scheduledAtLocal: futureLocal(200, 'Europe/London'), timeZone: 'Europe/London' });
    expect(second.status).toBe(200);
    expect(second.body.data.session.scheduledTimezone).toBe('Europe/London');
    expect(new Date(second.body.data.session.scheduledAt).getTime()).not.toBe(
      new Date(first.body.data.session.scheduledAt).getTime(),
    );
    const after = await prisma.interviewQuestion.findMany({ where: { sessionId: sid }, orderBy: { order: 'asc' } });
    expect(after.map((q) => q.id)).toEqual(before.map((q) => q.id));
    const row = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } });
    expect(row.status).toBe('SCHEDULED');
  });

  it('rejects early start with INTERVIEW_NOT_DUE, allows due and late starts', async () => {
    const sid = await makeReadySession();
    expect((await schedule(token, sid, { scheduledAtLocal: futureLocal(120), timeZone: 'UTC' })).status).toBe(200);
    const early = await start(token, sid);
    expect(early.status).toBe(400);
    expect(early.body.code).toBe('INTERVIEW_NOT_DUE');
    // Simulate the due time passing (server reads DB state, not client clocks).
    await prisma.interviewSession.update({
      where: { id: sid },
      data: { scheduledAt: new Date(Date.now() - 60000) },
    });
    const due = await start(token, sid);
    expect(due.status).toBe(200);
    const row = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } });
    expect(row.status).toBe('IN_PROGRESS');
    // Repeated start stays idempotent.
    expect((await start(token, sid)).status).toBe(200);
  });

  it('late start works for long-past scheduled sessions', async () => {
    const sid = await makeReadySession();
    expect((await schedule(token, sid, { scheduledAtLocal: futureLocal(120), timeZone: 'UTC' })).status).toBe(200);
    await prisma.interviewSession.update({
      where: { id: sid },
      data: { scheduledAt: new Date(Date.now() - 24 * 3600 * 1000) },
    });
    const res = await start(token, sid);
    expect(res.status).toBe(200);
    expect((await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } })).status).toBe('IN_PROGRESS');
  });

  it('rejects scheduling/rescheduling/starting another user’s session', async () => {
    const sid = await makeReadySession();
    expect((await schedule(strangerToken, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' })).status).toBe(403);
    expect((await schedule(token, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' })).status).toBe(200);
    expect((await reschedule(strangerToken, sid, { scheduledAtLocal: futureLocal(90), timeZone: 'UTC' })).status).toBe(403);
    expect((await start(strangerToken, sid)).status).toBe(403);
    expect((await reschedule(token, sid, { scheduledAtLocal: futureLocal(90), timeZone: 'UTC' })).status).toBe(200);
  });

  it('rejects scheduling terminal sessions', async () => {
    const sid = await makeReadySession();
    await prisma.interviewSession.update({ where: { id: sid }, data: { status: 'COMPLETED' } });
    const res = await schedule(token, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('SCHEDULE_NOT_ALLOWED');
    await prisma.interviewSession.update({ where: { id: sid }, data: { status: 'CANCELLED' } });
    const res2 = await schedule(token, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' });
    expect(res2.status).toBe(400);
  });

  it('concurrent duplicate schedules converge on one SCHEDULED row', async () => {
    const sid = await makeReadySession();
    const results = await Promise.all([
      schedule(token, sid, { scheduledAtLocal: futureLocal(60), timeZone: 'UTC' }),
      schedule(token, sid, { scheduledAtLocal: futureLocal(90), timeZone: 'UTC' }),
    ]);
    for (const r of results) expect([200, 400]).toContain(r.status);
    const row = await prisma.interviewSession.findUniqueOrThrow({ where: { id: sid } });
    expect(row.status).toBe('SCHEDULED');
    expect(row.scheduledAt).not.toBeNull();
  });
});
