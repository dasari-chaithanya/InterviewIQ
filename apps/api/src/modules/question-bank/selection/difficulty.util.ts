import { Difficulty } from '@prisma/client';
import { deriveSeed, seededShuffle } from './selection.util';
import { InsufficientPoolError, InvalidDistributionError } from './selection.errors';
import type { DifficultyDistribution, DifficultyMode, DiversityPolicy } from './selection.types';

export interface DifficultyCandidate {
  id: string;
  difficulty: Difficulty;
}

export interface DifficultyPolicyInput {
  mode: DifficultyMode;
  distribution?: DifficultyDistribution;
  count: number;
  seed: number;
  /**
   * Optional diversity cap, enforced DURING the take (with backfill from
   * remaining candidates) rather than after it, so feasible caps stay
   * satisfiable. primarySkillOf maps a candidate id to its deterministic
   * primary skill (or undefined when unattributed).
   */
  diversity?: DiversityPolicy;
  primarySkillOf?: (id: string) => string | undefined;
  /** Context for insufficient-pool details. */
  context?: {
    roleSlug?: string;
    questionTypes?: string[];
    skillSlugs?: string[];
    topicSlugs?: string[];
  };
}

const DIFFICULTY_ORDER: Difficulty[] = [Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD];

/**
 * Difficulty take algorithm (documented, no hidden ratios):
 * - Exact modes (EASY/MEDIUM/HARD): walk that difficulty's bucket
 *   (id-stable, seeded-shuffled) and take `count`, skipping items that would
 *   exceed the diversity cap so later candidates backfill.
 * - Explicit distribution: same per bucket with per-difficulty quotas.
 *   Counts must sum exactly to `count`; short buckets -> insufficient.
 * - MIXED: deterministic round-robin take across non-empty buckets in fixed
 *   EASY -> MEDIUM -> HARD order until `count` is reached.
 * Buckets too small (after cap filtering) -> insufficient-pool, never
 * silently rebalanced or padded.
 * Returns taken IDs in take order; the caller applies the final global
 * seeded shuffle for presentation order.
 */
export function applyDifficultyPolicy(
  candidates: readonly DifficultyCandidate[],
  input: DifficultyPolicyInput,
): string[] {
  if (!Number.isInteger(input.count) || input.count < 1) {
    throw new InvalidDistributionError('Requested count must be a positive integer');
  }

  const buckets = new Map<Difficulty, string[]>();
  for (const difficulty of DIFFICULTY_ORDER) {
    buckets.set(
      difficulty,
      candidates
        .filter((c) => c.difficulty === difficulty)
        .map((c) => c.id)
        .sort(),
    );
  }

  const insufficient = (eligible: number) =>
    new InsufficientPoolError({
      requested: input.count,
      eligible,
      roleSlug: input.context?.roleSlug ?? '',
      difficultyMode: input.distribution ? 'DISTRIBUTION' : input.mode,
      questionTypes: input.context?.questionTypes ?? [],
      skillSlugs: input.context?.skillSlugs ?? [],
      topicSlugs: input.context?.topicSlugs ?? [],
    });

  if (input.distribution) {
    const takes = DIFFICULTY_ORDER.map((d) => input.distribution?.[d] ?? 0);
    if (takes.some((n) => !Number.isInteger(n) || n < 0)) {
      throw new InvalidDistributionError('Distribution counts must be non-negative integers');
    }
    const sum = takes.reduce((a, b) => a + b, 0);
    if (sum !== input.count) {
      throw new InvalidDistributionError(
        `Distribution counts (${sum}) must sum exactly to requested count (${input.count})`,
      );
    }
    const taken: string[] = [];
    const usage = new Map<string, number>();
    DIFFICULTY_ORDER.forEach((difficulty, index) => {
      const take = takes[index]!;
      if (take === 0) return;
      const bucket = seededShuffle(buckets.get(difficulty)!, deriveSeed(input.seed, index + 1));
      let got = 0;
      for (const id of bucket) {
        if (got >= take) break;
        if (fits(id, usage, input)) {
          takeUsage(id, usage, input);
          taken.push(id);
          got += 1;
        }
      }
      if (got < take) throw insufficient(candidates.length);
    });
    return taken;
  }

  if (input.mode !== 'MIXED') {
    const bucket = seededShuffle(buckets.get(input.mode as Difficulty)!, deriveSeed(input.seed, 7));
    const usage = new Map<string, number>();
    const taken: string[] = [];
    for (const id of bucket) {
      if (taken.length >= input.count) break;
      if (fits(id, usage, input)) {
        takeUsage(id, usage, input);
        taken.push(id);
      }
    }
    if (taken.length < input.count) throw insufficient(candidates.length);
    return taken;
  }

  const shuffled = DIFFICULTY_ORDER.map((difficulty, index) =>
    seededShuffle(buckets.get(difficulty)!, deriveSeed(input.seed, index + 1)),
  );
  const positions = shuffled.map(() => 0);
  const usage = new Map<string, number>();
  const taken: string[] = [];
  let progress = true;
  while (taken.length < input.count && progress) {
    progress = false;
    for (let b = 0; b < shuffled.length; b++) {
      if (taken.length >= input.count) break;
      const bucket = shuffled[b]!;
      while (positions[b]! < bucket.length) {
        const id = bucket[positions[b]!]!;
        positions[b]! += 1;
        if (fits(id, usage, input)) {
          takeUsage(id, usage, input);
          taken.push(id);
          progress = true;
          break;
        }
      }
    }
  }
  if (taken.length < input.count) throw insufficient(candidates.length);
  return taken;
}

function fits(
  id: string,
  usage: Map<string, number>,
  input: DifficultyPolicyInput,
): boolean {
  const cap = input.diversity?.maxPerSkill;
  if (cap === undefined) return true;
  const primary = input.primarySkillOf?.(id);
  if (primary === undefined) return true;
  return (usage.get(primary) ?? 0) < cap;
}

function takeUsage(
  id: string,
  usage: Map<string, number>,
  input: DifficultyPolicyInput,
): void {
  const cap = input.diversity?.maxPerSkill;
  if (cap === undefined) return;
  const primary = input.primarySkillOf?.(id);
  if (primary !== undefined) usage.set(primary, (usage.get(primary) ?? 0) + 1);
}
