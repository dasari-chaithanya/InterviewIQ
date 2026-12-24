import { Difficulty } from '@prisma/client';
import { deriveSeed, mulberry32, normalizeSeed, seededShuffle } from '../../src/modules/question-bank/selection/selection.util';
import {
  applyDifficultyPolicy,
  DifficultyCandidate,
} from '../../src/modules/question-bank/selection/difficulty.util';
import { InsufficientPoolError, InvalidDistributionError } from '../../src/modules/question-bank/selection/selection.errors';

describe('Selection seeded utilities (QB-5B)', () => {
  describe('normalizeSeed', () => {
    it('normalizes integers to uint32 and rejects non-finite input', () => {
      expect(normalizeSeed(42)).toBe(42);
      expect(normalizeSeed(-1)).toBe(4294967295);
      expect(() => normalizeSeed(NaN)).toThrow();
      expect(() => normalizeSeed(Infinity)).toThrow();
    });
  });

  describe('mulberry32', () => {
    it('produces deterministic sequences per seed', () => {
      const a = mulberry32(7);
      const b = mulberry32(7);
      expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    });
  });

  describe('deriveSeed', () => {
    it('derives distinct deterministic sub-seeds per stream', () => {
      expect(deriveSeed(42, 1)).not.toBe(deriveSeed(42, 2));
      expect(deriveSeed(42, 1)).toBe(deriveSeed(42, 1));
    });
  });

  describe('seededShuffle', () => {
    const input = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    it('returns the same ordering for the same seed', () => {
      expect(seededShuffle(input, 123)).toEqual(seededShuffle(input, 123));
    });

    it('returns a valid permutation for a different seed', () => {
      const result = seededShuffle(input, 999);
      expect([...result].sort()).toEqual([...input].sort());
      expect(result.length).toBe(input.length);
    });

    it('does not mutate the input array', () => {
      const frozen = [...input];
      seededShuffle(input, 5);
      expect(input).toEqual(frozen);
    });

    it('handles empty and single-item arrays', () => {
      expect(seededShuffle([], 1)).toEqual([]);
      expect(seededShuffle(['x'], 1)).toEqual(['x']);
    });
  });
});

describe('Difficulty policy (QB-5B)', () => {
  const pool: DifficultyCandidate[] = [
    { id: 'e1', difficulty: Difficulty.EASY },
    { id: 'e2', difficulty: Difficulty.EASY },
    { id: 'm1', difficulty: Difficulty.MEDIUM },
    { id: 'm2', difficulty: Difficulty.MEDIUM },
    { id: 'm3', difficulty: Difficulty.MEDIUM },
    { id: 'h1', difficulty: Difficulty.HARD },
  ];

  it('selects EASY-only for EASY mode', () => {
    const taken = applyDifficultyPolicy(pool, { mode: 'EASY', count: 2, seed: 1 });
    expect(taken).toHaveLength(2);
    expect(new Set(taken).size).toBe(2);
    expect(taken.every((id) => id.startsWith('e'))).toBe(true);
  });

  it('selects MEDIUM-only for MEDIUM mode', () => {
    const taken = applyDifficultyPolicy(pool, { mode: 'MEDIUM', count: 3, seed: 1 });
    expect(taken).toHaveLength(3);
    expect(taken.every((id) => id.startsWith('m'))).toBe(true);
  });

  it('selects HARD-only for HARD mode and rejects over-request', () => {
    expect(applyDifficultyPolicy(pool, { mode: 'HARD', count: 1, seed: 1 })).toEqual(['h1']);
    expect(() => applyDifficultyPolicy(pool, { mode: 'HARD', count: 2, seed: 1 })).toThrow(
      InsufficientPoolError,
    );
  });

  it('MIXED selection is deterministic for the same seed', () => {
    const a = applyDifficultyPolicy(pool, { mode: 'MIXED', count: 4, seed: 42 });
    const b = applyDifficultyPolicy(pool, { mode: 'MIXED', count: 4, seed: 42 });
    expect(a).toEqual(b);
    expect(a).toHaveLength(4);
    expect(new Set(a).size).toBe(4);
  });

  it('MIXED blends difficulties without inventing candidates', () => {
    const taken = applyDifficultyPolicy(pool, { mode: 'MIXED', count: 6, seed: 7 });
    expect(taken).toHaveLength(6);
    expect(new Set(taken).size).toBe(6);
    const byId = new Map(pool.map((c) => [c.id, c.difficulty]));
    const diffs = taken.map((id) => byId.get(id));
    expect(diffs).toContain(Difficulty.EASY);
    expect(diffs).toContain(Difficulty.MEDIUM);
    expect(diffs).toContain(Difficulty.HARD);
  });

  it('explicit distribution takes exact per-difficulty counts', () => {
    const taken = applyDifficultyPolicy(pool, {
      mode: 'MIXED',
      distribution: { EASY: 2, MEDIUM: 2, HARD: 1 },
      count: 5,
      seed: 3,
    });
    expect(taken).toHaveLength(5);
    const byId = new Map(pool.map((c) => [c.id, c.difficulty]));
    const counts = { EASY: 0, MEDIUM: 0, HARD: 0 };
    taken.forEach((id) => {
      counts[byId.get(id) as keyof typeof counts] += 1;
    });
    expect(counts).toEqual({ EASY: 2, MEDIUM: 2, HARD: 1 });
  });

  it('rejects distribution sums that mismatch the count', () => {
    expect(() =>
      applyDifficultyPolicy(pool, {
        mode: 'MIXED',
        distribution: { EASY: 1, MEDIUM: 1 },
        count: 5,
        seed: 3,
      }),
    ).toThrow(InvalidDistributionError);
  });

  it('rejects distributions requiring unavailable difficulty depth', () => {
    expect(() =>
      applyDifficultyPolicy(pool, {
        mode: 'MIXED',
        distribution: { HARD: 3 },
        count: 3,
        seed: 3,
      }),
    ).toThrow(InsufficientPoolError);
  });

  it('rejects non-positive counts', () => {
    expect(() => applyDifficultyPolicy(pool, { mode: 'EASY', count: 0, seed: 1 })).toThrow(
      InvalidDistributionError,
    );
  });
});
