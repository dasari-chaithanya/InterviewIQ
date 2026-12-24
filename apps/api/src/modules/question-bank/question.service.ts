import {
  Difficulty,
  Prisma,
  QuestionStatus,
  QuestionType,
  TaxonomyStatus,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError, NotFoundError, ValidationError } from '../../common/errors/AppError';
import {
  AdminQuestionDTO,
  CandidateQuestionDTO,
  CreateQuestionInput,
  PaginatedResult,
  QuestionFilterQuery,
  UpdateQuestionInput,
} from './question.types';
import {
  FullQuestionRecord,
  normalizePrompt,
  toAdminDTO,
  toCandidateDTO,
  validateCreateQuestionInput,
  validateMCQStructure,
  validateUpdateQuestionInput,
} from './question.validation';

const questionInclude = {
  questionSkills: {
    include: { skill: true },
  },
  questionTopics: {
    include: { topic: true },
  },
} as const;

export class QuestionService {
  /**
   * Validates skill and topic existence, active status, and topic->skill coherence.
   */
  private async validateTaxonomy(skillIds?: string[], topicIds?: string[]): Promise<void> {
    if (skillIds && skillIds.length > 0) {
      const activeSkills = await prisma.skill.findMany({
        where: { id: { in: skillIds }, status: TaxonomyStatus.ACTIVE },
      });
      if (activeSkills.length !== skillIds.length) {
        throw new ValidationError('One or more referenced skills do not exist or are disabled');
      }
    }

    if (topicIds && topicIds.length > 0) {
      const activeTopics = await prisma.topic.findMany({
        where: { id: { in: topicIds }, status: TaxonomyStatus.ACTIVE },
      });
      if (activeTopics.length !== topicIds.length) {
        throw new ValidationError('One or more referenced topics do not exist or are disabled');
      }

      // Check taxonomy coherence: every topic must belong to at least one attached skill
      if (skillIds && skillIds.length > 0) {
        const mappings = await prisma.skillTopic.findMany({
          where: {
            skillId: { in: skillIds },
            topicId: { in: topicIds },
          },
        });
        const coveredTopicIds = new Set(mappings.map((m) => m.topicId));
        const uncoveredTopics = topicIds.filter((tId) => !coveredTopicIds.has(tId));
        if (uncoveredTopics.length > 0) {
          throw new ValidationError(
            'Inconsistent taxonomy: every attached topic must belong to at least one attached skill via SkillTopic',
          );
        }
      }
    }
  }

  /**
   * Validates CodingProblem existence for CODING question types.
   */
  private async validateCodingProblem(slug?: string | null): Promise<void> {
    if (!slug) {
      throw new ValidationError('CODING questions require a valid codingProblemSlug');
    }
    const problem = await prisma.codingProblem.findUnique({
      where: { slug },
    });
    if (!problem) {
      throw new ValidationError(`Referenced coding problem "${slug}" does not exist`);
    }
  }

  /**
   * Admin creates a new question in DRAFT status.
   */
  async createQuestion(input: CreateQuestionInput, createdById?: string): Promise<AdminQuestionDTO> {
    validateCreateQuestionInput(input);
    const normalized = normalizePrompt(input.prompt);

    // Exact duplicate guard: normalizedPrompt + type
    const existing = await prisma.question.findUnique({
      where: {
        normalizedPrompt_type: {
          normalizedPrompt: normalized,
          type: input.type,
        },
      },
    });
    if (existing) {
      throw new AppError('A question with this prompt and type already exists', 409);
    }

    if (input.type === QuestionType.CODING) {
      await this.validateCodingProblem(input.codingProblemSlug);
    }

    if ((input.skillIds && input.skillIds.length > 0) || (input.topicIds && input.topicIds.length > 0)) {
      await this.validateTaxonomy(input.skillIds, input.topicIds);
    }

    const created = await prisma.$transaction(async (tx) => {
      const q = await tx.question.create({
        data: {
          prompt: input.prompt.trim(),
          normalizedPrompt: normalized,
          type: input.type,
          difficulty: input.difficulty,
          status: QuestionStatus.DRAFT,
          version: 1,
          expectedAnswer: input.expectedAnswer || null,
          rubric: input.rubric ? (input.rubric as Prisma.InputJsonValue) : undefined,
          explanation: input.explanation || null,
          source: input.source || 'manual',
          estimatedSeconds: input.estimatedSeconds || null,
          metadata: input.metadata ? (input.metadata as Prisma.InputJsonValue) : undefined,
          codingProblemSlug: input.type === QuestionType.CODING ? input.codingProblemSlug : null,
          createdById: createdById || null,
        },
      });

      if (input.skillIds && input.skillIds.length > 0) {
        await tx.questionSkill.createMany({
          data: input.skillIds.map((skillId) => ({
            questionId: q.id,
            skillId,
          })),
        });
      }

      if (input.topicIds && input.topicIds.length > 0) {
        await tx.questionTopic.createMany({
          data: input.topicIds.map((topicId) => ({
            questionId: q.id,
            topicId,
          })),
        });
      }

      return tx.question.findUniqueOrThrow({
        where: { id: q.id },
        include: questionInclude,
      });
    });

    return toAdminDTO(created as FullQuestionRecord);
  }

