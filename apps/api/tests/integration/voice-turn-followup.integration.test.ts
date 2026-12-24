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
    followUp: false,
    ...output,
  });
}

type Metadata = Record<string, unknown>;
async function answerMetadata(sessionId: string, questionId: string): Promise<Metadata> {
  const answer = await prisma.interviewAnswer.findUniqueOrThrow({
    where: { sessionId_questionId: { sessionId, questionId } },
  });
  return (answer.metadata ?? {}) as Metadata;
}

/**
 * Phase 4A adaptive follow-ups: one bounded follow-up per question, backend
 * owns ordering/IDs, no schema change. Fixtures fully cleaned.
 */
describe('Voice-turn adaptive follow-ups (Phase 4A)', () => {
  const user = {
    email: `voice-fu-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'VoiceFu',
    lastName: 'Tester',
  };

  let token = '';
  let userId = '';
  let sessionId = '';
  let q1 = '';
  let q2 = '';
  const sessionIds: string[] = [];

  async function makeSession(): Promise<string> {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Voice follow-up session ${TS}`,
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
        { sessionId: id, order: 1, type: 'Technical', title: `Fu Q1 ${TS}`, description: 'First.', difficulty: 'MEDIUM', expectedDurationSeconds: 60 },
        { sessionId: id, order: 2, type: 'Technical', title: `Fu Q2 ${TS}`, description: 'Second.', difficulty: 'MEDIUM', expectedDurationSeconds: 60 },
      ],
    });
    await prisma.interviewSession.update({ where: { id }, data: { status: 'IN_PROGRESS', currentQuestionIndex: 0 } });
    return id;
  }

  const postTurn = (sid: string, turnId: string) => {
    const req = request(app).post(`/api/v1/interviews/${sid}/voice/turn`);
    req.set('Authorization', `Bearer ${token}`);
    req.attach('audio', AUDIO(), { filename: 'turn.wav', contentType: 'audio/wav' });
    req.field('turnId', turnId);
    return req;
  };

  const configure = (output: Record<string, unknown> = {}) =>
    voiceTurnService.configureForTests({ stt: stubStt() as never, generate: stubGenerate(output) as never });

  /** Fresh Q1 answer state so each scenario starts without pending follow-ups. */
  const resetAnswerState = async () => {
    await prisma.voiceTurn.deleteMany({ where: { sessionId } });
    await prisma.interviewAnswer.deleteMany({ where: { sessionId } });
  };

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
    sessionId = await makeSession();
    const questions = await prisma.interviewQuestion.findMany({ where: { sessionId }, orderBy: { order: 'asc' } });
    q1 = questions[0]!.id;
    q2 = questions[1]!.id;
    configure();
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

  it('A. strong answer asks no follow-up and resolves next deterministically', async () => {
    configure({ followUp: false });
    const res = await postTurn(sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ followUp: false, followUpAsked: false, nextQuestionId: q2 });
    const meta = await answerMetadata(sessionId, q1);
    expect(meta['followUpRequested']).toBe(false);
    expect(meta['followUps']).toEqual([]);
  });

  it('B. weak answer asks exactly one contextual follow-up', async () => {
    await resetAnswerState();
    configure({ followUp: true, responseText: 'Which concept was missing from that explanation?' });
    const res = await postTurn(sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.followUp).toBe(false);
    expect(res.body.data.followUpAsked).toBe(true);
    expect(res.body.data.responseText).toContain('missing');
    const meta = await answerMetadata(sessionId, q1);
    expect(meta['followUpRequested']).toBe(true);
  });

  it('treats a question as a follow-up when the model forgets the flag', async () => {
    await resetAnswerState();
    configure({ followUp: false, responseText: 'Could you give a concrete example?' });
    const res = await postTurn(sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.followUpAsked).toBe(true);
  });

  it('C. ambiguous answer yields a clarification follow-up', async () => {
    await resetAnswerState();
    configure({ followUp: true, responseText: 'Could you give a concrete example?' });
    const res = await postTurn(sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.followUpAsked).toBe(true);
    expect(res.body.data.responseText).toContain('concrete example');
  });

  it('D+E. follow-up answered once, chained follow-ups capped, progression preserved', async () => {
    await resetAnswerState();
    // Turn asking the follow-up.
    configure({ followUp: true, responseText: 'What was missing?' });
    const t1 = randomUUID();
    const r1 = await postTurn(sessionId, t1);
    expect(r1.status).toBe(201);
    expect(r1.body.data.followUpAsked).toBe(true);

    // Turn answering it — model tries to chain another follow-up: capped.
    configure({ followUp: true, responseText: 'And another thing?' });
    const t2 = randomUUID();
    const r2 = await postTurn(sessionId, t2);
    expect(r2.status).toBe(201);
    expect(r2.body.data.followUp).toBe(true);
    expect(r2.body.data.followUpAsked).toBe(false);
    expect(r2.body.data.nextQuestionId).toBe(q2);

    const meta = await answerMetadata(sessionId, q1);
    const followUps = meta['followUps'] as { turnId: string }[];
    expect(followUps).toHaveLength(1);
    expect(followUps[0]!.turnId).toBe(t2);
    expect(meta['followUpRequested']).toBe(false);

    // A further answer on the same question is a plain turn (bound reached).
    configure({ followUp: true, responseText: 'One more?' });
    const r3 = await postTurn(sessionId, randomUUID());
    expect(r3.status).toBe(201);
    expect(r3.body.data.followUp).toBe(false);
    expect(r3.body.data.followUpAsked).toBe(false);
    const meta2 = await answerMetadata(sessionId, q1);
    expect((meta2['followUps'] as unknown[])).toHaveLength(1);
  });

  it('F+G. model-supplied IDs and hidden fields are stripped/ignored', async () => {
    configure({
      followUp: false,
      nextQuestionId: '00000000-0000-4000-8000-000000000099',
      expectedAnswer: 'secret',
      rubric: 'secret',
      correctOption: 0,
    });
    const res = await postTurn(sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.nextQuestionId).toBe(q2);
    const raw = JSON.stringify(res.body);
    for (const leaked of ['expectedAnswer', 'rubric', 'correctOption', '00000000-0000-4000-8000-000000000099']) {
      expect(raw).not.toContain(leaked);
    }
  });

  it('H. Ollama failure leaves zero persisted turns', async () => {
    voiceTurnService.configureForTests({
      stt: stubStt() as never,
      generate: (async () => {
        throw new ExternalProviderError('boom');
      }) as never,
    });
    const turnId = randomUUID();
    const res = await postTurn(sessionId, turnId);
    expect(res.status).toBe(502);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId } })).toBe(0);
    configure();
  });

  it('I. replay stays idempotent with derived follow-up flags', async () => {
    await resetAnswerState();
    configure({ followUp: true, responseText: 'Missing what?' });
    const turnId = randomUUID();
    const first = await postTurn(sessionId, turnId);
    expect(first.status).toBe(201);
    configure({ followUp: false });
    const answer = await postTurn(sessionId, randomUUID());
    expect(answer.status).toBe(201);
    expect(answer.body.data.followUp).toBe(true);
    const replay = await postTurn(sessionId, turnId);
    expect(replay.status).toBe(200);
    expect(replay.body.data.replay).toBe(true);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId } })).toBe(1);
    configure();
  });

  it('J. concurrent duplicates persist exactly one turn', async () => {
    configure();
    const turnId = randomUUID();
    const results = await Promise.all([
      postTurn(sessionId, turnId),
      postTurn(sessionId, turnId),
      postTurn(sessionId, turnId),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(await prisma.voiceTurn.count({ where: { sessionId, turnId } })).toBe(1);
  });

  it('K. final question resolves no next question', async () => {
    await prisma.interviewSession.update({ where: { id: sessionId }, data: { currentQuestionIndex: 1 } });
    configure({ followUp: false });
    const res = await postTurn(sessionId, randomUUID());
    expect(res.status).toBe(201);
    expect(res.body.data.questionId).toBe(q2);
    expect(res.body.data.nextQuestionId).toBeNull();
    await prisma.interviewSession.update({ where: { id: sessionId }, data: { currentQuestionIndex: 0 } });
  });
});
