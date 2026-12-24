import { candidateOptions } from './question.choices';
import { randomInt } from 'crypto';
import { Difficulty, InterviewStatus, InterviewType, Prisma, QuestionType, TaxonomyStatus } from '@prisma/client';
import { prisma } from '../../../config/database';
import { InterviewService } from '../../interviews/interview.service';
import { InterviewQuestionRepository } from '../../interviews/interview.repository';
import { normalizeTaxonomyName } from '../taxonomy.util';
import { selectionService } from './selection.service';
import { SelectionError } from './selection.errors';
import { InvalidDistributionError, InvalidRoleError } from './selection.errors';
import type { SelectFromBankInput } from './selection.validation';

export class InvalidSessionStateError extends SelectionError {
  constructor(status: string) {
    super(
      `Selection is not allowed while the session is in "${status}" status`,
      400,
      'INVALID_SESSION_STATE',
      { status },
    );
  }
}

export class SelectionConflictError extends SelectionError {
  constructor() {
    super(
      'Session already contains legacy generated questions; bank selection cannot proceed',
      409,
      'SELECTION_CONFLICT',
    );
  }
}

export interface SelectedQuestionDTO {
  interviewQuestionId: string;
  order: number;
  sourceQuestionId: string | null;
  sourceVersion: number | null;
  text: string;
  /** Choices of a multiple-choice question, otherwise empty. */
  options: string[];
  category: string;
  difficulty: Difficulty;
  estimatedMinutes: number;
  tags: string[];
}

export interface SelectFromBankResult {
  reused: boolean;
  sessionId: string;
  seed: number;
  questions: SelectedQuestionDTO[];
  pool: { eligible: number; requested: number };
}

type QuestionRow = {
  id: string;
  order: number;
  type: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  expectedDurationSeconds: number;
  metadata: unknown;
  sourceQuestionId: string | null;
  sourceVersion: number | null;
};

/**
 * QB-5C application service: owns session lifecycle, role resolution,
 * the selection transaction, snapshot persistence and replay semantics.
 * Selection math itself stays in QB-5B's SelectionService (reads only).
 */
export class SelectFromBankService {
  private interviewService: InterviewService;
  private questionRepo: InterviewQuestionRepository;

  constructor() {
    this.interviewService = new InterviewService();
    this.questionRepo = new InterviewQuestionRepository();
  }

  async select(userId: string, sessionId: string, input: SelectFromBankInput): Promise<SelectFromBankResult> {
    const session = await this.interviewService.validateOwnership(userId, sessionId);
    this.assertSelectableState(session.status);

    const effective = this.applyQuickCheckPreset(session.configuration, input);

    const existing = await this.questionRepo.findBySessionId(sessionId);
    const replay = this.toReplay(existing);
    if (replay === 'reuse') return this.buildReplay(sessionId, existing, session.configuration);
    if (replay === 'conflict') throw new SelectionConflictError();

    const roleSlug = await this.resolveRoleSlug(session, effective.roleSlug);
    const count = effective.count ?? session.questionCount;
    const difficultyMode = (effective.difficultyMode ?? session.difficulty) as 'EASY' | 'MEDIUM' | 'HARD' | 'MIXED';
    const interviewType = effective.interviewType ?? session.interviewType;
    const seed = effective.seed ?? randomInt(0, 2 ** 31);
    if (effective.difficultyDistribution) {
      const sum =
        (effective.difficultyDistribution.EASY ?? 0) +
        (effective.difficultyDistribution.MEDIUM ?? 0) +
        (effective.difficultyDistribution.HARD ?? 0);
      if (sum !== count) {
        throw new InvalidDistributionError(
          `Distribution counts (${sum}) must sum exactly to requested count (${count})`,
        );
      }
    }
    const configuration = (session.configuration ?? {}) as Record<string, unknown>;
    const allowCoding = configuration['codingChallengeEnabled'] === true;

    // Read-only selection first; the transaction below re-verifies everything
    // and discards this result if a concurrent caller won the race.
    const selection = await selectionService.selectFromBank({
      roleSlug,
      count,
      difficultyMode,
      difficultyDistribution: effective.difficultyDistribution,
      interviewType,
      questionTypes: effective.questionTypes,
      allowCoding,
      skillSlugs: effective.skillSlugs,
      topicSlugs: effective.topicSlugs,
      excludeQuestionIds: effective.excludeQuestionIds,
      seed,
      diversity: effective.diversity,
    });

    const created = await prisma.$transaction(async (tx) => {
      // Row lock serializes concurrent selectors: the loser blocks here,
      // then observes the winner's rows in the re-check below.
      await tx.interviewSession.update({
        where: { id: sessionId },
        data: { lastActivityAt: new Date() },
      });
      const fresh = await tx.interviewSession.findFirst({ where: { id: sessionId } });
      if (!fresh) {
        throw new InvalidSessionStateError('UNKNOWN');
      }
      this.assertSelectableState(fresh.status);
      const current = await tx.interviewQuestion.findMany({
        where: { sessionId },
        orderBy: { order: 'asc' },
      });
      const again = this.toReplay(current);
      if (again === 'reuse') return { reused: true as const, rows: current };
      if (again === 'conflict') throw new SelectionConflictError();

      await tx.interviewQuestion.createMany({
        data: selection.selected.map((item) => ({
          ...item.snapshot,
          metadata: item.snapshot.metadata as Prisma.InputJsonValue,
          sessionId,
        })),
      });
      const mergedConfiguration = {
        ...(configuration as Record<string, unknown>),
        selection: {
          source: 'question-bank',
          seed: selection.seed,
          roleSlug,
          count,
          difficultyMode,
          interviewType,
          questionTypes: effective.questionTypes ?? null,
          skillSlugs: effective.skillSlugs ?? [],
          topicSlugs: effective.topicSlugs ?? [],
          selectedAt: new Date().toISOString(),
        },
      };
      await tx.interviewSession.update({
        where: { id: sessionId },
        data: {
          status: InterviewStatus.READY,
          configuration: mergedConfiguration as unknown as Prisma.InputJsonValue,
        },
      });
      const rows = await tx.interviewQuestion.findMany({
        where: { sessionId },
        orderBy: { order: 'asc' },
      });
      return { reused: false as const, rows };
    });

    return {
      reused: created.reused,
      sessionId,
      seed: created.reused ? this.persistedSeed(session.configuration) : selection.seed,
      questions: created.rows.map(toDTO),
      pool: { eligible: selection.poolStats.eligible, requested: count },
    };
  }