  /**
   * Admin updates question content or metadata.
   * If ACTIVE and candidate-facing content changes, increments version.
   */
  async updateQuestion(id: string, input: UpdateQuestionInput): Promise<AdminQuestionDTO> {
    const current = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
    });
    if (!current) {
      throw new NotFoundError('Question not found');
    }

    validateUpdateQuestionInput(input);

    const targetType = input.type || current.type;
    const targetPrompt = input.prompt !== undefined ? input.prompt.trim() : current.prompt;
    const targetNormalized = normalizePrompt(targetPrompt);

    // If prompt or type is changing, check duplicate constraint
    if (targetNormalized !== current.normalizedPrompt || targetType !== current.type) {
      const existingDuplicate = await prisma.question.findUnique({
        where: {
          normalizedPrompt_type: {
            normalizedPrompt: targetNormalized,
            type: targetType,
          },
        },
      });
      if (existingDuplicate && existingDuplicate.id !== id) {
        throw new AppError('Another question with this prompt and type already exists', 409);
      }
    }

    if (targetType === QuestionType.CODING) {
      const slug = input.codingProblemSlug !== undefined ? input.codingProblemSlug : current.codingProblemSlug;
      await this.validateCodingProblem(slug);
    }

    if (targetType === QuestionType.MCQ) {
      const meta = input.metadata !== undefined ? input.metadata : (current.metadata as Record<string, unknown>);
      validateMCQStructure(meta);
    }

    const targetSkillIds = input.skillIds !== undefined ? input.skillIds : current.questionSkills.map((qs) => qs.skillId);
    const targetTopicIds = input.topicIds !== undefined ? input.topicIds : current.questionTopics.map((qt) => qt.topicId);

    if (input.skillIds !== undefined || input.topicIds !== undefined) {
      await this.validateTaxonomy(targetSkillIds, targetTopicIds);
    }

    // Determine if candidate-facing content has changed on ACTIVE question
    let nextVersion = current.version;
    if (current.status === QuestionStatus.ACTIVE) {
      const isCandidateContentChanged =
        (input.prompt !== undefined && input.prompt.trim() !== current.prompt) ||
        (input.type !== undefined && input.type !== current.type) ||
        (input.difficulty !== undefined && input.difficulty !== current.difficulty) ||
        (input.expectedAnswer !== undefined && input.expectedAnswer !== current.expectedAnswer) ||
        (input.rubric !== undefined && JSON.stringify(input.rubric) !== JSON.stringify(current.rubric)) ||
        (input.explanation !== undefined && input.explanation !== current.explanation) ||
        (input.estimatedSeconds !== undefined && input.estimatedSeconds !== current.estimatedSeconds) ||
        (input.metadata !== undefined && JSON.stringify(input.metadata) !== JSON.stringify(current.metadata)) ||
        (input.codingProblemSlug !== undefined && input.codingProblemSlug !== current.codingProblemSlug) ||
        input.skillIds !== undefined ||
        input.topicIds !== undefined;

      if (isCandidateContentChanged) {
        nextVersion = current.version + 1;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.question.update({
        where: { id },
        data: {
          prompt: targetPrompt,
          normalizedPrompt: targetNormalized,
          type: targetType,
          difficulty: input.difficulty !== undefined ? input.difficulty : current.difficulty,
          version: nextVersion,
          expectedAnswer: input.expectedAnswer !== undefined ? input.expectedAnswer : current.expectedAnswer,
          rubric: input.rubric !== undefined ? (input.rubric === null ? Prisma.JsonNull : (input.rubric as Prisma.InputJsonValue)) : undefined,
          explanation: input.explanation !== undefined ? input.explanation : current.explanation,
          source: input.source !== undefined ? input.source : current.source,
          estimatedSeconds: input.estimatedSeconds !== undefined ? input.estimatedSeconds : current.estimatedSeconds,
          metadata: input.metadata !== undefined ? (input.metadata === null ? Prisma.JsonNull : (input.metadata as Prisma.InputJsonValue)) : undefined,
          codingProblemSlug: targetType === QuestionType.CODING ? (input.codingProblemSlug !== undefined ? input.codingProblemSlug : current.codingProblemSlug) : null,
          reviewNote: input.reviewNote !== undefined ? input.reviewNote : current.reviewNote,
        },
      });

      if (input.skillIds !== undefined) {
        await tx.questionSkill.deleteMany({ where: { questionId: id } });
        if (input.skillIds.length > 0) {
          await tx.questionSkill.createMany({
            data: input.skillIds.map((skillId) => ({ questionId: id, skillId })),
          });
        }
      }

      if (input.topicIds !== undefined) {
        await tx.questionTopic.deleteMany({ where: { questionId: id } });
        if (input.topicIds.length > 0) {
          await tx.questionTopic.createMany({
            data: input.topicIds.map((topicId) => ({ questionId: id, topicId })),
          });
        }
      }

      return tx.question.findUniqueOrThrow({
        where: { id },
        include: questionInclude,
      });
    });

    return toAdminDTO(updated as FullQuestionRecord);
  }

  /**
   * Transitions: DRAFT -> REVIEW or REJECTED -> REVIEW.
   */
  async submitReview(id: string): Promise<AdminQuestionDTO> {
    const current = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
    });
    if (!current) {
      throw new NotFoundError('Question not found');
    }

    if (current.status !== QuestionStatus.DRAFT && current.status !== QuestionStatus.REJECTED) {
      throw new AppError(`Cannot submit question for review from status "${current.status}". Only DRAFT or REJECTED questions can be submitted`, 400);
    }

    const updated = await prisma.question.update({
      where: { id },
      data: { status: QuestionStatus.REVIEW },
      include: questionInclude,
    });

    return toAdminDTO(updated as FullQuestionRecord);
  }

  /**
   * Transitions: REVIEW -> ACTIVE (Admin approval with deterministic validation).
   */
  async approveQuestion(id: string): Promise<AdminQuestionDTO> {
    const current = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
    });
    if (!current) {
      throw new NotFoundError('Question not found');
    }

    if (current.status !== QuestionStatus.REVIEW) {
      throw new AppError(`Cannot approve question in "${current.status}" status. Only questions in REVIEW can be approved`, 400);
    }

    // Deterministic validation checks
    if (!current.prompt || current.prompt.trim().length < 5) {
      throw new ValidationError('Question cannot be approved: prompt is missing or too short');
    }

    if (current.type === QuestionType.CODING) {
      await this.validateCodingProblem(current.codingProblemSlug);
    }

    if (current.type === QuestionType.MCQ) {
      validateMCQStructure(current.metadata as Record<string, unknown>);
    }

    const skillIds = current.questionSkills.map((qs) => qs.skillId);
    const topicIds = current.questionTopics.map((qt) => qt.topicId);

    if (skillIds.length === 0 || topicIds.length === 0) {
      throw new ValidationError('Question cannot be approved: must have at least one skill and one topic attached');
    }

    await this.validateTaxonomy(skillIds, topicIds);

    const updated = await prisma.question.update({
      where: { id },
      data: {
        status: QuestionStatus.ACTIVE,
        reviewNote: null,
      },
      include: questionInclude,
    });

    return toAdminDTO(updated as FullQuestionRecord);
  }

  /**
   * Transitions: REVIEW -> REJECTED.
   */
  async rejectQuestion(id: string, reviewNote?: string): Promise<AdminQuestionDTO> {
    const current = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
    });
    if (!current) {
      throw new NotFoundError('Question not found');
    }

    if (current.status !== QuestionStatus.REVIEW) {
      throw new AppError(`Cannot reject question in "${current.status}" status. Only questions in REVIEW can be rejected`, 400);
    }

    const updated = await prisma.question.update({
      where: { id },
      data: {
        status: QuestionStatus.REJECTED,
        reviewNote: reviewNote || null,
      },
      include: questionInclude,
    });

    return toAdminDTO(updated as FullQuestionRecord);
  }

  /**
   * Transitions: ACTIVE -> RETIRED.
   */
  async retireQuestion(id: string): Promise<AdminQuestionDTO> {
    const current = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
    });
    if (!current) {
      throw new NotFoundError('Question not found');
    }

    if (current.status !== QuestionStatus.ACTIVE) {
      throw new AppError(`Cannot retire question in "${current.status}" status. Only ACTIVE questions can be retired`, 400);
    }

    const updated = await prisma.question.update({
      where: { id },
      data: { status: QuestionStatus.RETIRED },
      include: questionInclude,
    });

    return toAdminDTO(updated as FullQuestionRecord);
  }

  /**
   * Hard deletion is permitted only for non-ACTIVE and unreferenced questions (DRAFT or REJECTED).
   */
  async deleteQuestion(id: string): Promise<void> {
    const current = await prisma.question.findUnique({
      where: { id },
    });
    if (!current) {
      throw new NotFoundError('Question not found');
    }

    if (current.status === QuestionStatus.ACTIVE) {
      throw new AppError('Cannot delete an ACTIVE question. Please retire it instead', 400);
    }

    const referenceCount = await prisma.interviewQuestion.count({
      where: { sourceQuestionId: id },
    });
    if (referenceCount > 0) {
      throw new AppError('Cannot delete question referenced by historical interviews. Please retire it instead', 400);
    }

    await prisma.question.delete({
      where: { id },
    });
  }

  /**
   * Get question by ID with role-aware DTO projection.
   */
  async getQuestionById(id: string, isAdmin: boolean): Promise<AdminQuestionDTO | CandidateQuestionDTO> {
    const question = await prisma.question.findUnique({
      where: { id },
      include: questionInclude,
    });

    if (!question) {
      throw new NotFoundError('Question not found');
    }

    if (!isAdmin) {
      if (question.status !== QuestionStatus.ACTIVE) {
        throw new NotFoundError('Question not found');
      }
      return toCandidateDTO(question as FullQuestionRecord);
    }

    return toAdminDTO(question as FullQuestionRecord);
  }

  /**
   * List questions with deterministic filtering, pagination, and role-aware DTO projection.
   */
  async listQuestions(
    filters: QuestionFilterQuery,
    isAdmin: boolean,
  ): Promise<PaginatedResult<AdminQuestionDTO | CandidateQuestionDTO>> {
    const page = Math.max(1, Number(filters.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(filters.pageSize) || 20));
    const skip = (page - 1) * pageSize;

    const where: Prisma.QuestionWhereInput = {};

    if (!isAdmin) {
      where.status = QuestionStatus.ACTIVE;
    } else if (filters.status) {
      where.status = filters.status;
    }

    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.difficulty) {
      where.difficulty = filters.difficulty;
    }

    if (filters.search && filters.search.trim()) {
      where.prompt = {
        contains: filters.search.trim(),
        mode: 'insensitive',
      };
    }

    if (filters.skill) {
      where.questionSkills = {
        some: {
          skill: {
            OR: [{ id: filters.skill }, { slug: filters.skill }],
          },
        },
      };
    }

    if (filters.topic) {
      where.questionTopics = {
        some: {
          topic: {
            OR: [{ id: filters.topic }, { slug: filters.topic }],
          },
        },
      };
    }

    if (filters.role) {
      where.questionSkills = {
        some: {
          skill: {
            roleSkills: {
              some: {
                role: {
                  OR: [{ id: filters.role }, { slug: filters.role }],
                },
              },
            },
          },
        },
      };
    }

    const [total, records] = await Promise.all([
      prisma.question.count({ where }),
      prisma.question.findMany({
        where,
        include: questionInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
    ]);

    const totalPages = Math.ceil(total / pageSize) || 1;

    const items = isAdmin
      ? records.map((r) => toAdminDTO(r as FullQuestionRecord))
      : records.map((r) => toCandidateDTO(r as FullQuestionRecord));

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },
    };
  }
}

export const questionService = new QuestionService();
