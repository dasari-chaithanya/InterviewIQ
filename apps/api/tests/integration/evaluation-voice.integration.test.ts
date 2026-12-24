import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { AIProviderFactory } from '../../src/lib/ai/provider.factory';
import { OllamaInterviewEvaluationProvider } from '../../src/modules/interview-evaluation/ollama.provider';
import { LocalInterviewEvaluationSchema } from '../../src/modules/interview-evaluation/ollama.provider';
import { InterviewEvaluationService } from '../../src/modules/interview-evaluation/evaluation.service';
import { ollamaClient } from '../../src/lib/ai/ollama.client';
import { OllamaUnavailableError } from '../../src/lib/ai/ai.errors';

const TS = Date.now().toString().slice(-6);

const CANNED_RESULT = {
  overallScore: 72,
  communicationScore: 75,
  technicalScore: 70,
  problemSolvingScore: 68,
  confidenceScore: 74,
  timeManagementScore: 71,
  summary: 'Solid fundamentals with room to grow.',
  strengths: ['Clear communication'],
  weaknesses: ['Shallow trade-off analysis'],
  recommendations: ['Practice system trade-offs'],
  questionBreakdown: [{ questionId: 'q1', score: 70, feedback: 'Good.' }],
};

/**
 * Phase 4B voice evaluation integration: transcripts + followUps flow into
 * the existing Ollama evaluation path; report DTO stays candidate-safe.
 * No real Ollama calls (provider is spied); live Ollama covered separately.
 */
