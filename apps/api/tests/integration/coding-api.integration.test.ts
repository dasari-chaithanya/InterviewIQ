import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { ExecutionWorker } from '../../src/lib/queue/workers/execution.worker';
import { SubmissionWorker } from '../../src/lib/queue/workers/submission.worker';

// Goes through the queue and real containers, so it needs Redis and Docker.
jest.setTimeout(180_000);

const API = '/api/v1/coding';
const RIGHT = `class Solution:
    def twoSum(self, nums, target):
        seen = {}
        for i, n in enumerate(nums):
            if target - n in seen: return [seen[target - n], i]
            seen[n] = i`;
const WRONG = 'class Solution:\n    def twoSum(self, nums, target):\n        return [0, 1]';

describe('coding API', () => {
  const tag = Date.now().toString();
  let token = '';
  let otherToken = '';
  let problemId = '';
  let workspaceId = '';
  let workers: { close(): Promise<void> }[] = [];

  const register = async (name: string) => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: `coding-${name}-${tag}@example.com`, password: 'Password123!', firstName: 'Coding', lastName: 'Test',
    });
    return res.body.data.accessToken as string;
  };
  const get = (path: string, as = token) => request(app).get(`${API}${path}`).set('Authorization', `Bearer ${as}`);
  const post = (path: string, body: object) =>
    request(app).post(`${API}${path}`).set('Authorization', `Bearer ${token}`).send(body);
  const finished = async (path: string, key: 'execution' | 'submission') => {
    for (;;) {
      const record = (await get(path)).body.data[key];
      if (!['QUEUED', 'RUNNING'].includes(record.status)) return record;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };
  const submit = async (sourceCode: string) => {
    const res = await post('/submissions', { workspaceId, language: 'PYTHON', sourceCode });
    expect(res.status).toBe(202);
    return finished(`/submissions/${res.body.data.submission.id}`, 'submission');
  };
  const listed = async () =>
    (await get('/problems')).body.data.find((p: { id: string }) => p.id === problemId);

  beforeAll(async () => {
    workers = [new ExecutionWorker(), new SubmissionWorker()];
    [token, otherToken] = await Promise.all([register('a'), register('b')]);
    problemId = (await prisma.codingProblem.findUniqueOrThrow({ where: { slug: 'two-sum' } })).id;
    workspaceId = (await get(`/workspaces/problem/${problemId}`)).body.data.workspace.id;
  });

  afterAll(async () => {
    await Promise.all(workers.map((worker) => worker.close()));
    await prisma.user.deleteMany({ where: { email: { contains: `-${tag}@example.com` } } });
  });

  it('shows the sample cases but no hidden case or stored solution', async () => {
    const { problem } = (await get(`/problems/${problemId}`)).body.data;
    expect(problem.sampleCases).toHaveLength(3);
    expect(problem.hiddenCaseCount).toBe(9);
    expect(problem).not.toHaveProperty('testCases');
    expect(problem).not.toHaveProperty('solutionTemplate');
  });

  it('runs code on the sample cases only', async () => {
    const res = await post('/executions/run', { workspaceId, language: 'PYTHON', sourceCode: WRONG });
    const execution = await finished(`/executions/${res.body.data.execution.id}`, 'execution');
    expect(execution.status).toBe('COMPLETED');
    expect(execution.sampleResults.map((r: { passed: boolean }) => r.passed)).toEqual([true, false, true]);
    expect(JSON.stringify(execution)).not.toContain('testCases');
  });

  it('judges submissions on every case and records the progress', async () => {
    expect((await listed()).status).toBe('TODO');

    const wrong = await submit(WRONG);
    expect(wrong).toMatchObject({ status: 'WRONG_ANSWER', passedTests: 3, totalTests: 12, score: 25 });
    expect((await listed()).status).toBe('ATTEMPTED');

    const right = await submit(RIGHT);
    expect(right).toMatchObject({ status: 'ACCEPTED', passedTests: 12, totalTests: 12, score: 100 });
    expect((await listed()).status).toBe('SOLVED');

    const analytics = (await get('/analytics')).body.data;
    expect(analytics).toMatchObject({ problemsSolved: 1, totalSubmissions: 2, acceptanceRate: 50 });
    expect((await get('/history')).body.data).toHaveLength(2);
    expect((await get(`/submissions/${right.id}`, otherToken)).status).toBe(403);
  });

  it('refuses a language that it cannot run', async () => {
    const body = { workspaceId, language: 'JAVA', sourceCode: 'class Solution {}' };
    expect((await post('/executions/run', body)).status).toBe(400);
    expect((await post('/submissions', body)).status).toBe(400);
  });
});
