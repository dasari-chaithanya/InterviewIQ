import { randomUUID } from 'crypto';
import axios from 'axios';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';

/**
 * Gated LIVE test (Phase 3E): full local voice loop with real services.
 *
 *   LIVE_VOICE_LOOP=1 npx jest tests/integration/voice-loop-live.integration.test.ts
 *
 * Requires: STT sidecar (:8001) + TTS sidecar (:8002) + Ollama
 * qwen2.5:3b-instruct. Candidate audio is itself synthesized by the LIVE
 * Piper sidecar (real speech, no fixtures), then transcribed by the real
 * faster-whisper sidecar. Fails loudly when opted in but services are down.
 */
const LIVE = process.env.LIVE_VOICE_LOOP === '1';
const STT_URL = 'http://localhost:8001';
const TTS_URL = (process.env.TTS_BASE_URL || 'http://localhost:8002').replace(/\/$/, '');
const TS = Date.now().toString().slice(-6);

async function synthesizeCandidate(text: string): Promise<Buffer> {
  const res = await axios.post(`${TTS_URL}/synthesize`, { text }, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 120000,
    responseType: 'arraybuffer',
    validateStatus: () => true,
  });
  if (res.status !== 200) {
    throw new Error(`candidate audio synthesis failed with HTTP ${res.status}`);
  }
  return Buffer.from(res.data as ArrayBuffer);
}

(LIVE ? describe : describe.skip)('Live local voice loop (Phase 3E)', () => {
  const user = {
    email: `voice-loop-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Loop',
    lastName: 'Live',
  };

  let token = '';
  let userId = '';
  let sessionId = '';
  const turnIds: string[] = [];

  beforeAll(async () => {
    for (const [name, url] of [['STT', `${STT_URL}/health`], ['TTS', `${TTS_URL}/health`]] as const) {
      const health = await axios.get(url, { timeout: 10000 }).catch(() => null);
      if (!health || health.status !== 200) {
        throw new Error(`LIVE_VOICE_LOOP=1 but the ${name} sidecar is not healthy at ${url}`);
      }
    }
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;

    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Live voice loop ${TS}`,
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        questionSource: 'QUESTION_BANK',
        voiceMode: 'Voice',
      });
    sessionId = created.body.data.session.id;
    await request(app)
      .post(`/api/v1/interviews/${sessionId}/select-from-bank`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
  }, 180000);

  afterAll(async () => {
    if (sessionId) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId } });
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
  });

  async function liveTurn(audio: Buffer) {
    const turnId = randomUUID();
    const res = await request(app)
      .post(`/api/v1/interviews/${sessionId}/voice/turn`)
      .set('Authorization', `Bearer ${token}`)
      .attach('audio', audio, { filename: 'turn.wav', contentType: 'audio/wav' })
      .field('turnId', turnId);
    return { turnId, res };
  }

  it('completes 3 consecutive live turns with persisted audio', async () => {
    const audioA = await synthesizeCandidate(
      'The event loop processes synchronous code first, then microtasks like promises.',
    );
    const audioB = await synthesizeCandidate(
      'Rest APIs expose resources over HTTP verbs, using status codes and JSON.',
    );
    const audios = [audioA, audioB, audioA];
    for (let i = 0; i < audios.length; i++) {
      const { turnId, res } = await liveTurn(audios[i]!);
      expect(res.status).toBe(201);
      expect(res.body.data.transcript.length).toBeGreaterThan(5);
      expect(res.body.data.responseText.length).toBeGreaterThan(0);
      expect(res.body.data.audio).toMatchObject({ mimeType: 'audio/wav' });
      expect(res.body.data.tts).toMatchObject({ available: true });
      expect(res.body.data.nextQuestionId).toEqual(expect.any(String));
      turnIds.push(turnId);
    }
    const rows = await prisma.voiceTurn.count({ where: { sessionId } });
    expect(rows).toBe(3);
  }, 600000);

  it('replays without duplicating persisted turns', async () => {
    const audio = await synthesizeCandidate('Replay check.');
    const res = await request(app)
      .post(`/api/v1/interviews/${sessionId}/voice/turn`)
      .set('Authorization', `Bearer ${token}`)
      .attach('audio', audio, { filename: 'turn.wav', contentType: 'audio/wav' })
      .field('turnId', turnIds[0]!);
    expect(res.status).toBe(200);
    expect(res.body.data.replay).toBe(true);
    const rows = await prisma.voiceTurn.count({ where: { sessionId } });
    expect(rows).toBe(3);
  }, 300000);
});
