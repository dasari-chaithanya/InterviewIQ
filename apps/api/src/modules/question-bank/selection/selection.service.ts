import {
  InterviewType,
  Prisma,
  QuestionStatus,
  QuestionType,
  TaxonomyStatus,
} from '@prisma/client';
import { prisma } from '../../../config/database';
import { applyDifficultyPolicy } from './difficulty.util';
import { deriveSeed, normalizeSeed, seededShuffle } from './selection.util';
import { buildSnapshot } from './snapshot.builder';
import {
  IncoherentTaxonomyError,
  InsufficientPoolError,
  InvalidRoleError,
  InvalidSelectionRequestError,
  InvalidSkillError,
  InvalidTopicError,
} from './selection.errors';
import type {
  EligibleCandidate,
  SelectedItem,
  SelectionRequest,
  SelectionResult,
} from './selection.types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Default Question.type eligibility per backend interview type (QB-5A Â§7). */
export const INTERVIEW_TYPE_QUESTION_TYPES: Record<InterviewType, QuestionType[]> = {
  [InterviewType.BEHAVIORAL]: [QuestionType.BEHAVIORAL],
  [InterviewType.TECHNICAL]: [
    QuestionType.TECHNICAL,
    QuestionType.SHORT_ANSWER,
    QuestionType.SCENARIO,
    QuestionType.SYSTEM_DESIGN,
    QuestionType.SQL,
    QuestionType.CODING,
    QuestionType.MCQ,
  ],
  [InterviewType.MIXED]: [
    QuestionType.MCQ,
    QuestionType.SHORT_ANSWER,
    QuestionType.TECHNICAL,
    QuestionType.BEHAVIORAL,
    QuestionType.SCENARIO,
    QuestionType.CODING,
    QuestionType.SYSTEM_DESIGN,
    QuestionType.SQL,
  ],
};

const VALID_MODES = ['EASY', 'MEDIUM', 'HARD', 'MIXED'] as const;

export class SelectionService {
  /**
   * Pure selection (reads only, no writes): validate -> resolve taxonomy ->
   * eligible pool -> difficulty -> diversity -> seeded shuffle -> snapshots.
   * QB-5C wraps the returned snapshots in its session transaction.
   */
  async selectFromBank(request: SelectionRequest): Promise<SelectionResult> {
    this.validateInvariants(request);

    const role = await prisma.role.findUnique({ where: { slug: request.roleSlug } });
    if (!role || role.status !== TaxonomyStatus.ACTIVE) {
      throw new InvalidRoleError(request.roleSlug);
    }

    const skillIds = await this.resolveSkills(request.skillSlugs ?? [], role.id, request.roleSlug);
    await this.resolveTopics(request.topicSlugs ?? [], skillIds, role.id);

    const questionTypes = this.resolveQuestionTypes(request);
    const excludeIds = (request.excludeQuestionIds ?? []).filter((id) => UUID_RE.test(id));

    const where: Prisma.QuestionWhereInput = {
      status: QuestionStatus.ACTIVE,
      type: { in: questionTypes },
      ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
      questionSkills: {
        some: {
          ...(skillIds ? { skillId: { in: skillIds } } : {}),
          skill: {
            status: TaxonomyStatus.ACTIVE,
            roleSkills: { some: { roleId: role.id } },
          },
        },
      },
      ...(request.topicSlugs && request.topicSlugs.length > 0
        ? { questionTopics: { some: { topic: { slug: { in: request.topicSlugs } } } } }
        : {}),
    };

    const rows = await prisma.question.findMany({
      where,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        prompt: true,
        type: true,
        difficulty: true,
        estimatedSeconds: true,
        expectedAnswer: true,
        rubric: true,
        explanation: true,
        codingProblemSlug: true,
        version: true,
        questionSkills: { select: { skill: { select: { slug: true } } } },
        questionTopics: { select: { topic: { select: { slug: true } } } },
      },
    });

