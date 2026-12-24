/** Average of the scores that exist. A quiz has no communication score, for example. */
export function averageOf(scores: (number | null | undefined)[]): number | null {
  const known = scores.filter((s): s is number => typeof s === 'number');
  return known.length > 0 ? known.reduce((sum, s) => sum + s, 0) / known.length : null;
}
