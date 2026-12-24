/**
 * Pure deterministic randomness for QB-5 selection.
 * No Prisma, no HTTP, no side effects, no Math.random.
 */

/** Normalize any finite number into a uint32 seed. */
export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) {
    throw new Error('Seed must be a finite number');
  }
  return Math.floor(seed) >>> 0;
}

/** mulberry32 — small, well-understood seeded PRNG. */
export function mulberry32(seed: number): () => number {
  let state = normalizeSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Derive an independent sub-seed from a base seed and a stream index. */
export function deriveSeed(seed: number, stream: number): number {
  return (normalizeSeed(seed) ^ Math.imul(normalizeSeed(stream) + 1, 0x9e3779b9)) >>> 0;
}

/**
 * Seeded Fisher–Yates shuffle. Returns a NEW array; the input is never
 * mutated. Same input + same seed = same output ordering.
 */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  const rand = mulberry32(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}