describe('Voice evaluation integration (Phase 4B)', () => {
  const user = {
    email: `eval-voice-${TS}@example.com`,
    password: 'Password123!',
    firstName: 'Eval',
    lastName: 'Voice',
  };

  let token = '';
  let userId = '';
  let sessionId = '';
  let q1 = '';
  let q2 = '';
  const sessionIds: string[] = [];

  async function makeCompletedSession(): Promise<string> {
    const create = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: `Eval voice session ${TS}`,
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
        { sessionId: id, order: 1, type: 'Technical', title: `Eval Q1 ${TS}`, description: 'Explain closures.', difficulty: 'MEDIUM', expectedDurationSeconds: 120 },
        { sessionId: id, order: 2, type: 'Behavioral', title: `Eval Q2 ${TS}`, description: 'Describe teamwork.', difficulty: 'MEDIUM', expectedDurationSeconds: 120 },
      ],
    });
    const questions = await prisma.interviewQuestion.findMany({ where: { sessionId: id }, orderBy: { order: 'asc' } });
    q1 = questions[0]!.id;
    q2 = questions[1]!.id;
    // Voice answer with follow-up exchange (Phase 4A metadata shape).
    await prisma.interviewAnswer.create({
      data: {
        sessionId: id,
        questionId: q1,
        answer: 'A closure captures variables from its scope.',
        answerFormat: 'TEXT',
        durationSeconds: 45,
        startedAt: new Date(),
        lastSavedAt: new Date(),
        metadata: {
          voiceTurnId: 'turn-1',
          voiceTurnCount: 2,
          followUpRequested: false,
          followUps: [
            {
              turnId: 'turn-2',
              transcript: 'It remembers them after the outer function returns.',
              responseText: 'Good, moving on.',
              question: 'Can you say what happens after the outer function returns?',
              followUpAsked: false,
            },
          ],
        },
      },
    });
    await prisma.interviewSession.update({ where: { id }, data: { status: 'COMPLETED' } });
    return id;
  }

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;
    sessionId = await makeCompletedSession();
  }, 120000);

  afterAll(async () => {
    if (sessionIds.length > 0) {
      await prisma.interviewEvaluation.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewAnswer.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId: { in: sessionIds } } });
      await prisma.interviewSession.deleteMany({ where: { id: { in: sessionIds } } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('A. provider selection resolves the local Ollama evaluation path', () => {
    const previous = process.env.AI_PROVIDER;
    delete process.env.AI_PROVIDER;
    try {
      expect(AIProviderFactory.interviewEvaluation()).toBeInstanceOf(OllamaInterviewEvaluationProvider);
    } finally {
      if (previous === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = previous;
    }
  });

  it('B+C+D+E+Q. input carries transcript + follow-ups, never bank internals', async () => {
    let captured = '';
    const graded: Record<string, string>[] = [];
    const spy = jest
      .spyOn(ollamaClient, 'generateStructured')
      .mockImplementation((async (options: { variables?: Record<string, string> }) => {
        if (options.variables?.['answer']) {
          graded.push(options.variables);
          return { score: 7, feedback: 'Good.' };
        }
        captured = String(options.variables?.['qaPairs'] ?? '');
        return CANNED_RESULT;
      }) as never);
    try {
      const provider = new OllamaInterviewEvaluationProvider();
      const session = await prisma.interviewSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: { questions: { orderBy: { order: 'asc' } }, answers: true },
      });
      const result = await provider.evaluateInterview(session, session.questions, session.answers);
      // One answer graded 70 and one question left empty: the average is worked out in code.
      expect(graded).toHaveLength(1);
      expect(graded[0]!.answer).toContain('It remembers them after the outer function returns.');
      expect(result.overallScore).toBe(35);
      expect(result.questionBreakdown.map((entry) => entry.score)).toEqual([70, 0]);
      // Transcript + follow-up exchange present...
      expect(captured).toContain('A closure captures variables from its scope.');
      expect(captured).toContain('Can you say what happens after the outer function returns?');
      expect(captured).toContain('It remembers them after the outer function returns.');
      expect(captured).toContain('Technical');
      // ...exactly two question blocks (follow-up is not a question)...
      expect(captured.match(/Question \d+ \(/g)).toHaveLength(2);
      // ...missing answer handled honestly...
      expect(captured).toContain('No answer provided');
      // ...and no bank internals leak into the prompt.
      for (const leaked of ['expectedAnswer', 'rubric', 'correctOption', 'sourceQuestionId', 'createdById']) {
        expect(captured).not.toContain(leaked);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('G. strict evaluation schema accepts the contract and rejects gaps', () => {
    expect(LocalInterviewEvaluationSchema.safeParse(CANNED_RESULT).success).toBe(true);
    const missing = { ...CANNED_RESULT } as Record<string, unknown>;
    delete missing.overallScore;
    expect(LocalInterviewEvaluationSchema.safeParse(missing).success).toBe(false);
    expect(
      LocalInterviewEvaluationSchema.safeParse({ ...CANNED_RESULT, overallScore: 101 }).success,
    ).toBe(false);
  });

  it('H+I. provider failures propagate loudly without persistence', async () => {
    const spy = jest
      .spyOn(ollamaClient, 'generateStructured')
      .mockImplementation((async () => {
        throw new OllamaUnavailableError('down');
      }) as never);
    try {
      const provider = new OllamaInterviewEvaluationProvider();
      await expect(
        provider.evaluateInterview({}, [{ id: 'q', title: 'Why?' }], [{ questionId: 'q', answer: 'Because.' }]),
      ).rejects.toBeInstanceOf(OllamaUnavailableError);
      expect(await prisma.interviewEvaluation.count({ where: { sessionId } })).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('K+L. duplicate evaluation requests do not create duplicates', async () => {
    const first = await request(app)
      .post(`/api/v1/interviews/${sessionId}/evaluate`)
      .set('Authorization', `Bearer ${token}`);
    expect(first.status).toBe(202);
    const second = await request(app)
      .post(`/api/v1/interviews/${sessionId}/evaluate`)
      .set('Authorization', `Bearer ${token}`);
    expect(second.status).toBe(400);
    expect(await prisma.interviewEvaluation.count({ where: { sessionId } })).toBe(1);
  });

  it('M+N+R+S. report retrieval is candidate-safe and frontend-compatible', async () => {
    // Complete the PENDING row from the idempotency test (mirrors worker completion).
    await prisma.interviewEvaluation.update({
      where: { sessionId },
      data: {
        overallScore: 72,
        communicationScore: 75,
        technicalScore: 70,
        problemSolvingScore: 68,
        confidenceScore: 74,
        timeManagementScore: 71,
        summary: 'Solid fundamentals.',
        strengths: ['Clear communication'],
        weaknesses: ['Shallow trade-offs'],
        recommendations: ['Practice trade-offs'],
        questionBreakdown: [{ score: 70, feedback: 'Good answer.' }],
        processingStatus: 'COMPLETED',
      },
    });
    const res = await request(app)
      .get(`/api/v1/interviews/${sessionId}/evaluation/report`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const raw = JSON.stringify(res.body);
    for (const leaked of ['expectedAnswer', 'rubric', 'correctOption', 'sourceQuestionId', 'createdById', 'systemPrompt']) {
      expect(raw).not.toContain(leaked);
    }
    const report = res.body.data.report;
    // Everything the frontend mapper reads must exist.
    expect(report.evaluation.overallScore).toBe(72);
    expect(report.evaluation.summary).toBe('Solid fundamentals.');
    expect(report.session.role).toBe('Backend Engineer');
    expect(report.questions).toHaveLength(2);
    expect(report.questions[0]).toMatchObject({ title: `Eval Q1 ${TS}`, answer: 'A closure captures variables from its scope.' });
    expect(report.questions[0].followUps).toHaveLength(1);
    expect(report.questions[0].followUps[0]).toMatchObject({
      question: 'Can you say what happens after the outer function returns?',
    });
    expect(report.metrics).toMatchObject({
      totalQuestions: 2,
      answeredQuestions: 1,
      unansweredQuestions: 1,
      followUpCount: 1,
      questionsWithFollowUps: 1,
    });
  });

  it('reanalysis resets a completed evaluation without duplicating it', async () => {
    const res = await request(app)
      .post(`/api/v1/interviews/${sessionId}/evaluation/reanalyze`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(202);
    expect(res.body.data.evaluation.processingStatus).toBe('PENDING');
    expect(await prisma.interviewEvaluation.count({ where: { sessionId } })).toBe(1);
    // Restore COMPLETED so later suites see a finished evaluation.
    await prisma.interviewEvaluation.update({
      where: { sessionId },
      data: { processingStatus: 'COMPLETED' },
    });
  });

  it('recursively scans the report for banned hidden keys', async () => {
    const res = await request(app)
      .get(`/api/v1/interviews/${sessionId}/evaluation/report`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const banned = new Set([
      'expectedAnswer', 'rubric', 'correctOption', 'sourceQuestionId', 'createdById', 'systemPrompt',
    ]);
    const seen: string[] = [];
    const walk = (node: unknown) => {
      if (Array.isArray(node)) {
        node.forEach(walk);
      } else if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (banned.has(key)) seen.push(key);
          walk(value);
        }
      }
    };
    walk(res.body);
    expect(seen).toEqual([]);
  });

  it('service-level provider failure marks FAILED without partial scores', async () => {
    const factorySpy = jest.spyOn(AIProviderFactory, 'interviewEvaluation').mockImplementation(
      () =>
        ({
          async evaluateInterview() {
            throw new OllamaUnavailableError('down');
          },
        }) as never,
    );
    try {
      const service = new InterviewEvaluationService();
      const pending = await prisma.interviewEvaluation.update({
        where: { sessionId },
        data: {
          processingStatus: 'PENDING',
          overallScore: null,
          communicationScore: null,
          technicalScore: null,
          problemSolvingScore: null,
          confidenceScore: null,
          timeManagementScore: null,
          summary: null,
        },
      });
      await expect(
        service.executeBackgroundEvaluation({ id: sessionId, userId, questions: [], answers: [] }, pending.id),
      ).rejects.toBeInstanceOf(OllamaUnavailableError);
      const row = await prisma.interviewEvaluation.findUniqueOrThrow({ where: { sessionId } });
      expect(row.processingStatus).toBe('FAILED');
      expect(row.overallScore).toBeNull();
      // Restore the COMPLETED fixture the report tests rely on.
      await prisma.interviewEvaluation.update({
        where: { sessionId },
        data: {
          processingStatus: 'COMPLETED',
          overallScore: 72,
          communicationScore: 75,
          technicalScore: 70,
          problemSolvingScore: 68,
          confidenceScore: 74,
          timeManagementScore: 71,
          summary: 'Solid fundamentals.',
          strengths: ['Clear communication'],
          weaknesses: ['Shallow trade-offs'],
          recommendations: ['Practice trade-offs'],
          questionBreakdown: [{ score: 70, feedback: 'Good answer.' }],
        },
      });
    } finally {
      factorySpy.mockRestore();
    }
  });
});
