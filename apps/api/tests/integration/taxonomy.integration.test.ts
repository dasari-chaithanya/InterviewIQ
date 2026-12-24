import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/config/database';
import { taxonomyService } from '../../src/modules/question-bank/taxonomy.service';
import { TaxonomyStatus } from '@prisma/client';

describe('Taxonomy Foundation Integration Tests (QB-2)', () => {
  const user = {
    email: `taxonomy-user-${Date.now()}@example.com`,
    password: 'Password123!',
    firstName: 'Tax',
    lastName: 'Tester',
  };

  let token: string;
  let userId: string;
  let sessionId: string;
  let probeQuestionId: string;

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send(user);
    token = res.body.data.accessToken;
    userId = res.body.data.user.id;

    await taxonomyService.seedInitialTaxonomy();
    // Second run must be idempotent
    await taxonomyService.seedInitialTaxonomy();
  }, 120000);

  afterAll(async () => {
    if (sessionId) {
      await prisma.interviewAnswer.deleteMany({ where: { sessionId } });
      await prisma.interviewQuestion.deleteMany({ where: { sessionId } });
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    if (probeQuestionId) {
      await prisma.question.deleteMany({ where: { id: probeQuestionId } });
    }
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('seeds exactly 15 active roles', async () => {
    const count = await prisma.role.count({ where: { status: TaxonomyStatus.ACTIVE } });
    expect(count).toBe(15);
  });

  it('seeds reusable skills and coherent topics with mappings', async () => {
    const skillCount = await prisma.skill.count({ where: { status: TaxonomyStatus.ACTIVE } });
    const topicCount = await prisma.topic.count({ where: { status: TaxonomyStatus.ACTIVE } });
    const roleSkillCount = await prisma.roleSkill.count();
    const skillTopicCount = await prisma.skillTopic.count();

    expect(skillCount).toBeGreaterThanOrEqual(15);
    expect(topicCount).toBeGreaterThanOrEqual(20);
    expect(roleSkillCount).toBeGreaterThanOrEqual(60);
    expect(skillTopicCount).toBeGreaterThanOrEqual(60);

    // Reuse check: JavaScript linked to multiple roles, no duplicates
    const js = await prisma.skill.findUnique({ where: { normalizedName: 'javascript' } });
    expect(js).toBeDefined();
    const jsLinks = await prisma.roleSkill.count({ where: { skillId: js!.id } });
    expect(jsLinks).toBeGreaterThan(1);
    const jsDupes = await prisma.skill.count({ where: { normalizedName: 'javascript' } });
    expect(jsDupes).toBe(1);
  });

  it('retrieves skills by role and topics by skill', async () => {
    const skills = await taxonomyService.listActiveSkillsForRole('frontend-engineer');
    const names = skills.map((s) => s.name);
    expect(names).toContain('JavaScript');
    expect(names).toContain('React');

    const topics = await taxonomyService.listActiveTopicsForSkill('javascript');
    const topicNames = topics.map((t) => t.name);
    expect(topicNames).toContain('Promises');
    expect(topicNames).toContain('Event Loop');
  });

  it('prevents duplicate RoleSkill and SkillTopic relations', async () => {
    const role = await prisma.role.findUnique({ where: { normalizedName: 'frontend engineer' } });
    const skill = await prisma.skill.findUnique({ where: { normalizedName: 'javascript' } });
    await expect(
      prisma.roleSkill.create({ data: { roleId: role!.id, skillId: skill!.id } }),
    ).rejects.toThrow();

    const topic = await prisma.topic.findUnique({ where: { normalizedName: 'promises' } });
    const link = await prisma.skillTopic.findFirst({
      where: { skillId: skill!.id, topicId: topic!.id },
    });
    expect(link).toBeDefined();
    await expect(
      prisma.skillTopic.create({ data: { skillId: skill!.id, topicId: topic!.id } }),
    ).rejects.toThrow();
  });

  it('excludes DISABLED taxonomy from active queries without deleting', async () => {
    const skill = await prisma.skill.findUnique({ where: { normalizedName: 'javascript' } });
    await prisma.skill.update({ where: { id: skill!.id }, data: { status: TaxonomyStatus.DISABLED } });

    const skills = await taxonomyService.listActiveSkillsForRole('frontend-engineer');
    expect(skills.map((s) => s.name)).not.toContain('JavaScript');

    const apiRes = await request(app)
      .get('/api/v1/question-bank/skills')
      .query({ role: 'frontend-engineer' })
      .set('Authorization', `Bearer ${token}`);
    expect(apiRes.status).toBe(200);
    expect(apiRes.body.data.skills.map((s: { name: string }) => s.name)).not.toContain('JavaScript');

    await prisma.skill.update({ where: { id: skill!.id }, data: { status: TaxonomyStatus.ACTIVE } });
    const restored = await taxonomyService.listActiveSkillsForRole('frontend-engineer');
    expect(restored.map((s) => s.name)).toContain('JavaScript');
  });

  it('supports nullable InterviewQuestion provenance and leaves history untouched', async () => {
    const session = await prisma.interviewSession.create({
      data: {
        userId,
        title: 'QB-2 provenance check',
        role: 'Frontend Engineer',
        company: 'Acme',
        difficulty: 'MEDIUM',
        durationMinutes: 30,
        questionCount: 5,
        interviewType: 'TECHNICAL',
        status: 'DRAFT',
      },
    });
    sessionId = session.id;

    const q = await prisma.interviewQuestion.create({
      data: {
        sessionId,
        order: 1,
        type: 'Technical',
        title: 'Provenance check question',
        description: 'Content stays in InterviewQuestion.',
        difficulty: 'MEDIUM',
        expectedDurationSeconds: 120,
      },
    });
    expect(q.sourceQuestionId).toBeNull();
    expect(q.sourceVersion).toBeNull();

    // QB-3 enforces sourceQuestionId as a FK to Question.id, so provenance
    // must reference a real Question record instead of a fake id.
    const probe = await prisma.question.create({
      data: {
        prompt: `QB-2 taxonomy provenance probe ${Date.now()}`,
        normalizedPrompt: `qb-2 taxonomy provenance probe ${Date.now()}`,
        type: 'TECHNICAL',
        difficulty: 'MEDIUM',
      },
    });
    probeQuestionId = probe.id;

    const withSource = await prisma.interviewQuestion.create({
      data: {
        sessionId,
        order: 2,
        type: 'Technical',
        title: 'Second question',
        description: 'With provenance.',
        difficulty: 'MEDIUM',
        expectedDurationSeconds: 120,
        sourceQuestionId: probe.id,
        sourceVersion: probe.version,
      },
    });
    expect(withSource.sourceQuestionId).toBe(probe.id);
    expect(withSource.sourceVersion).toBe(probe.version);
  });

  it('exposes minimal read-only taxonomy APIs with auth', async () => {
    const unauth = await request(app).get('/api/v1/question-bank/roles');
    expect(unauth.status).toBe(401);

    const roles = await request(app)
      .get('/api/v1/question-bank/roles')
      .set('Authorization', `Bearer ${token}`);
    expect(roles.status).toBe(200);
    expect(roles.body.data.roles.length).toBe(15);

    const skills = await request(app)
      .get('/api/v1/question-bank/skills')
      .query({ role: 'frontend-engineer' })
      .set('Authorization', `Bearer ${token}`);
    expect(skills.status).toBe(200);
    expect(skills.body.data.skills.length).toBeGreaterThan(0);

    const topics = await request(app)
      .get('/api/v1/question-bank/topics')
      .query({ skill: 'javascript' })
      .set('Authorization', `Bearer ${token}`);
    expect(topics.status).toBe(200);
    expect(topics.body.data.topics.length).toBeGreaterThan(0);

    const missing = await request(app)
      .get('/api/v1/question-bank/skills')
      .set('Authorization', `Bearer ${token}`);
    expect(missing.status).toBe(400);
  });
});
