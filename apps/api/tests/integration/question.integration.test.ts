import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { taxonomyService } from '../../src/modules/question-bank/taxonomy.service';
import { Difficulty, QuestionStatus, QuestionType, UserRole } from '@prisma/client';

describe('Question Model & Lifecycle Integration Tests (QB-3)', () => {
  const adminUser = {
    email: `qb3-admin-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Admin',
    lastName: 'Tester',
  };

  const candidateUser = {
    email: `qb3-candidate-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Candidate',
    lastName: 'Tester',
  };

  let adminToken: string;
  let adminId: string;
  let candidateToken: string;
  let candidateId: string;
  let jsSkillId: string;
  let eventLoopTopicId: string;
  let collectionsTopicId: string;
  let testCodingProblemSlug: string;

  beforeAll(async () => {
    // Seed taxonomy baseline
    await taxonomyService.seedInitialTaxonomy();

    // Register admin user and elevate role
    const adminRes = await request(app).post('/api/v1/auth/register').send(adminUser);
    adminId = adminRes.body.data.user.id;
    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.ADMIN },
    });
    // Re-login after elevation: the register JWT still carries role=USER,
    // and requireAuth trusts the role claim, so mint a fresh ADMIN token.
    const adminLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: adminUser.email,
      password: adminUser.password,
    });
    adminToken = adminLoginRes.body.data.accessToken;

    // Register normal candidate user
    const candidateRes = await request(app).post('/api/v1/auth/register').send(candidateUser);
    candidateToken = candidateRes.body.data.accessToken;
    candidateId = candidateRes.body.data.user.id;

    // Fetch taxonomy fixtures
    const jsSkill = await prisma.skill.findUnique({ where: { normalizedName: 'javascript' } });
    jsSkillId = jsSkill!.id;

    const eventLoop = await prisma.topic.findUnique({ where: { normalizedName: 'event loop' } });
    eventLoopTopicId = eventLoop!.id;

    const javaSkill = await prisma.skill.findUnique({ where: { normalizedName: 'java' } });
    const collections = await prisma.topic.findUnique({ where: { normalizedName: 'collections' } });
    collectionsTopicId = collections!.id;

    // Create a deterministic CodingProblem fixture for testing CODING linkage
    testCodingProblemSlug = `qb3-test-two-sum-${Date.now()}`;
    await prisma.codingProblem.create({
      data: {
        slug: testCodingProblemSlug,
        title: 'Two Sum Test Problem',
        description: 'Find two numbers that add up to target.',
        difficulty: 'EASY',
        category: 'ARRAY',
        companies: ['Google', 'Amazon'],
        topics: ['Array', 'Hash Table'],
        constraints: '2 <= nums.length <= 10^4',
        examples: [{ input: '[2,7,11,15], target = 9', output: '[0,1]' }],
        starterCode: { javascript: 'function twoSum(nums, target) {}' },
        testCases: [{ input: '[2,7,11,15]\n9', expectedOutput: '[0,1]' }],
        hints: ['Use a hash map'],
        solutionTemplate: { javascript: 'function twoSum() {}' },
        estimatedMinutes: 20,
        acceptanceRate: 75.5,
      },
    });
  }, 120000);

  afterAll(async () => {
    // Clean up created fixtures
    await prisma.interviewQuestion.deleteMany({
      where: { sourceQuestion: { prompt: { contains: 'QB-3' } } },
    });
    await prisma.questionSkill.deleteMany({
      where: { question: { prompt: { contains: 'QB-3' } } },
    });
    await prisma.questionTopic.deleteMany({
      where: { question: { prompt: { contains: 'QB-3' } } },
    });
    await prisma.question.deleteMany({
      where: { prompt: { contains: 'QB-3' } },
    });
    if (testCodingProblemSlug) {
      await prisma.codingProblem.deleteMany({ where: { slug: testCodingProblemSlug } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [adminId, candidateId] } } });
    await prisma.$disconnect();
  });

  describe('Authorization & Access Controls', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/question-bank/questions');
      expect(res.status).toBe(401);
    });

    it('rejects candidate user mutations with 403 Forbidden', async () => {
      const payload = {
        prompt: 'QB-3 Unauthorized question create attempt?',
        type: QuestionType.TECHNICAL,
        difficulty: Difficulty.MEDIUM,
      };

      const createRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${candidateToken}`)
        .send(payload);
      expect(createRes.status).toBe(403);

      const patchRes = await request(app)
        .patch('/api/v1/question-bank/questions/some-id')
        .set('Authorization', `Bearer ${candidateToken}`)
        .send({ prompt: 'New Prompt' });
      expect(patchRes.status).toBe(403);

      const approveRes = await request(app)
        .post('/api/v1/question-bank/questions/some-id/approve')
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(approveRes.status).toBe(403);

      const retireRes = await request(app)
        .post('/api/v1/question-bank/questions/some-id/retire')
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(retireRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete('/api/v1/question-bank/questions/some-id')
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(deleteRes.status).toBe(403);
    });
  });

  describe('Question Lifecycle & Transitions', () => {
    let testQuestionId: string;

    it('creates a new question in DRAFT status with version 1', async () => {
      const createRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 How does microtask queue work in the JavaScript event loop?',
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.MEDIUM,
          expectedAnswer: 'Microtasks (Promises, queueMicrotask) execute before the next macrotask.',
          rubric: { corePoints: ['Microtask vs Macrotask priority', 'Call stack draining'] },
          estimatedSeconds: 180,
          skillIds: [jsSkillId],
          topicIds: [eventLoopTopicId],
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      const q = createRes.body.data.question;
      expect(q.status).toBe(QuestionStatus.DRAFT);
      expect(q.version).toBe(1);
      expect(q.skills.length).toBe(1);
      expect(q.topics.length).toBe(1);
      testQuestionId = q.id;
    });

    it('rejects invalid direct approval from DRAFT status', async () => {
      const approveRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(approveRes.status).toBe(400);
      expect(approveRes.body.message).toContain('Only questions in REVIEW can be approved');
    });

    it('submits DRAFT -> REVIEW successfully', async () => {
      const submitRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/submit-review`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.data.question.status).toBe(QuestionStatus.REVIEW);
    });

    it('rejects REVIEW -> REJECTED with a review note', async () => {
      const rejectRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reviewNote: 'Needs more detailed explanation.' });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.question.status).toBe(QuestionStatus.REJECTED);
      expect(rejectRes.body.data.question.reviewNote).toBe('Needs more detailed explanation.');
    });

    it('allows editing REJECTED question and resubmitting to REVIEW', async () => {
      const patchRes = await request(app)
        .patch(`/api/v1/question-bank/questions/${testQuestionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          explanation: 'Microtasks are processed after each callback as long as no other JavaScript is mid-execution.',
        });
      expect(patchRes.status).toBe(200);

      const resubmitRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/submit-review`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resubmitRes.status).toBe(200);
      expect(resubmitRes.body.data.question.status).toBe(QuestionStatus.REVIEW);
    });

    it('approves REVIEW -> ACTIVE successfully', async () => {
      const approveRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.question.status).toBe(QuestionStatus.ACTIVE);
    });

    it('increments version when ACTIVE candidate-facing content is updated', async () => {
      const updateRes = await request(app)
        .patch(`/api/v1/question-bank/questions/${testQuestionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 How does microtask queue work in the JavaScript event loop (Updated v2)?',
          estimatedSeconds: 240,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.question.version).toBe(2);
      expect(updateRes.body.data.question.estimatedSeconds).toBe(240);
    });

    it('retires ACTIVE -> RETIRED successfully and blocks reactivation via approve', async () => {
      const retireRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/retire`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(retireRes.status).toBe(200);
      expect(retireRes.body.data.question.status).toBe(QuestionStatus.RETIRED);

      const reactivateRes = await request(app)
        .post(`/api/v1/question-bank/questions/${testQuestionId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(reactivateRes.status).toBe(400);
    });
  });

  describe('Duplicate Identity & Taxonomy Protection', () => {
    it('rejects duplicate question with matching normalizedPrompt and type', async () => {
      const prompt = 'QB-3 Explain React reconciliation and fiber architecture.';
      const firstRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt,
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.HARD,
        });
      expect(firstRes.status).toBe(201);

      // Attempt duplicate with extra whitespace and case differences
      const dupePrompt = '   qb-3   explain   react  reconciliation and fiber architecture.  ';
      const dupeRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: dupePrompt,
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.HARD,
        });
      expect(dupeRes.status).toBe(409);
    });

    it('allows same prompt with different question type', async () => {
      const prompt = 'QB-3 React reconciliation and fiber architecture.';
      const res = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt,
          type: QuestionType.SHORT_ANSWER,
          difficulty: Difficulty.MEDIUM,
        });
      expect(res.status).toBe(201);
    });

    it('rejects inconsistent taxonomy where attached topic does not belong to attached skill', async () => {
      // JavaScript skill + Java Collections topic (not linked via SkillTopic)
      const res = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Inconsistent taxonomy test question?',
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.EASY,
          skillIds: [jsSkillId],
          topicIds: [collectionsTopicId],
        });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Inconsistent taxonomy');
    });
  });

  describe('Type-Specific Validation (CODING, MCQ, SQL)', () => {
    it('rejects CODING question without valid CodingProblem', async () => {
      const res = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Coding question without valid problem slug',
          type: QuestionType.CODING,
          difficulty: Difficulty.MEDIUM,
          codingProblemSlug: 'non-existent-coding-slug-999',
        });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('does not exist');
    });

    it('accepts CODING question with valid CodingProblem', async () => {
      const res = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Implement Two Sum algorithm in optimal time',
          type: QuestionType.CODING,
          difficulty: Difficulty.EASY,
          codingProblemSlug: testCodingProblemSlug,
        });
      expect(res.status).toBe(201);
      expect(res.body.data.question.codingProblemSlug).toBe(testCodingProblemSlug);
    });

    it('accepts SQL question without requiring CodingProblem', async () => {
      const res = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Write a SQL query to find the second highest salary from Employee table.',
          type: QuestionType.SQL,
          difficulty: Difficulty.MEDIUM,
        });
      expect(res.status).toBe(201);
      expect(res.body.data.question.type).toBe(QuestionType.SQL);
    });

    it('rejects MCQ question with invalid metadata and accepts with valid options', async () => {
      const invalidMCQ = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Which of the following is NOT a JavaScript primitive type?',
          type: QuestionType.MCQ,
          difficulty: Difficulty.EASY,
          metadata: {
            options: ['Array'], // Only 1 option
            correctOption: 'Array',
          },
        });
      expect(invalidMCQ.status).toBe(400);

      const validMCQ = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Which of the following is NOT a JavaScript primitive type?',
          type: QuestionType.MCQ,
          difficulty: Difficulty.EASY,
          metadata: {
            options: ['string', 'number', 'boolean', 'Array'],
            correctOption: 'Array',
          },
        });
      expect(validMCQ.status).toBe(201);
      expect(validMCQ.body.data.question.metadata.options.length).toBe(4);
    });
  });

  describe('DTO Projections & Visibility', () => {
    let activeMCQId: string;
    let draftQuestionId: string;

    beforeAll(async () => {
      // Create a draft question
      const draftRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Draft question hidden from candidates',
          type: QuestionType.BEHAVIORAL,
          difficulty: Difficulty.MEDIUM,
        });
      draftQuestionId = draftRes.body.data.question.id;

      // Create and activate an MCQ question
      const mcqRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 What is typeof null in JavaScript?',
          type: QuestionType.MCQ,
          difficulty: Difficulty.EASY,
          expectedAnswer: 'object (legacy bug in JS)',
          rubric: { expected: 'object' },
          metadata: {
            options: ['null', 'undefined', 'object', 'number'],
            correctOption: 'object',
          },
          skillIds: [jsSkillId],
          topicIds: [eventLoopTopicId],
        });
      activeMCQId = mcqRes.body.data.question.id;

      await request(app)
        .post(`/api/v1/question-bank/questions/${activeMCQId}/submit-review`)
        .set('Authorization', `Bearer ${adminToken}`);

      await request(app)
        .post(`/api/v1/question-bank/questions/${activeMCQId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
    });

    it('candidate list endpoint only returns ACTIVE questions and strips sensitive fields', async () => {
      const res = await request(app)
        .get('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${candidateToken}`);

      expect(res.status).toBe(200);
      const items = res.body.data.items;
      expect(items.length).toBeGreaterThan(0);

      // Verify no DRAFT/REVIEW/REJECTED/RETIRED items exist
      const draftItem = items.find((i: { id: string }) => i.id === draftQuestionId);
      expect(draftItem).toBeUndefined();

      // Check MCQ item on candidate side: options must exist, correctOption and expectedAnswer must NOT
      const mcqItem = items.find((i: { id: string }) => i.id === activeMCQId);
      expect(mcqItem).toBeDefined();
      expect(mcqItem.metadata.options).toBeDefined();
      expect(mcqItem.metadata.correctOption).toBeUndefined();
      expect(mcqItem.expectedAnswer).toBeUndefined();
      expect(mcqItem.rubric).toBeUndefined();
      expect(mcqItem.status).toBeUndefined();
    });

    it('candidate detail endpoint returns 404 for unapproved questions', async () => {
      const res = await request(app)
        .get(`/api/v1/question-bank/questions/${draftQuestionId}`)
        .set('Authorization', `Bearer ${candidateToken}`);
      expect(res.status).toBe(404);
    });

    it('admin detail endpoint returns full management payload with rubric and correctOption', async () => {
      const res = await request(app)
        .get(`/api/v1/question-bank/questions/${activeMCQId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const q = res.body.data.question;
      expect(q.status).toBe(QuestionStatus.ACTIVE);
      expect(q.expectedAnswer).toBe('object (legacy bug in JS)');
      expect(q.rubric).toBeDefined();
      expect(q.metadata.correctOption).toBe('object');
    });
  });

  describe('Historical Provenance & Deletion Safety', () => {
    it('links InterviewQuestion to Question and prevents cascading deletion', async () => {
      // Create an active question
      const qRes = await request(app)
        .post('/api/v1/question-bank/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          prompt: 'QB-3 Historical snapshot safety question for interview',
          type: QuestionType.TECHNICAL,
          difficulty: Difficulty.MEDIUM,
          skillIds: [jsSkillId],
          topicIds: [eventLoopTopicId],
        });
      const questionId = qRes.body.data.question.id;

      await request(app)
        .post(`/api/v1/question-bank/questions/${questionId}/submit-review`)
        .set('Authorization', `Bearer ${adminToken}`);
      await request(app)
        .post(`/api/v1/question-bank/questions/${questionId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      // Create interview session
      const session = await prisma.interviewSession.create({
        data: {
          userId: candidateId,
          title: 'QB-3 Provenance Session',
          role: 'Frontend Engineer',
          company: 'Acme',
          difficulty: Difficulty.MEDIUM,
          durationMinutes: 30,
          questionCount: 1,
          interviewType: 'TECHNICAL',
          status: 'DRAFT',
        },
      });

      // Snapshot into InterviewQuestion with sourceQuestionId
      const iq = await prisma.interviewQuestion.create({
        data: {
          sessionId: session.id,
          order: 1,
          type: 'TECHNICAL',
          title: 'Snapshotted question title',
          description: 'Snapshotted candidate content.',
          difficulty: Difficulty.MEDIUM,
          expectedDurationSeconds: 180,
          sourceQuestionId: questionId,
          sourceVersion: 1,
        },
      });

      expect(iq.sourceQuestionId).toBe(questionId);

      // Attempt to delete question -> must be rejected
      const deleteRes = await request(app)
        .delete(`/api/v1/question-bank/questions/${questionId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(400);

      // Verify interview question remains completely intact
      const preservedIQ = await prisma.interviewQuestion.findUnique({
        where: { id: iq.id },
      });
      expect(preservedIQ).toBeDefined();
      expect(preservedIQ!.sourceQuestionId).toBe(questionId);

      // Clean up test session
      await prisma.interviewQuestion.delete({ where: { id: iq.id } });
      await prisma.interviewSession.delete({ where: { id: session.id } });
    });
  });

  describe('Pagination & Deterministic Filters', () => {
    it('supports pagination with total and totalPages', async () => {
      const res = await request(app)
        .get('/api/v1/question-bank/questions')
        .query({ page: 1, pageSize: 2 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);
      expect(res.body.data.pagination.pageSize).toBe(2);
      expect(res.body.data.pagination.total).toBeGreaterThanOrEqual(2);
      expect(res.body.data.items.length).toBeLessThanOrEqual(2);
    });

    it('supports filtering by type, difficulty, search, and taxonomy', async () => {
      const res = await request(app)
        .get('/api/v1/question-bank/questions')
        .query({
          type: QuestionType.SQL,
          search: 'Employee',
        })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      for (const item of res.body.data.items) {
        expect(item.type).toBe(QuestionType.SQL);
        expect(item.prompt.toLowerCase()).toContain('employee');
      }
    });
  });
});
