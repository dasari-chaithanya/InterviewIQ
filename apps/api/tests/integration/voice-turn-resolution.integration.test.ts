import { randomUUID } from 'crypto';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { voiceTurnService } from '../../src/modules/voice-turn/voice-turn.service';
import { ExternalProviderError } from '../../src/lib/ai/retry.policy';

const TS = Date.now().toString().slice(-6);

function sineWav(seconds = 1): Buffer {
  const sampleRate = 16000;
  const samples = new Int16Array(sampleRate * seconds);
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

const AUDIO = () => sineWav();

function stubStt() {
  return {
    name: 'stub',
    async transcribe() {
      return { text: 'stubbed transcript', durationSeconds: 1 };
    },
  };
}

function stubGenerate(output: Record<string, unknown> = {}) {
  return async () => ({
    responseText: 'Thanks, moving on.',
    action: 'CONTINUE',
    ...output,
  });
}

/**
 * Phase 3E: the backend owns question ordering, IDs, and lifecycle.
 * The model supplies language only. Fixtures fully cleaned.
 */
describe('Voice-turn deterministic resolution (Phase 3E)', () => {
  const user = {
    email: `voice-res-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'VoiceRes',
    lastName: 'Tester',
  };

  let token = '';
  let userId = '';
  let refreshCookie = '';
  let sessionId = '';
  let q1 = '';
  let q2 = '';
  const sessionIds: string[] = [];

  async function makeSession(): Promise<string> {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Voice resolution session ${TS}`,
        role: 'Backend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 2,
        interviewType: 'TECHNICAL',
      });
    expect(create.status).toBe(201);
    const id = create.body.data.session.id as string;
    sessionIds.push(id);
    await prisma.interviewQuestion.createMany({
      data: [
        { sessionId: id, order: 1, type: 'Technical', title: `Res Q1 ${TS}`, description: 'First.', difficulty: 'MEDIUM', expectedDurationSeconds: 60 },
        { sessionId: id, order: 2, type: 'Technical', title: `Res Q2 ${TS}`, description: 'Second.', difficulty: 'MEDIUM', expectedDurationSeconds: 60 },
      ],
    });
    await prisma.interviewSession.update({ where: { id }, data: { status: 'IN_PROGRESS', currentQuestionIndex: 0 } });
    return id;
  }

  const postTurn = (tok: string | null, sid: string, turnId: string) => {
    const req = request(app).post(`/api/v1/interviews/${sid}/voice/turn`);
    if (tok) req.set('Authorization', `Bearer ${tok}`);
    req.attach('audio', AUDIO(), { filename: 'turn.wav', contentType: 'audio/wav' });
    req.field('turnId', turnId);
    return req;
  };

  const setIndex = (index: number) =>
    prisma.interviewSession.update({ where: { id: sessionId }, data: { currentQuestionIndex: index } });

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
    const cookies = res.headers['set-cookie'] as unknown as string[] | string;
    const found = Array.isArray(cookies) ? cookies.find((c: string) => c.startsWith('refreshToken=')) : cookies;
    refreshCookie = found!;
    sessionId = await makeSession();
    const questions = await prisma.interviewQuestion.findMany({ where: { sessionId }, orderBy: { order: 'asc' } });
    q1 = questions[0]!.id;
    q2 = questions[1]!.id;
    voiceTurnService.configureForTests({ stt: stubStt() as never, generate: stubGenerate() as never });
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

  it('resolves first question CONTINUE to the second question ID', async () => {
    await setIndex(0);
    const res = await postTurn(token, sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.questionId).toBe(q1);
    expect(res.body.data.action).toBe('CONTINUE');
    expect(res.body.data.nextQuestionId).toBe(q2);
  });

  it('resolves final question CONTINUE to null (no advance past the end)', async () => {
    await setIndex(1);
    const res = await postTurn(token, sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.questionId).toBe(q2);
    expect(res.body.data.nextQuestionId).toBeNull();
  });

  it('resolves END action to null nextQuestionId', async () => {
    await setIndex(0);
    voiceTurnService.configureForTests({ generate: stubGenerate({ action: 'END', responseText: 'Wrapping up.' }) as never });
    const res = await postTurn(token, sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.action).toBe('END');
    expect(res.body.data.nextQuestionId).toBeNull();
    voiceTurnService.configureForTests({ generate: stubGenerate() as never });
  });

  it('never trusts a model-supplied question ID', async () => {
    await setIndex(0);
    voiceTurnService.configureForTests({
      generate: stubGenerate({ nextQuestionId: '00000000-0000-4000-8000-000000000099' }) as never,
    });
    const res = await postTurn(token, sessionId, randomUUID());
    expect(res.status).toBe(201);
    // Foreign ID ignored; deterministic resolution wins.
    expect(res.body.data.nextQuestionId).toBe(q2);
    voiceTurnService.configureForTests({ generate: stubGenerate() as never });
  });

  it('malformed model output fails atomically with zero persisted turns', async () => {
    await setIndex(0);
    voiceTurnService.configureForTests({ generate: (async () => ({ garbage: true })) as never });
    const turnId = randomUUID();
    const res = await postTurn(token, sessionId, turnId);
    expect(res.status).toBe(502);
    const count = await prisma.voiceTurn.count({ where: { sessionId, turnId } });
    expect(count).toBe(0);
    voiceTurnService.configureForTests({ generate: stubGenerate() as never });
  });

  it('provider errors fail atomically with zero persisted turns', async () => {
    await setIndex(0);
    voiceTurnService.configureForTests({
      generate: (async () => {
        throw new ExternalProviderError('boom');
      }) as never,
    });
    const turnId = randomUUID();
    const res = await postTurn(token, sessionId, turnId);
    expect(res.status).toBe(502);
    const count = await prisma.voiceTurn.count({ where: { sessionId, turnId } });
    expect(count).toBe(0);
    voiceTurnService.configureForTests({ generate: stubGenerate() as never });
  });

  it('concurrent duplicate submissions persist exactly one turn', async () => {
    await setIndex(0);
    const turnId = randomUUID();
    const results = await Promise.all([
      postTurn(token, sessionId, turnId),
      postTurn(token, sessionId, turnId),
      postTurn(token, sessionId, turnId),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 200, 201]);
    const count = await prisma.voiceTurn.count({ where: { sessionId, turnId } });
    expect(count).toBe(1);
  });

  it('refreshed access token keeps voice turns working (long sessions)', async () => {
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', [refreshCookie]);
    expect(refreshed.status).toBe(200);
    const newToken = refreshed.body.data.accessToken as string;
    expect(typeof newToken).toBe('string');
    await setIndex(0);
    const res = await postTurn(newToken, sessionId, randomUUID());
    expect(res.status).toBe(201);
  });

  it('tampered access tokens stay rejected on voice turns', async () => {
    const res = await postTurn(`${token}tampered`, sessionId, randomUUID());
    expect(res.status).toBe(401);
  });
});
