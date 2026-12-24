import { randomUUID } from 'crypto';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { voiceTurnService } from '../../src/modules/voice-turn/voice-turn.service';
import {
  STTModelNotFoundError,
  STTTimeoutError,
  STTUnavailableError,
} from '../../src/lib/stt/stt.errors';
import { OllamaUnavailableError } from '../../src/lib/ai/ai.errors';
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

function stubStt(text = 'stubbed transcript', durationSeconds = 2) {
  return {
    name: 'stub',
    calls: [] as { mimeType: string; length: number }[],
    async transcribe(options: { audio: Buffer; mimeType: string }) {
      this.calls.push({ mimeType: options.mimeType, length: options.audio.length });
      return { text, durationSeconds };
    },
  };
}

function stubGenerate(captured: { context?: unknown } = {}, output?: Record<string, unknown>) {
  return async (context: Record<string, unknown>) => {
    captured.context = context;
    return {
      candidateTranscript: 'ignored by service',
      responseText: 'Thanks, moving on.',
      action: 'CONTINUE',
      nextQuestionId: null,
      ...output,
    };
  };
}

/**
 * Phase 3B voice-turn tests with stubbed STT/LLM (never requires the
 * sidecar or Ollama). Fixtures use unique prefixes and are fully cleaned.
 */
