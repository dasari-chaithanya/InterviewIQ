import { randomUUID } from 'crypto';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';

const LIVE = process.env.LIVE_VOICE_TURN === '1';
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

(LIVE ? describe : describe.skip)('Live voice turn (Phase 3B)', () => {
  const user = {
    email: `voice-live-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Live',
    lastName: 'Voice',
  };

  let token = '';
  let userId = '';
  let sessionId = '';

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;

    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Live voice turn ${TS}`,
        role: 'Backend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 15,
        questionCount: 1,
        interviewType: 'TECHNICAL',
      });
    sessionId = created.body.data.session.id;
    await prisma.interviewQuestion.createMany({
      data: [
        {
          sessionId,
          order: 1,
          type: 'Technical',
          title: 'Explain what a REST API is.',
          description: 'Describe resources, methods, and status codes.',
          difficulty: 'MEDIUM',
          expectedDurationSeconds: 120,
        },
      ],
    });
    await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'IN_PROGRESS' } });
  }, 120000);

  afterAll(async () => {
    if (sessionId) {
      await prisma.voiceTurn.deleteMany({ where: { sessionId } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId } });
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('completes a real STT + Ollama voice turn', async () => {
    const res = await request(app)
      .post(`/api/v1/interviews/${sessionId}/voice/turn`)
      .set('Authorization', `Bearer ${token}`)
      .attach('audio', sineWav(), { filename: 'turn.wav', contentType: 'audio/wav' })
      .field('turnId', randomUUID());
    expect(res.status).toBe(201);
    expect(typeof res.body.data.transcript).toBe('string');
    expect(res.body.data.responseText.length).toBeGreaterThan(0);
    expect(['CONTINUE', 'END']).toContain(res.body.data.action);
  }, 300000);
});
