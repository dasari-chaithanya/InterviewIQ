import { randomUUID } from 'crypto';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { voiceTurnService } from '../../src/modules/voice-turn/voice-turn.service';
import { TTSUnavailableError } from '../../src/lib/tts/tts.errors';
import { TTSDisabledError } from '../../src/lib/tts/tts.errors';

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
    async transcribe() {
      return { text, durationSeconds };
    },
  };
}

function stubGenerate() {
  return async () => ({
    candidateTranscript: 'ignored by service',
    responseText: 'Thanks, moving on.',
    action: 'CONTINUE',
    nextQuestionId: null,
  });
}

function stubTtsSuccess(calls: { text: string }[] = []) {
  return {
    name: 'tts-stub',
    async synthesize(options: { text: string }) {
      calls.push({ text: options.text });
      return {
        audio: Buffer.from('RIFF-FAKE-WAV-BYTES'),
        mimeType: 'audio/wav',
        voice: 'stub-voice',
        sampleRate: 22050,
        chars: options.text.length,
      };
    },
  };
}

function stubTtsFailure(error: Error) {
  return {
    name: 'tts-failing-stub',
    async synthesize() {
      throw error;
    },
  };
}

/**
 * Phase 3D: TTS is best-effort and never blocks persistence.
 * Fixtures use unique prefixes and are fully cleaned.
 */
describe('Voice turn TTS integration (Phase 3D)', () => {
  const user = {
    email: `voice-tts-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'VoiceTts',
    lastName: 'Tester',
  };

  let token = '';
  let userId = '';
  let sessionId = '';
  let questionId = '';
  const sessionIds: string[] = [];

  async function makeSession(): Promise<string> {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Voice TTS session ${TS}`,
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
          title: `Voice TTS question ${TS}`,
          description: 'Explain event delegation.',
          difficulty: 'MEDIUM',
          expectedDurationSeconds: 120,
        },
      ],
    });
    await prisma.interviewSession.update({ where: { id }, data: { status: 'IN_PROGRESS' } });
    return id;
  }

  const postTurn = (sid: string, fields: Record<string, string> = {}) => {
    const req = request(app).post(`/api/v1/interviews/${sid}/voice/turn`);
    req.set('Authorization', `Bearer ${token}`);
    req.attach('audio', AUDIO(), { filename: 'turn.wav', contentType: 'audio/wav' });
    for (const [key, value] of Object.entries(fields)) req.field(key, value);
    return req;
  };

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
    sessionId = await makeSession();
    const q = await prisma.interviewQuestion.findFirstOrThrow({ where: { sessionId } });
    questionId = q.id;
  }, 120000);

  afterAll(async () => {
    voiceTurnService.configureForTests({
      stt: undefined as never,
      generate: undefined as never,
      tts: undefined as never,
    });
    if (sessionIds.length > 0) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('attaches server audio on success and still persists the turn', async () => {
    const calls: { text: string }[] = [];
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: stubGenerate() as never,
      tts: stubTtsSuccess(calls) as never,
    });
    const turnId = randomUUID();
    const res = await postTurn(sessionId, { turnId });
    expect(res.status).toBe(201);
    expect(res.body.data.tts).toMatchObject({ available: true, code: null });
    expect(res.body.data.audio).toMatchObject({ mimeType: 'audio/wav', voice: 'stub-voice' });
    expect(typeof res.body.data.audio.base64).toBe('string');
    expect(res.body.data.audio.base64.length).toBeGreaterThan(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.text).toBe('Thanks, moving on.');
    const turn = await prisma.voiceTurn.findUniqueOrThrow({
      where: { sessionId_turnId: { sessionId, turnId } },
    });
    expect(turn.responseText).toBe('Thanks, moving on.');
  });

  it('persists the turn when TTS fails, with unavailable metadata (text fallback)', async () => {
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: stubGenerate() as never,
      tts: stubTtsFailure(new TTSUnavailableError('sidecar down')) as never,
    });
    const turnId = randomUUID();
    const res = await postTurn(sessionId, { turnId });
    expect(res.status).toBe(201);
    expect(res.body.data.audio).toBeNull();
    expect(res.body.data.tts).toMatchObject({ available: false, code: 'TTS_UNAVAILABLE' });
    expect(res.body.data.responseText).toBe('Thanks, moving on.');
    const turn = await prisma.voiceTurn.findUniqueOrThrow({
      where: { sessionId_turnId: { sessionId, turnId } },
    });
    expect(turn.transcript).toBe('stubbed transcript');
  });

  it('treats the disabled provider as unavailable, never as an error', async () => {
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: stubGenerate() as never,
      tts: stubTtsFailure(new TTSDisabledError()) as never,
    });
    const turnId = randomUUID();
    const res = await postTurn(sessionId, { turnId });
    expect(res.status).toBe(201);
    expect(res.body.data.audio).toBeNull();
    expect(res.body.data.tts).toMatchObject({ available: false, code: 'TTS_DISABLED' });
  });

  it('replay does not create duplicate VoiceTurn records', async () => {
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: stubGenerate() as never,
      tts: stubTtsSuccess() as never,
    });
    const turnId = randomUUID();
    const first = await postTurn(sessionId, { turnId });
    expect(first.status).toBe(201);
    const second = await postTurn(sessionId, { turnId });
    expect(second.status).toBe(200);
    expect(second.body.data.replay).toBe(true);
    expect(second.body.data.turnId).toBe(turnId);
    const count = await prisma.voiceTurn.count({ where: { sessionId, turnId } });
    expect(count).toBe(1);
    expect(questionId).toBeDefined();
  });
});