  /**
   * Quick Check preset enforcement. When configuration.preset is
   * "QUICK_CHECK", the effective selection is forced to the preset
   * invariants (10 MCQs, MIXED, maxPerSkill default 3) regardless of what
   * the request body asks for. A session leaves the preset only by changing
   * its configuration, which is possible solely at creation time.
   */
  private applyQuickCheckPreset(
    configuration: unknown,
    input: SelectFromBankInput,
  ): SelectFromBankInput {
    const config = (configuration ?? {}) as Record<string, unknown>;
    if (config['preset'] !== 'QUICK_CHECK') return input;
    const quickCheck = (config['quickCheck'] ?? {}) as Record<string, unknown>;
    const configuredMax = quickCheck['maxPerSkill'];
    return {
      ...input,
      count: 10,
      difficultyMode: 'MIXED',
      difficultyDistribution: undefined,
      interviewType: InterviewType.MIXED,
      questionTypes: [QuestionType.MCQ],
      diversity: {
        maxPerSkill:
          typeof configuredMax === 'number' && Number.isInteger(configuredMax) && configuredMax >= 1
            ? configuredMax
            : 3,
      },
      roleSlug:
        typeof config['roleSlug'] === 'string' && (config['roleSlug'] as string).trim()
          ? (config['roleSlug'] as string).trim()
          : input.roleSlug,
    };
  }

  private assertSelectableState(status: InterviewStatus): void {    if (status === InterviewStatus.DRAFT) return;
    if (status === InterviewStatus.READY) return;
    throw new InvalidSessionStateError(status);
  }

  /** 'reuse' when all rows are bank snapshots, 'conflict' when legacy rows exist, null when empty. */
  private toReplay(rows: { sourceQuestionId: string | null }[]): 'reuse' | 'conflict' | null {
    if (rows.length === 0) return null;
    return rows.every((row) => row.sourceQuestionId !== null) ? 'reuse' : 'conflict';
  }

  private buildReplay(sessionId: string, rows: QuestionRow[], configuration: unknown): SelectFromBankResult {
    return {
      reused: true,
      sessionId,
      seed: this.persistedSeed(configuration),
      questions: rows.map(toDTO),
      pool: { eligible: rows.length, requested: rows.length },
    };
  }

  private persistedSeed(configuration: unknown): number {
    const config = (configuration ?? {}) as Record<string, unknown>;
    const selection = config['selection'] as Record<string, unknown> | undefined;
    return typeof selection?.['seed'] === 'number' ? (selection['seed'] as number) : 0;
  }

  /**
   * Canonical role resolution only: explicit slug > configuration roleSlug >
   * exact slug match > exact normalized-name match. Never fuzzy.
   */
  private async resolveRoleSlug(
    session: { role: string; configuration: unknown },
    explicit?: string,
  ): Promise<string> {
    if (explicit && explicit.trim()) {
      return explicit.trim();
    }
    const configuration = (session.configuration ?? {}) as Record<string, unknown>;
    const configured = configuration['roleSlug'];
    if (typeof configured === 'string' && configured.trim()) {
      return configured.trim();
    }
    const exact = await prisma.role.findUnique({ where: { slug: session.role } });
    if (exact && exact.status === TaxonomyStatus.ACTIVE) return exact.slug;
    const normalized = normalizeTaxonomyName(session.role);
    if (normalized) {
      const byName = await prisma.role.findUnique({ where: { normalizedName: normalized } });
      if (byName && byName.status === TaxonomyStatus.ACTIVE) return byName.slug;
    }
    throw new InvalidRoleError(session.role);
  }
}

function toDTO(row: QuestionRow): SelectedQuestionDTO {
  const metadata = (row.metadata ?? {}) as Record<string, unknown>;
  const tags = Array.isArray(metadata['skills']) ? (metadata['skills'] as string[]) : [];
  return {
    interviewQuestionId: row.id,
    order: row.order,
    sourceQuestionId: row.sourceQuestionId,
    sourceVersion: row.sourceVersion,
    text: row.title + (row.description ? '\n\n' + row.description : ''),
    options: candidateOptions(row.metadata),
    category: row.type,
    difficulty: row.difficulty,
    estimatedMinutes: Math.ceil(row.expectedDurationSeconds / 60),
    tags,
  };
}

export const selectFromBankService = new SelectFromBankService();
