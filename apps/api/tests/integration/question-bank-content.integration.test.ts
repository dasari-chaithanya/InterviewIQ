import { Difficulty, QuestionStatus, QuestionType } from '@prisma/client';
import { prisma } from '../../src/config/database';
import { questionService } from '../../src/modules/question-bank/question.service';
import { seedQuestionBank, SEED_QUESTIONS } from '../../src/modules/question-bank/question.seed';

describe('Question Bank Content Integration Tests (QB-4)', () => {
  const createdIds: string[] = [];
  const uniq = Date.now().toString().slice(-6);

  afterAll(async () => {
    for (const id of createdIds) {
      try {
        await prisma.questionSkill.deleteMany({ where: { questionId: id } });
        await prisma.questionTopic.deleteMany({ where: { questionId: id } });
        await prisma.question.delete({ where: { id } });
      } catch {
        // Already removed
      }
    }
    await prisma.$disconnect();
  });

  async function getSkillTopicIds(skillName: string, topicName: string) {
    const skill = await prisma.skill.findFirst({
      where: { normalizedName: skillName.toLowerCase() },
    });
    const topic = await prisma.topic.findFirst({
      where: { normalizedName: topicName.toLowerCase() },
    });
    expect(skill).toBeDefined();
    expect(topic).toBeDefined();
    return { skillIds: [skill!.id], topicIds: [topic!.id] };
  }

  it('seed dataset targets 150-250 questions', () => {
    expect(SEED_QUESTIONS.length).toBeGreaterThanOrEqual(150);
    expect(SEED_QUESTIONS.length).toBeLessThanOrEqual(250);
  });

  it('seed is idempotent: re-running creates nothing new', async () => {
    const before = await prisma.question.count();
    const report = await seedQuestionBank();
    const after = await prisma.question.count();
    expect(after).toBe(before);
    expect(report.created).toBe(0);
    expect(report.skippedDuplicates).toBe(report.total);
  }, 300000);

  it('rejects duplicate normalizedPrompt + type with 409', async () => {
    const { skillIds, topicIds } = await getSkillTopicIds('javascript', 'closures');
    const existing = await prisma.question.findFirst({
      where: { type: QuestionType.MCQ },
      select: { prompt: true },
    });
    await expect(
      questionService.createQuestion({
        prompt: `  ${existing!.prompt.toUpperCase()}   `,
        type: QuestionType.MCQ,
        difficulty: Difficulty.EASY,
        metadata: { options: ['a', 'b'], correctOption: 0 },
        skillIds,
        topicIds,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('rejects unknown skills and incoherent skill/topic mappings', async () => {
    const { topicIds } = await getSkillTopicIds('javascript', 'closures');
    await expect(
      questionService.createQuestion({
        prompt: `QB4 bad skill probe ${uniq}`,
        type: QuestionType.TECHNICAL,
        difficulty: Difficulty.EASY,
        skillIds: ['00000000-0000-0000-0000-000000000000'],
        topicIds,
      }),
    ).rejects.toThrow(/skill/i);

    // Closures belongs to JavaScript, not SQL -> incoherent
    const sql = await prisma.skill.findFirst({ where: { normalizedName: 'sql' } });
    await expect(
      questionService.createQuestion({
        prompt: `QB4 incoherent probe ${uniq}`,
        type: QuestionType.TECHNICAL,
        difficulty: Difficulty.EASY,
        skillIds: [sql!.id],
        topicIds,
      }),
    ).rejects.toThrow(/taxonomy/i);
  });

  it('validates MCQ structure strictly', async () => {
    const { skillIds, topicIds } = await getSkillTopicIds('javascript', 'fundamentals');
    await expect(
      questionService.createQuestion({
        prompt: `QB4 bad mcq probe ${uniq}`,
        type: QuestionType.MCQ,
        difficulty: Difficulty.EASY,
        skillIds,
        topicIds,
      }),
    ).rejects.toThrow(/metadata/i);

    await expect(
      questionService.createQuestion({
        prompt: `QB4 bad mcq index probe ${uniq}`,
        type: QuestionType.MCQ,
        difficulty: Difficulty.EASY,
        metadata: { options: ['a', 'b'], correctOption: 9 },
        skillIds,
        topicIds,
      }),
    ).rejects.toThrow(/correctOption/i);
  });

  it('validates CODING questions against real CodingProblem slugs', async () => {
    const { skillIds, topicIds } = await getSkillTopicIds('data structures', 'hash tables');
    await expect(
      questionService.createQuestion({
        prompt: `QB4 bad coding probe ${uniq}`,
        type: QuestionType.CODING,
        difficulty: Difficulty.EASY,
        codingProblemSlug: 'nonexistent-problem-xyz',
        skillIds,
        topicIds,
      }),
    ).rejects.toThrow(/coding problem/i);

    const q = await questionService.createQuestion({
      prompt: `QB4 coding lifecycle probe ${uniq}: two sum variant`,
      type: QuestionType.CODING,
      difficulty: Difficulty.EASY,
      codingProblemSlug: 'two-sum',
      skillIds,
      topicIds,
    });
    createdIds.push(q.id);
    expect(q.status).toBe(QuestionStatus.DRAFT);
    const reviewed = await questionService.submitReview(q.id);
    expect(reviewed.status).toBe(QuestionStatus.REVIEW);
    const approved = await questionService.approveQuestion(reviewed.id);
    expect(approved.status).toBe(QuestionStatus.ACTIVE);
    // Retire to keep production pool clean; delete blocked for ACTIVE+referenced only
    await questionService.retireQuestion(approved.id);
  });

  it('supports SQL question lifecycle without execution infra', async () => {
    const { skillIds, topicIds } = await getSkillTopicIds('sql', 'joins');
    const q = await questionService.createQuestion({
      prompt: `QB4 sql lifecycle probe ${uniq}: join authors to books`,
      type: QuestionType.SQL,
      difficulty: Difficulty.EASY,
      expectedAnswer: 'SELECT * FROM authors JOIN books ON books.author_id = authors.id;',
      skillIds,
      topicIds,
    });
    createdIds.push(q.id);
    expect(q.status).toBe(QuestionStatus.DRAFT);
    await questionService.submitReview(q.id);
    const approved = await questionService.approveQuestion(q.id);
    expect(approved.status).toBe(QuestionStatus.ACTIVE);
    await questionService.retireQuestion(approved.id);
  });

  it('refuses ACTIVE approval without skill and topic', async () => {
    const q = await questionService.createQuestion({
      prompt: `QB4 bare probe ${uniq}: what is an index`,
      type: QuestionType.TECHNICAL,
      difficulty: Difficulty.EASY,
    });
    createdIds.push(q.id);
    await questionService.submitReview(q.id);
    await expect(questionService.approveQuestion(q.id)).rejects.toThrow(/skill/i);
    await questionService.rejectQuestion(q.id, 'missing taxonomy in test');
  });

  it('reports role coverage for all 15 roles with MCQ depth', async () => {
    const roles = await prisma.role.findMany({ where: { status: 'ACTIVE' } });
    expect(roles.length).toBe(15);
    for (const role of roles) {
      const res = await questionService.listQuestions({ role: role.slug, pageSize: 100 }, true);
      const mcqs = await questionService.listQuestions(
        { role: role.slug, type: QuestionType.MCQ, pageSize: 100 },
        true,
      );
      expect(res.pagination.total).toBeGreaterThan(0);
      expect(mcqs.pagination.total).toBeGreaterThanOrEqual(8);
    }
  }, 120000);

  it('covers all seeded skills with at least one question', async () => {
    const skills = await prisma.skill.findMany({ where: { status: 'ACTIVE' } });
    expect(skills.length).toBeGreaterThanOrEqual(28);
    for (const skill of skills) {
      const res = await questionService.listQuestions({ skill: skill.slug, pageSize: 5 }, true);
      expect(res.pagination.total).toBeGreaterThan(0);
    }
  }, 120000);

  it('redacts correctOption from candidate DTOs', async () => {
    const first = await prisma.question.findFirst({
      where: { type: QuestionType.MCQ, status: QuestionStatus.ACTIVE },
    });
    const candidate = await questionService.getQuestionById(first!.id, false);
    expect(candidate).not.toHaveProperty('correctOption');
    const meta = (candidate as { metadata: Record<string, unknown> }).metadata;
    expect(meta).not.toHaveProperty('correctOption');
    expect(meta).toHaveProperty('options');

    const admin = await questionService.getQuestionById(first!.id, true);
    const adminMeta = (admin as { metadata: Record<string, unknown> }).metadata;
    expect(adminMeta).toHaveProperty('correctOption');
  });
});