describe('Voice turn orchestration (Phase 3B)', () => {
  const user = {
    email: `voice-user-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Voice',
    lastName: 'Tester',
  };
  const stranger = {
    email: `voice-stranger-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Stranger',
    lastName: 'Tester',
  };

  let token = '';
  let userId = '';
  let strangerToken = '';
  let strangerId = '';
  let sessionId = '';
  let questionId = '';
  const sessionIds: string[] = [];

  async function makeSession(status = 'IN_PROGRESS'): Promise<string> {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Voice turn session ${TS}`,
        role: 'Backend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 1,
        interviewType: 'TECHNICAL',
      });
    expect(create.status).toBe(201);
    const id = create.body.data.session.id as string;
    sessionIds.push(id);
    await prisma.interviewQuestion.createMany({
      data: [
        {
          sessionId: id,
          order: 1,
          type: 'Technical',
          title: `Voice turn question ${TS}`,
          description: 'Explain event delegation.',
          difficulty: 'MEDIUM',
          expectedDurationSeconds: 120,
        },
      ],
    });
    if (status !== 'DRAFT') {
      await prisma.interviewSession.update({ where: { id }, data: { status: status as never } });
    }
    return id;
  }

  const postTurn = (tok: string | null, sid: string, fields: Record<string, string> = {}, attach = true) => {
    const req = request(app).post(`/api/v1/interviews/${sid}/voice/turn`);
    if (tok) req.set('Authorization', `Bearer ${tok}`);
    if (attach) req.attach('audio', AUDIO(), { filename: 'turn.wav', contentType: 'audio/wav' });
    for (const [key, value] of Object.entries(fields)) req.field(key, value);
    return req;
  };

  beforeAll(async () => {
    const resA = await request(app).post('/api/v1/auth/register').send(user);
    token = resA.body.data.accessToken;
    userId = resA.body.data.user.id;
    const resB = await request(app).post('/api/v1/auth/register').send(stranger);
    strangerToken = resB.body.data.accessToken;
    strangerId = resB.body.data.user.id;

    const created = await makeSession();
    sessionId = created;
    const q = await prisma.interviewQuestion.findFirstOrThrow({ where: { sessionId } });
    questionId = q.id;

    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: stubGenerate() as never,
    });
  }, 120000);

  afterAll(async () => {
    voiceTurnService.configureForTests({ stt: undefined as never, generate: undefined as never });
    if (sessionIds.length > 0) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [userId, strangerId] } } });
    await prisma.$disconnect();
  });

  it('processes a successful voice turn end to end', async () => {
    const turnId = randomUUID();
    const res = await postTurn(token, sessionId, { turnId });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('success');
    expect(res.body.data).toMatchObject({
      turnId,
      replay: false,
      questionId,
      questionOrder: 1,
      transcript: 'stubbed transcript',
      responseText: 'Thanks, moving on.',
      action: 'CONTINUE',
      nextQuestionId: null,
    });

    const turn = await prisma.voiceTurn.findUniqueOrThrow({
      where: { sessionId_turnId: { sessionId, turnId } },
    });
    expect(turn.transcript).toBe('stubbed transcript');
    const answer = await prisma.interviewAnswer.findUniqueOrThrow({
      where: { sessionId_questionId: { sessionId, questionId } },
    });
    expect(answer.answer).toBe('stubbed transcript');
    expect(answer.durationSeconds).toBe(2);
  });

  it('invokes STT with raw audio and Ollama with minimal context', async () => {
    const stt = stubStt('context probe');
    const captured: { context?: unknown } = {};
    voiceTurnService.configureForTests({ stt: stt as never, generate: stubGenerate(captured) as never });
    const res = await postTurn(token, sessionId, { turnId: randomUUID() });
    expect(res.status).toBe(201);
    expect(stt.calls).toHaveLength(1);
    expect(stt.calls[0]!.mimeType).toContain('audio/');
    expect(stt.calls[0]!.length).toBeGreaterThan(0);
    const context = captured.context as Record<string, unknown>;
    expect(context['questionTitle']).toBeDefined();
    expect(JSON.stringify(context)).not.toContain('expectedAnswer');
    expect(JSON.stringify(context)).not.toContain('rubric');
    voiceTurnService.configureForTests({ stt: stubStt() as never, generate: stubGenerate() as never });
  });

  it('candidate-safe DTO exposes no protected data', async () => {
    const res = await postTurn(token, sessionId, { turnId: randomUUID() });
    expect(res.status).toBe(201);
    const raw = JSON.stringify(res.body);
    for (const leaked of ['expectedAnswer', 'rubric', 'correctOption', 'createdById', 'systemPrompt', 'system:']) {
      expect(raw).not.toContain(leaked);
    }
    expect(Object.keys(res.body.data).sort()).toEqual(
      // Phase 3D adds candidate-safe `audio` (server TTS bytes) + `tts` status.
      // Phase 4A adds candidate-safe `followUp` + `followUpAsked` flags.
      ['action', 'audio', 'followUp', 'followUpAsked', 'nextQuestionId', 'questionId', 'questionOrder', 'replay', 'responseText', 'transcript', 'tts', 'turnId'].sort(),
    );
  });

  it('rejects unauthenticated requests with 401', async () => {
    expect((await postTurn(null, sessionId, { turnId: randomUUID() })).status).toBe(401);
  });

  it('rejects foreign sessions with 403', async () => {
    expect((await postTurn(strangerToken, sessionId, { turnId: randomUUID() })).status).toBe(403);
  });

  it('rejects non-active sessions with 400', async () => {
    const draftId = await makeSession('DRAFT');
    const res = await postTurn(token, draftId, { turnId: randomUUID() });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_SESSION_STATE');
  });

  it('rejects missing audio and malformed turnId', async () => {
    expect((await postTurn(token, sessionId, { turnId: randomUUID() }, false)).status).toBe(400);
    expect((await postTurn(token, sessionId, { turnId: 'not-a-uuid' })).status).toBe(400);
  });

  it('propagates STT failures without writing rows', async () => {
    for (const [name, error] of [
      ['unavailable', new STTUnavailableError('down')],
      ['timeout', new STTTimeoutError(1)],
      ['model', new STTModelNotFoundError('ghost')],
    ] as const) {
      expect(name).toMatch(/unavailable|timeout|model/);
      voiceTurnService.configureForTests({
        stt: { name: 'stub', transcribe: async () => { throw error; } } as never,
        generate: stubGenerate() as never,
      });
      const turnId = randomUUID();
      const res = await postTurn(token, sessionId, { turnId });
      expect([503, 504, 404]).toContain(res.status);
      expect(
        await prisma.voiceTurn.count({ where: { sessionId, turnId } }),
      ).toBe(0);
    }
    voiceTurnService.configureForTests({ stt: stubStt() as never, generate: stubGenerate() as never });
  });

  it('propagates Ollama failures without writing rows', async () => {
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: (async () => { throw new OllamaUnavailableError('down'); }) as never,
    });
    const turnId = randomUUID();
    const res = await postTurn(token, sessionId, { turnId });
    expect(res.status).toBe(503);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId } })).toBe(0);
    voiceTurnService.configureForTests({ stt: stubStt() as never, generate: stubGenerate() as never });
  });

  it('maps malformed model output to a controlled error', async () => {
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: (async () => ({ nonsense: true })) as never,
    });
    const res = await postTurn(token, sessionId, { turnId: randomUUID() });
    expect([400, 502]).toContain(res.status);
    voiceTurnService.configureForTests({ stt: stubStt() as never, generate: stubGenerate() as never });
  });

  it('replays duplicate turnIds without new rows', async () => {
    const turnId = randomUUID();
    const first = await postTurn(token, sessionId, { turnId });
    expect(first.status).toBe(201);
    const second = await postTurn(token, sessionId, { turnId });
    expect(second.status).toBe(200);
    expect(second.body.data.replay).toBe(true);
    expect(second.body.data.transcript).toBe(first.body.data.transcript);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId } })).toBe(1);
  });

  it('resolves concurrent duplicates to one persisted turn', async () => {
    const turnId = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => postTurn(token, sessionId, { turnId })),
    );
    const statuses = results.map((r) => r.status).sort((a, b) => a - b);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 200)).toHaveLength(4);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId } })).toBe(1);
    const answers = await prisma.interviewAnswer.findMany({ where: { sessionId, questionId } });
    expect(answers).toHaveLength(1);
  });

  it('leaves legacy text flow untouched', async () => {
    const res = await request(app)
      .post(`/api/v1/interviews/${sessionId}/questions/${questionId}/answer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ answer: 'typed answer', answerFormat: 'TEXT', durationSeconds: 5 });
    expect(res.status).toBe(200);
    const answer = await prisma.interviewAnswer.findUniqueOrThrow({
      where: { sessionId_questionId: { sessionId, questionId } },
    });
    expect(answer.answer).toBe('typed answer');
  });
});
