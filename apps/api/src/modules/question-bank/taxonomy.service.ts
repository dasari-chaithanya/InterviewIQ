import { prisma } from '../../config/database';
import { TaxonomyStatus } from '@prisma/client';
import { ValidationError } from '../../common/errors';
import {
  normalizeTaxonomyName,
  slugifyTaxonomyName,
  formatCanonicalTaxonomyName,
  validateTaxonomyName,
} from './taxonomy.util';
import { INITIAL_ROLES, INITIAL_SKILLS, SKILL_TOPICS, ROLE_SKILLS } from './taxonomy.constants';

export class TaxonomyService {
  normalizeName = normalizeTaxonomyName;
  slugify = slugifyTaxonomyName;
  formatCanonicalName = formatCanonicalTaxonomyName;

  private async upsertRole(name: string, description?: string) {
    const validated = validateTaxonomyName(name, 'Role name');
    const normalized = normalizeTaxonomyName(validated);
    const slug = slugifyTaxonomyName(validated);
    if (!slug) throw new ValidationError('Role name must produce a valid slug');
    const canonical = formatCanonicalTaxonomyName(validated);

    // Reuse by normalized identity first (case/whitespace-safe)
    const byNormalized = await prisma.role.findUnique({ where: { normalizedName: normalized } });
    if (byNormalized) return byNormalized;

    // Guard slug collisions mapping to a different record
    const bySlug = await prisma.role.findUnique({ where: { slug } });
    if (bySlug) return bySlug;

    return prisma.role.upsert({
      where: { normalizedName: normalized },
      create: {
        slug,
        name: canonical,
        normalizedName: normalized,
        description,
        status: TaxonomyStatus.ACTIVE,
      },
      update: {},
    });
  }

  private async upsertSkill(name: string, description?: string) {
    const validated = validateTaxonomyName(name, 'Skill name');
    const normalized = normalizeTaxonomyName(validated);
    const slug = slugifyTaxonomyName(validated);
    if (!slug) throw new ValidationError('Skill name must produce a valid slug');
    const canonical = formatCanonicalTaxonomyName(validated);

    const byNormalized = await prisma.skill.findUnique({ where: { normalizedName: normalized } });
    if (byNormalized) return byNormalized;
    const bySlug = await prisma.skill.findUnique({ where: { slug } });
    if (bySlug) return bySlug;

    return prisma.skill.upsert({
      where: { normalizedName: normalized },
      create: {
        slug,
        name: canonical,
        normalizedName: normalized,
        description,
        status: TaxonomyStatus.ACTIVE,
      },
      update: {},
    });
  }

  private async upsertTopic(name: string) {
    const validated = validateTaxonomyName(name, 'Topic name');
    const normalized = normalizeTaxonomyName(validated);
    const slug = slugifyTaxonomyName(validated);
    if (!slug) throw new ValidationError('Topic name must produce a valid slug');
    const canonical = formatCanonicalTaxonomyName(validated);

    const byNormalized = await prisma.topic.findUnique({ where: { normalizedName: normalized } });
    if (byNormalized) return byNormalized;
    const bySlug = await prisma.topic.findUnique({ where: { slug } });
    if (bySlug) return bySlug;

    return prisma.topic.upsert({
      where: { normalizedName: normalized },
      create: {
        slug,
        name: canonical,
        normalizedName: normalized,
        status: TaxonomyStatus.ACTIVE,
      },
      update: {},
    });
  }

  async listActiveRoles(search?: string) {
    const q = search ? normalizeTaxonomyName(search) : '';
    return prisma.role.findMany({
      where: {
        status: TaxonomyStatus.ACTIVE,
        ...(q ? { normalizedName: { contains: q } } : {}),
      },
      orderBy: { name: 'asc' },
      select: { slug: true, name: true, description: true, status: true },
    });
  }

  async listActiveSkillsForRole(roleSlug: string) {
    const normalized = normalizeTaxonomyName(roleSlug);
    const slug = slugifyTaxonomyName(roleSlug);
    const role = await prisma.role.findFirst({
      where: {
        status: TaxonomyStatus.ACTIVE,
        OR: [{ slug: slug || normalized }, { normalizedName: normalized }, { slug: normalized }],
      },
    });
    if (!role) return [];
    const links = await prisma.roleSkill.findMany({
      where: { roleId: role.id, skill: { status: TaxonomyStatus.ACTIVE } },
      include: { skill: { select: { slug: true, name: true, description: true, status: true } } },
      orderBy: { skill: { name: 'asc' } },
    });
    return links.map((l) => l.skill);
  }

  async listActiveTopicsForSkill(skillSlug: string) {
    const normalized = normalizeTaxonomyName(skillSlug);
    const slug = slugifyTaxonomyName(skillSlug);
    const skill = await prisma.skill.findFirst({
      where: {
        status: TaxonomyStatus.ACTIVE,
        OR: [{ slug: slug || normalized }, { normalizedName: normalized }, { slug: normalized }],
      },
    });
    if (!skill) return [];
    const links = await prisma.skillTopic.findMany({
      where: { skillId: skill.id, topic: { status: TaxonomyStatus.ACTIVE } },
      include: { topic: { select: { slug: true, name: true, description: true, status: true } } },
      orderBy: { topic: { name: 'asc' } },
    });
    return links.map((l) => l.topic);
  }

  /**
   * Deterministic idempotent seed. Safe to run twice. Never destroys records,
   * never reactivates DISABLED rows, never creates duplicates.
   */
  async seedInitialTaxonomy() {
    // Roles
    const roleByName = new Map<string, { id: string }>();
    for (const r of INITIAL_ROLES) {
      const row = await this.upsertRole(r.name, r.description);
      roleByName.set(normalizeTaxonomyName(r.name), row);
    }

    // Skills
    const skillByName = new Map<string, { id: string }>();
    for (const s of INITIAL_SKILLS) {
      const row = await this.upsertSkill(s.name, s.description);
      skillByName.set(normalizeTaxonomyName(s.name), row);
    }

    // Topics (union of all SKILL_TOPICS values)
    const topicByName = new Map<string, { id: string }>();
    const allTopics = new Set<string>();
    for (const list of Object.values(SKILL_TOPICS)) for (const t of list) allTopics.add(t);
    for (const t of allTopics) {
      const row = await this.upsertTopic(t);
      topicByName.set(normalizeTaxonomyName(t), row);
    }

    // RoleSkill links (idempotent)
    for (const [roleName, skillNames] of Object.entries(ROLE_SKILLS)) {
      const role = roleByName.get(normalizeTaxonomyName(roleName));
      if (!role) continue;
      for (const sn of skillNames) {
        const skill = skillByName.get(normalizeTaxonomyName(sn));
        if (!skill) continue;
        await prisma.roleSkill.upsert({
          where: { roleId_skillId: { roleId: role.id, skillId: skill.id } },
          create: { roleId: role.id, skillId: skill.id },
          update: {},
        });
      }
    }

    // SkillTopic links (idempotent)
    for (const [skillName, topicNames] of Object.entries(SKILL_TOPICS)) {
      const skill = skillByName.get(normalizeTaxonomyName(skillName));
      if (!skill) continue;
      for (const tn of topicNames) {
        const topic = topicByName.get(normalizeTaxonomyName(tn));
        if (!topic) continue;
        await prisma.skillTopic.upsert({
          where: { skillId_topicId: { skillId: skill.id, topicId: topic.id } },
          create: { skillId: skill.id, topicId: topic.id },
          update: {},
        });
      }
    }
  }
}

export const taxonomyService = new TaxonomyService();
