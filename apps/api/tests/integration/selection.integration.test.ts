import { Difficulty, QuestionStatus, QuestionType, TaxonomyStatus } from '@prisma/client';
import { prisma } from '../../src/config/database';
import { selectionService } from '../../src/modules/question-bank/selection/selection.service';
import {
  IncoherentTaxonomyError,
  InsufficientPoolError,
  InvalidRoleError,
  InvalidSelectionRequestError,
  InvalidSkillError,
  InvalidTopicError,
} from '../../src/modules/question-bank/selection/selection.errors';

const TS = Date.now().toString().slice(-6);
const P = (name: string) => `QB5B-${TS} ${name}`;
const S = (name: string) => `qb5b-${TS}-${name}`;

/**
 * QB-5B selection service integration tests against real PostgreSQL.
 * All fixtures use unique QB5B prefixes and are removed in afterAll;
 * curated bank rows are never modified.
 */
describe('Selection service integration tests (QB-5B)', () => {
  let jsSkillId = '';
  let sqlSkillId = '';
  let tsSkillId = '';
  let dsSkillId = '';
  let promisesTopicId = '';
  let closuresTopicId = '';
  let fundamentalsTopicId = '';
  let joinsTopicId = '';
  let selectTopicId = '';
  let arraysTopicId = '';
  let fskillId = '';
  let ftopicId = '';
  const fixtureIds: Record<string, string> = {};

  async function makeQuestion(data: {
    prompt: string;
    type: QuestionType;
    difficulty: Difficulty;
    status?: QuestionStatus;
    skillIds: string[];
    topicIds: string[];
    explanation?: string;
    estimatedSeconds?: number;
    codingProblemSlug?: string;
  }): Promise<string> {
    const q = await prisma.question.create({
      data: {
        prompt: data.prompt,
        normalizedPrompt: data.prompt.trim().replace(/\s+/g, ' ').toLowerCase(),
        type: data.type,
        difficulty: data.difficulty,
        status: data.status ?? QuestionStatus.ACTIVE,
        version: 1,
        explanation: data.explanation ?? null,
        estimatedSeconds: data.estimatedSeconds ?? null,
        codingProblemSlug: data.codingProblemSlug ?? null,
        source: 'curated',
      },
    });
    await prisma.questionSkill.createMany({
      data: data.skillIds.map((skillId) => ({ questionId: q.id, skillId })),
    });
    await prisma.questionTopic.createMany({
      data: data.topicIds.map((topicId) => ({ questionId: q.id, topicId })),
    });
    return q.id;
  }

  beforeAll(async () => {
    const skill = async (normalizedName: string) =>
      (await prisma.skill.findUniqueOrThrow({ where: { normalizedName } })).id;
    const topic = async (normalizedName: string) =>
      (await prisma.topic.findUniqueOrThrow({ where: { normalizedName } })).id;

    jsSkillId = await skill('javascript');
    sqlSkillId = await skill('sql');
    tsSkillId = await skill('typescript');
    dsSkillId = await skill('data structures');
    promisesTopicId = await topic('promises');
    closuresTopicId = await topic('closures');
    fundamentalsTopicId = await topic('fundamentals');
    joinsTopicId = await topic('joins');
    selectTopicId = await topic('select');
    arraysTopicId = await topic('arrays');

    const frontend = await prisma.role.findUniqueOrThrow({ where: { slug: 'frontend-engineer' } });
    const fskill = await prisma.skill.create({
      data: {
        slug: S('fskill'),
        name: `Qb5b Fskill ${TS}`,
        normalizedName: S('fskill'),
        description: 'QB-5B isolated fixture skill',
        status: TaxonomyStatus.ACTIVE,
      },
    });
    fskillId = fskill.id;
    await prisma.roleSkill.create({ data: { roleId: frontend.id, skillId: fskill.id } });
    const ftopic = await prisma.topic.create({
      data: {
        slug: S('ftopic'),
        name: `Qb5b Ftopic ${TS}`,
        normalizedName: S('ftopic'),
        status: TaxonomyStatus.ACTIVE,
      },
    });
    ftopicId = ftopic.id;
    await prisma.skillTopic.create({ data: { skillId: fskill.id, topicId: ftopic.id } });

    fixtureIds.F1 = await makeQuestion({
      prompt: P('fixture one promises easy'),
      type: QuestionType.MCQ,
      difficulty: Difficulty.EASY,
      skillIds: [fskillId, jsSkillId],
      topicIds: [ftopicId, promisesTopicId],
      explanation: 'F1 explanation',
      estimatedSeconds: 60,
    });
    fixtureIds.F2 = await makeQuestion({
      prompt: P('fixture two closures medium'),
      type: QuestionType.MCQ,
      difficulty: Difficulty.MEDIUM,
      skillIds: [fskillId, jsSkillId],
      topicIds: [ftopicId, closuresTopicId],
      explanation: 'F2 explanation',
    });
    fixtureIds.F3 = await makeQuestion({
      prompt: P('fixture three joins technical hard'),
      type: QuestionType.TECHNICAL,
      difficulty: Difficulty.HARD,
      skillIds: [fskillId, sqlSkillId],
      topicIds: [ftopicId, joinsTopicId],
      explanation: 'F3 explanation',
      estimatedSeconds: 300,
    });
    fixtureIds.F4 = await makeQuestion({
      prompt: P('fixture four arrays coding medium'),
      type: QuestionType.CODING,
      difficulty: Difficulty.MEDIUM,
      skillIds: [fskillId, dsSkillId],
      topicIds: [ftopicId, arraysTopicId],
      explanation: 'F4 explanation',
      codingProblemSlug: 'two-sum',
    });
    fixtureIds.F5 = await makeQuestion({
      prompt: P('fixture five select easy'),
      type: QuestionType.MCQ,
      difficulty: Difficulty.EASY,
      skillIds: [fskillId, sqlSkillId],
      topicIds: [ftopicId, selectTopicId],
      explanation: 'F5 explanation',
      estimatedSeconds: 60,
    });
    fixtureIds.F6 = await makeQuestion({
      prompt: P('fixture six multisKill fundamentals medium'),
      type: QuestionType.MCQ,
      difficulty: Difficulty.MEDIUM,
      skillIds: [fskillId, jsSkillId, tsSkillId],
      topicIds: [ftopicId, fundamentalsTopicId],
      explanation: 'F6 explanation',
      estimatedSeconds: 90,
    });
    for (const [key, status] of [
      ['F7', QuestionStatus.DRAFT],
      ['F8', QuestionStatus.REVIEW],
      ['F9', QuestionStatus.RETIRED],
      ['F10', QuestionStatus.REJECTED],
    ] as const) {
      fixtureIds[key] = await makeQuestion({
        prompt: P(`fixture ${key.toLowerCase()} status probe`),
        type: QuestionType.MCQ,
        difficulty: Difficulty.EASY,
        status,
        skillIds: [fskillId, jsSkillId],
        topicIds: [ftopicId, fundamentalsTopicId],
      });
    }
  }, 120000);

  afterAll(async () => {
    await prisma.question.deleteMany({ where: { prompt: { startsWith: `QB5B-${TS} ` } } });
    await prisma.skill.deleteMany({ where: { slug: { startsWith: `qb5b-${TS}-` } } });
    await prisma.topic.deleteMany({ where: { slug: { startsWith: `qb5b-${TS}-` } } });
    await prisma.role.deleteMany({ where: { slug: { startsWith: `qb5b-${TS}-` } } });
    await prisma.$disconnect();
  });

  const base = {
    roleSlug: 'frontend-engineer',
    interviewType: 'MIXED' as const,
    seed: 42,
  };

  it('selects role-reachable ACTIVE questions (13)', async () => {
    const result = await selectionService.selectFromBank({
      ...base,
      count: 2,
      difficultyMode: 'EASY',
      skillSlugs: [S('fskill')],
      topicSlugs: [S('ftopic')],
      questionTypes: [QuestionType.MCQ],
    });
    expect(result.selected).toHaveLength(2);
    expect(result.poolStats.eligible).toBeGreaterThanOrEqual(2);
    expect(result.seed).toBe(42);
  });

  it('rejects unknown and disabled roles (14)', async () => {
    await expect(
      selectionService.selectFromBank({ ...base, count: 1, difficultyMode: 'EASY', roleSlug: 'no-such-role' }),
    ).rejects.toThrow(InvalidRoleError);
    const slug = S('disabled-role');
    const role = await prisma.role.create({
      data: { slug, name: `Qb5b Disabled ${TS}`, normalizedName: slug, status: TaxonomyStatus.DISABLED },
    });
    try {
      await expect(
        selectionService.selectFromBank({ ...base, count: 1, difficultyMode: 'EASY', roleSlug: slug }),
      ).rejects.toThrow(InvalidRoleError);
    } finally {
      await prisma.role.delete({ where: { id: role.id } });
    }
  });

  it('requires canonical slugs, not display names (18)', async () => {
    await expect(
      selectionService.selectFromBank({ ...base, count: 1, difficultyMode: 'EASY', roleSlug: 'Frontend Engineer' }),
    ).rejects.toThrow(InvalidRoleError);
  });

  it('rejects invalid request shapes', async () => {
    await expect(
      selectionService.selectFromBank({ ...base, count: 0, difficultyMode: 'EASY' }),
    ).rejects.toThrow(InvalidSelectionRequestError);
    await expect(
      selectionService.selectFromBank({ ...base, count: 2, difficultyMode: 'EXTREME' as never }),
    ).rejects.toThrow(InvalidSelectionRequestError);
  });

  it('excludes DRAFT/REVIEW/RETIRED/REJECTED questions (15-18)', async () => {
    const result = await selectionService.selectFromBank({
      ...base,
      count: 4,
      difficultyMode: 'MIXED',
      skillSlugs: [S('fskill')],
      topicSlugs: [S('ftopic')],
      questionTypes: [QuestionType.MCQ],
    });
    const ids = result.selected.map((s) => s.questionId);
    expect(ids).toHaveLength(4);
    expect(ids).not.toContain(fixtureIds.F7);
    expect(ids).not.toContain(fixtureIds.F8);
    expect(ids).not.toContain(fixtureIds.F9);
    expect(ids).not.toContain(fixtureIds.F10);
    expect(ids).toContain(fixtureIds.F6);
  });

  it('applies ANY skill semantics across real skills (19)', async () => {
    // Pin the real-bank pool down to each fixture to prove ANY-membership
    // deterministically regardless of curated pool size. Full-stack owns
    // both JavaScript and SQL.
    for (const target of [fixtureIds.F1, fixtureIds.F5]) {
      const pool = await prisma.question.findMany({
        where: {
          status: QuestionStatus.ACTIVE,
          type: QuestionType.MCQ,
          questionSkills: { some: { skill: { slug: { in: ['javascript', 'sql'] } } } },
        },
        select: { id: true },
      });
      const exclude = pool.map((p) => p.id).filter((id) => id !== target);
      const result = await selectionService.selectFromBank({
        roleSlug: 'full-stack-developer',
        count: 1,
        difficultyMode: 'MIXED',
        interviewType: 'MIXED',
        skillSlugs: ['javascript', 'sql'],
        questionTypes: [QuestionType.MCQ],
        excludeQuestionIds: exclude,
        seed: 3,
      });
      expect(result.selected.map((s) => s.questionId)).toEqual([target]);
    }
  });

  it('rejects unknown, foreign-role and disabled skills (20-22)', async () => {
    const req = { ...base, count: 1, difficultyMode: 'EASY' as const };
    await expect(select(req, ['no-such-skill'])).rejects.toThrow(InvalidSkillError);
    const otherRole = await prisma.role.create({
      data: { slug: S('other-role'), name: `Qb5b Other ${TS}`, normalizedName: S('other-role'), status: TaxonomyStatus.ACTIVE },
    });
    const otherSkill = await prisma.skill.create({
      data: { slug: S('other-skill'), name: `Qb5b Other Skill ${TS}`, normalizedName: S('other-skill'), status: TaxonomyStatus.ACTIVE },
    });
    await prisma.roleSkill.create({ data: { roleId: otherRole.id, skillId: otherSkill.id } });
    try {
      await expect(select(req, [S('other-skill')])).rejects.toThrow(InvalidSkillError);
    } finally {
      await prisma.skill.delete({ where: { id: otherSkill.id } });
      await prisma.role.delete({ where: { id: otherRole.id } });
    }
    const disabled = await prisma.skill.create({
      data: { slug: S('disabled-skill'), name: `Qb5b Disabled Skill ${TS}`, normalizedName: S('disabled-skill'), status: TaxonomyStatus.DISABLED },
    });
    try {
      await expect(select(req, [S('disabled-skill')])).rejects.toThrow(InvalidSkillError);
    } finally {
      await prisma.skill.delete({ where: { id: disabled.id } });
    }

    async function select(r: typeof req, skillSlugs: string[]) {
      return selectionService.selectFromBank({ ...r, skillSlugs, questionTypes: [QuestionType.MCQ] });
    }
  });

  it('filters topics and rejects unknown, disabled and incoherent topics (24-27)', async () => {
    const pool = await prisma.question.findMany({
      where: {
        status: QuestionStatus.ACTIVE,
        type: QuestionType.MCQ,
        questionSkills: { some: { skill: { slug: 'javascript' } } },
        questionTopics: { some: { topic: { slug: { in: ['promises', 'closures'] } } } },
      },
      select: { id: true },
    });
    const exclude = pool.map((p) => p.id).filter((id) => id !== fixtureIds.F1 && id !== fixtureIds.F2);
    const result = await selectionService.selectFromBank({
      ...base,
      count: 2,
      difficultyMode: 'MIXED',
      skillSlugs: ['javascript'],
      topicSlugs: ['promises', 'closures'],
      questionTypes: [QuestionType.MCQ],
      excludeQuestionIds: exclude,
      seed: 11,
    });
    expect(new Set(result.selected.map((s) => s.questionId))).toEqual(
      new Set([fixtureIds.F1, fixtureIds.F2]),
    );

    await expect(
      selectionService.selectFromBank({
        ...base, count: 1, difficultyMode: 'EASY', topicSlugs: ['no-such-topic'], questionTypes: [QuestionType.MCQ],
      }),
    ).rejects.toThrow(InvalidTopicError);

    const disabled = await prisma.topic.create({
      data: { slug: S('disabled-topic'), name: `Qb5b Disabled Topic ${TS}`, normalizedName: S('disabled-topic'), status: TaxonomyStatus.DISABLED },
    });
    try {
      await expect(
        selectionService.selectFromBank({
          ...base, count: 1, difficultyMode: 'EASY', topicSlugs: [S('disabled-topic')], questionTypes: [QuestionType.MCQ],
        }),
      ).rejects.toThrow(InvalidTopicError);
    } finally {
      await prisma.topic.delete({ where: { id: disabled.id } });
    }

    await expect(
      selectionService.selectFromBank({
        ...base, count: 1, difficultyMode: 'EASY', skillSlugs: ['javascript'], topicSlugs: [S('ftopic')], questionTypes: [QuestionType.MCQ],
      }),
    ).rejects.toThrow(IncoherentTaxonomyError);
  });

  it('supports explicit MCQ-only and CODING selection with allowCoding gate (28-29, 32)', async () => {
    const mcq = await selectionService.selectFromBank({
      roleSlug: 'software-engineer',
      count: 1,
      difficultyMode: 'MIXED',
      interviewType: 'TECHNICAL',
      skillSlugs: ['data-structures'],
      topicSlugs: ['arrays'],
      questionTypes: [QuestionType.CODING],
      allowCoding: true,
      seed: 7,
    });
    expect(mcq.selected.map((s) => s.questionId)).toEqual([fixtureIds.F4]);
    expect(mcq.selected.every((s) => s.type === QuestionType.CODING)).toBe(true);

    const denied = await selectionService.selectFromBank({
      roleSlug: 'software-engineer',
      count: 4,
      difficultyMode: 'MIXED',
      interviewType: 'TECHNICAL',
      skillSlugs: ['data-structures'],
      topicSlugs: ['arrays'],
      seed: 7,
    });
    expect(denied.selected.map((s) => s.questionId)).not.toContain(fixtureIds.F4);
  });

  it('applies TECHNICAL and MIXED default type mappings (30-31)', async () => {
    const technical = await selectionService.selectFromBank({
      roleSlug: 'software-engineer',
      count: 10,
      difficultyMode: 'MIXED',
      interviewType: 'TECHNICAL',
      skillSlugs: ['data-structures'],
      allowCoding: true,
      seed: 11,
    });
    expect(technical.selected.every((s) => s.type !== QuestionType.BEHAVIORAL)).toBe(true);

    const mixed = await selectionService.selectFromBank({
      ...base,
      count: 4,
      difficultyMode: 'MIXED',
      skillSlugs: [S('fskill')],
      topicSlugs: [S('ftopic')],
      questionTypes: [QuestionType.MCQ],
    });
    expect(mixed.selected).toHaveLength(4);
  });

  it('never duplicates multi-skill questions (23)', async () => {
    const pool = await prisma.question.findMany({
      where: {
        status: QuestionStatus.ACTIVE,
        type: QuestionType.MCQ,
        questionSkills: { some: { skill: { slug: { in: ['javascript', 'typescript'] } } } },
        questionTopics: { some: { topic: { slug: 'fundamentals' } } },
      },
      select: { id: true },
    });
    const exclude = pool.map((p) => p.id).filter((id) => id !== fixtureIds.F6);
    const result = await selectionService.selectFromBank({
      ...base,
      count: 1,
      difficultyMode: 'MIXED',
      skillSlugs: ['javascript', 'typescript'],
      topicSlugs: ['fundamentals'],
      questionTypes: [QuestionType.MCQ],
      excludeQuestionIds: exclude,
      seed: 21,
    });
    expect(result.selected.map((s) => s.questionId)).toEqual([fixtureIds.F6]);
  });

  it('honors exclusions before selection (33-35)', async () => {
    const poolFilter = {
      ...base,
      difficultyMode: 'MIXED' as const,
      skillSlugs: [S('fskill')],
      questionTypes: [QuestionType.MCQ] as QuestionType[],
      seed: 1,
    };
    const excluded = await selectionService.selectFromBank({
      ...poolFilter,
      count: 3,
      excludeQuestionIds: [fixtureIds.F1],
    });
    expect(excluded.selected.map((s) => s.questionId)).not.toContain(fixtureIds.F1);
    expect(excluded.selected).toHaveLength(3);

    const unknown = await selectionService.selectFromBank({
      ...poolFilter,
      count: 4,
      excludeQuestionIds: ['00000000-0000-0000-0000-000000000000'],
    });
    expect(unknown.selected).toHaveLength(4);

    await expect(
      selectionService.selectFromBank({
        ...poolFilter,
        count: 4,
        excludeQuestionIds: [fixtureIds.F1, fixtureIds.F2, fixtureIds.F5, fixtureIds.F6],
      }),
    ).rejects.toThrow(InsufficientPoolError);
  });

  it('returns structured insufficient pool without padding (46-48)', async () => {
    const error = await selectionService
      .selectFromBank({
        ...base,
        count: 99,
        difficultyMode: 'MIXED',
        skillSlugs: [S('fskill')],
        questionTypes: [QuestionType.MCQ],
        seed: 1,
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(InsufficientPoolError);
    const details = (error as InsufficientPoolError).details as { requested: number; eligible: number };
    expect(details.requested).toBe(99);
    expect(details.eligible).toBeLessThan(99);
    expect((error as InsufficientPoolError).code).toBe('INSUFFICIENT_QUESTION_POOL');
  });

  it('is deterministic per seed across runs (36, 38)', async () => {
    const req = {
      ...base,
      count: 3,
      difficultyMode: 'MIXED' as const,
      skillSlugs: [S('fskill')],
      questionTypes: [QuestionType.MCQ] as QuestionType[],
      seed: 42,
    };
    const first = await selectionService.selectFromBank(req);
    const second = await selectionService.selectFromBank(req);
    expect(second.selected.map((s) => s.questionId)).toEqual(first.selected.map((s) => s.questionId));
    expect(second.selected.map((s) => s.order)).toEqual([1, 2, 3]);

    const other = await selectionService.selectFromBank({ ...req, seed: 43 });
    expect(other.selected).toHaveLength(3);
    expect(other.poolStats.eligible).toBe(first.poolStats.eligible);
  });

  it('builds frozen snapshots with provenance and fallbacks (39-45)', async () => {
    const result = await selectionService.selectFromBank({
      ...base,
      count: 1,
      difficultyMode: 'MEDIUM',
      skillSlugs: [S('fskill')],
      topicSlugs: [S('ftopic')],
      questionTypes: [QuestionType.MCQ],
      excludeQuestionIds: [fixtureIds.F1, fixtureIds.F5, fixtureIds.F6],
      seed: 5,
    });
    expect(result.selected).toHaveLength(1);
    const item = result.selected[0]!;
    expect(item.questionId).toBe(fixtureIds.F2);
    expect(item.snapshot.title).toContain('closures medium');
    expect(item.snapshot.description).not.toContain('F2 explanation');
    expect(item.snapshot.metadata).toMatchObject({ interviewerNote: 'F2 explanation' });
    expect(item.snapshot.difficulty).toBe(Difficulty.MEDIUM);
    expect(item.snapshot.expectedDurationSeconds).toBe(120);
    expect(item.snapshot.sourceQuestionId).toBe(fixtureIds.F2);
    expect(item.snapshot.sourceVersion).toBe(1);
    expect(item.snapshot.metadata).toMatchObject({ expectedAnswer: null });
    expect(item.order).toBe(1);
  });

  it('enforces maxPerSkill deterministically or reports insufficiency (diversity)', async () => {
    await expect(
      selectionService.selectFromBank({
        ...base,
        count: 3,
        difficultyMode: 'MIXED',
        skillSlugs: [S('fskill')],
        questionTypes: [QuestionType.MCQ],
        diversity: { maxPerSkill: 1 },
        seed: 9,
      }),
    ).rejects.toThrow(InsufficientPoolError);

    const relaxed = await selectionService.selectFromBank({
      ...base,
      count: 3,
      difficultyMode: 'MIXED',
      skillSlugs: [S('fskill')],
      questionTypes: [QuestionType.MCQ],
      diversity: { maxPerSkill: 10 },
      seed: 9,
    });
    expect(relaxed.selected).toHaveLength(3);
  });
});