    // Defensive dedupe by Question.id (multi-skill reachability).
    const seen = new Set<string>();
    const candidates: EligibleCandidate[] = [];
    const byId = new Map<string, (typeof rows)[number]>();
    const candidateById = new Map<string, EligibleCandidate>();
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      byId.set(row.id, row);
      const candidate: EligibleCandidate = {
        id: row.id,
        difficulty: row.difficulty,
        type: row.type,
        skillSlugs: row.questionSkills.map((qs) => qs.skill.slug).sort(),
        topicSlugs: row.questionTopics.map((qt) => qt.topic.slug).sort(),
      };
      candidates.push(candidate);
      candidateById.set(row.id, candidate);
    }

    const seed = normalizeSeed(request.seed);
    const poolContext = {
      roleSlug: request.roleSlug,
      questionTypes: questionTypes.map(String),
      skillSlugs: request.skillSlugs ?? [],
      topicSlugs: request.topicSlugs ?? [],
    };

    const takenIds = applyDifficultyPolicy(candidates, {
      mode: request.difficultyMode,
      distribution: request.difficultyDistribution,
      count: request.count,
      seed,
      diversity: request.diversity,
      primarySkillOf: (id) => candidateById.get(id)?.skillSlugs[0],
      context: poolContext,
    });

    const orderedIds = takenIds;
    const finalIds = seededShuffle(orderedIds, deriveSeed(seed, 0x51ab));

    const selected: SelectedItem[] = finalIds.map((id, index) => {
      const row = byId.get(id)!;
      const candidate = candidateById.get(id)!;
      return {
        questionId: id,
        difficulty: row.difficulty,
        type: row.type,
        skillSlugs: candidate.skillSlugs,
        topicSlugs: candidate.topicSlugs,
        order: index + 1,
        snapshot: buildSnapshot(
          {
            id: row.id,
            prompt: row.prompt,
            type: row.type,
            difficulty: row.difficulty,
            estimatedSeconds: row.estimatedSeconds,
            expectedAnswer: row.expectedAnswer,
            rubric: row.rubric,
            explanation: row.explanation,
            codingProblemSlug: row.codingProblemSlug,
            version: row.version,
            skillSlugs: candidate.skillSlugs,
            topicSlugs: candidate.topicSlugs,
          },
          { order: index + 1, roleSlug: request.roleSlug, seed },
        ),
      };
    });

    return {
      seed,
      selected,
      poolStats: {
        eligible: candidates.length,
        requested: request.count,
        excluded: excludeIds.length,
        roleSlug: request.roleSlug,
      },
    };
  }

  private validateInvariants(request: SelectionRequest): void {
    if (!request.roleSlug || typeof request.roleSlug !== 'string' || !request.roleSlug.trim()) {
      throw new InvalidRoleError(String(request.roleSlug));
    }
    if (!Number.isInteger(request.count) || request.count < 1) {
      throw new InvalidSelectionRequestError('Selection count must be a positive integer');
    }
    if (!VALID_MODES.includes(request.difficultyMode)) {
      throw new InvalidSelectionRequestError(
        `difficultyMode must be one of ${VALID_MODES.join(', ')}`,
      );
    }
    if (!Object.values(InterviewType).includes(request.interviewType)) {
      throw new InvalidSelectionRequestError('interviewType must be a valid InterviewType');
    }
    if (!Number.isFinite(request.seed)) {
      throw new InvalidSelectionRequestError('seed must be a finite number');
    }
    if (
      request.diversity?.maxPerSkill !== undefined &&
      (!Number.isInteger(request.diversity.maxPerSkill) || request.diversity.maxPerSkill < 1)
    ) {
      throw new InvalidSelectionRequestError('diversity.maxPerSkill must be a positive integer');
    }
  }

  /** Returns null when no skill filter was supplied (all role skills apply). */
  private async resolveSkills(skillSlugs: string[], roleId: string, roleSlug: string): Promise<string[] | null> {
    if (skillSlugs.length === 0) return null;
    const unique = [...new Set(skillSlugs)];
    const skills = await prisma.skill.findMany({ where: { slug: { in: unique } } });
    const found = new Map(skills.map((s) => [s.slug, s]));
    for (const slug of unique) {
      const skill = found.get(slug);
      if (!skill) throw new InvalidSkillError(`Skill "${slug}" does not exist`, { skillSlug: slug });
      if (skill.status !== TaxonomyStatus.ACTIVE) {
        throw new InvalidSkillError(`Skill "${slug}" is disabled`, { skillSlug: slug });
      }
    }
    const links = await prisma.roleSkill.findMany({
      where: { roleId, skillId: { in: skills.map((s) => s.id) } },
    });
    const linked = new Set(links.map((l) => l.skillId));
    for (const skill of skills) {
      if (!linked.has(skill.id)) {
        throw new InvalidSkillError(`Skill "${skill.slug}" does not belong to role "${roleSlug}"`, {
          skillSlug: skill.slug,
          roleSlug,
        });
      }
    }
    return skills.map((s) => s.id);
  }

  private async resolveTopics(topicSlugs: string[], skillIds: string[] | null, roleId: string): Promise<void> {
    if (topicSlugs.length === 0) return;
    const unique = [...new Set(topicSlugs)];
    const topics = await prisma.topic.findMany({ where: { slug: { in: unique } } });
    const found = new Map(topics.map((t) => [t.slug, t]));
    for (const slug of unique) {
      const topic = found.get(slug);
      if (!topic) throw new InvalidTopicError(`Topic "${slug}" does not exist`, { topicSlug: slug });
      if (topic.status !== TaxonomyStatus.ACTIVE) {
        throw new InvalidTopicError(`Topic "${slug}" is disabled`, { topicSlug: slug });
      }
    }
    // Coherence scope: selected skills when given, otherwise all role skills.
    let scopeSkillIds = skillIds;
    if (!scopeSkillIds) {
      const roleSkills = await prisma.roleSkill.findMany({ where: { roleId } });
      scopeSkillIds = roleSkills.map((rs) => rs.skillId);
    }
    const mappings = await prisma.skillTopic.findMany({
      where: { skillId: { in: scopeSkillIds }, topicId: { in: topics.map((t) => t.id) } },
    });
    const covered = new Set(mappings.map((m) => m.topicId));
    for (const topic of topics) {
      if (!covered.has(topic.id)) {
        throw new IncoherentTaxonomyError(
          `Topic "${topic.slug}" does not belong to the selected skill scope`,
        );
      }
    }
  }

  private resolveQuestionTypes(request: SelectionRequest): QuestionType[] {
    if (request.questionTypes && request.questionTypes.length > 0) {
      const valid = new Set(Object.values(QuestionType));
      for (const type of request.questionTypes) {
        if (!valid.has(type)) {
          throw new InvalidSelectionRequestError(`Invalid question type: ${String(type)}`);
        }
      }
      const types = [...new Set(request.questionTypes)];
      return request.allowCoding === true ? types : types.filter((t) => t !== QuestionType.CODING);
    }
    const mapped = INTERVIEW_TYPE_QUESTION_TYPES[request.interviewType] ?? [];
    return request.allowCoding === true ? mapped : mapped.filter((t) => t !== QuestionType.CODING);
  }
}

export const selectionService = new SelectionService();
