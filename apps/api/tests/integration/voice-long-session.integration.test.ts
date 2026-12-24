import { randomUUID } from 'crypto';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { voiceTurnService } from '../../src/modules/voice-turn/voice-turn.service';

const TS = Date.now().toString().slice(-6);

function sineWav(): Buffer {
  const sampleRate = 16000;
  const samples = new Int16Array(sampleRate);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.round(8000 * Math.sin((2 * Math.PI * 440 * i) / sampleRate));
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(samples.byteLength, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}

const stubDeps = () => ({
  stt: { name: 'stub', async transcribe() { return { text: 'stubbed', durationSeconds: 1 }; } } as never,
  generate: (async () => ({ responseText: 'ok', action: 'CONTINUE', followUp: false })) as never,
});

/**
 * Phase 6 long-session: several turns, refresh rotation mid-session, replay
 * and concurrency stay idempotent, answers never duplicate.
 */
describe('Voice long session (Phase 6)', () => {
  const user = {
    email: `voice-long-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Long',
    lastName: 'Session',
  };

  let token = '';
  let userId = '';
  let refreshCookie = '';
  let sessionId = '';
  const sessionIds: string[] = [];

  const postTurn = (tok: string, sid: string, turnId: string) => {
    const req = request(app).post(`/api/v1/interviews/${sid}/voice/turn`);
    req.set('Authorization', `Bearer ${tok}`);
    req.attach('audio', sineWav(), { filename: 'turn.wav', contentType: 'audio/wav' });
    req.field('turnId', turnId);
    return req;
  };

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
    const cookies = res.headers['set-cookie'] as unknown as string[] | string;
    refreshCookie = (Array.isArray(cookies) ? cookies.find((c: string) => c.startsWith('refreshToken=')) : cookies)!;

    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Long session ${TS}`, role: 'Backend Engineer', company: 'Acme',
        difficulty: 'MEDIUM', durationMinutes: 30, questionCount: 1, interviewType: 'TECHNICAL',
      });
    sessionId = created.body.data.session.id as string;
    sessionIds.push(sessionId);
    await prisma.interviewQuestion.createMany({
      data: [{
        sessionId, order: 1, type: 'Technical', title: `Long Q ${TS}`,
        description: 'Desc.', difficulty: 'MEDIUM', expectedDurationSeconds: 60,
      }],
    });
    await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'IN_PROGRESS' } });
    voiceTurnService.configureForTests(stubDeps());
  }, 120000);

  afterAll(async () => {
    voiceTurnService.configureForTests({ stt: undefined as never, generate: undefined as never, tts: undefined as never });
    if (sessionIds.length > 0) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('survives refresh rotation mid-session without losing idempotency', async () => {
    const t1 = randomUUID();
    expect((await postTurn(token, sessionId, t1)).status).toBe(201);
    const t2 = randomUUID();
    expect((await postTurn(token, sessionId, t2)).status).toBe(201);

    // Rotate tokens mid-session (simulates long interview past access TTL).
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', [refreshCookie]);
    expect(refreshed.status).toBe(200);
    const newToken = refreshed.body.data.accessToken as string;
    expect(newToken).not.toBe(token);

    // Old token still valid until expiry; new token works for turns.
    const t3 = randomUUID();
    const r3 = await postTurn(newToken, sessionId, t3);
    expect(r3.status).toBe(201);

    // Replay of the first turn under the new token: single row, 200.
    const replay = await postTurn(newToken, sessionId, t1);
    expect(replay.status).toBe(200);
    expect(replay.body.data.replay).toBe(true);
    expect(await prisma.voiceTurn.count({ where: { sessionId } })).toBe(3);

    // Concurrent duplicates under the new token: still one row.
    const t4 = randomUUID();
    const results = await Promise.all([
      postTurn(newToken, sessionId, t4),
      postTurn(newToken, sessionId, t4),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId: t4 } })).toBe(1);

    // Exactly one answer row for the single question (upsert, never dup).
    const answers = await prisma.interviewAnswer.findMany({ where: { sessionId } });
    expect(answers).toHaveLength(1);
  }, 60000);

  it('rejects turns after the session ends', async () => {
    await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'COMPLETED' } });
    const res = await postTurn(token, sessionId, randomUUID());
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SESSION_STATE');
  });
});
