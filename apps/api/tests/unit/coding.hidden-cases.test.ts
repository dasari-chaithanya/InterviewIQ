import { TWO_SUM_HIDDEN, LONGEST_SUBSTRING_HIDDEN, MERGE_K_LISTS_HIDDEN } from '../../src/modules/coding/hidden-cases';
import { answersMatch } from '../../src/lib/execution/judge';

// Each expected answer is worked out again here with a plain brute-force method.
const parse = (input: string) => input.split('\n').map((line) => JSON.parse(line));

describe('hidden coding test cases', () => {
  it('two-sum cases each have exactly one valid pair, the stored one', () => {
    for (const testCase of TWO_SUM_HIDDEN) {
      const [nums, target] = parse(testCase.input) as [number[], number];
      const pairs: number[][] = [];
      for (let i = 0; i < nums.length; i++) {
        for (let j = i + 1; j < nums.length; j++) if (nums[i] + nums[j] === target) pairs.push([i, j]);
      }
      expect(pairs).toEqual([JSON.parse(testCase.expectedOutput)]);
    }
  });

  it('longest-substring answers are right and inputs stay within the constraints', () => {
    for (const testCase of LONGEST_SUBSTRING_HIDDEN) {
      const [text] = parse(testCase.input) as [string];
      let best = 0;
      for (let i = 0; i < text.length; i++) {
        const seen = new Set<string>();
        for (let j = i; j < text.length && !seen.has(text[j]); j++) seen.add(text[j]);
        best = Math.max(best, seen.size);
      }
      expect(text.length).toBeLessThanOrEqual(50_000);
      expect(best).toBe(JSON.parse(testCase.expectedOutput));
    }
  });

  it('merge-k-lists answers are right and inputs stay within the constraints', () => {
    for (const testCase of MERGE_K_LISTS_HIDDEN) {
      const [lists] = parse(testCase.input) as [number[][]];
      for (const list of lists) {
        expect(list.length).toBeLessThanOrEqual(500);
        expect(list).toEqual([...list].sort((a, b) => a - b));
      }
      expect(lists.flat().length).toBeLessThanOrEqual(10_000);
      expect(lists.flat().sort((a, b) => a - b)).toEqual(JSON.parse(testCase.expectedOutput));
    }
  });
});

describe('answersMatch', () => {
  it('accepts any order only where the problem allows it', () => {
    expect(answersMatch('[1,0]', '[0,1]', true)).toBe(true);
    expect(answersMatch('[1,0]', '[0,1]', false)).toBe(false);
    expect(answersMatch('[0,1,1]', '[0,1]', true)).toBe(false);
  });

  it('compares values, not text, and rejects answers of another type', () => {
    expect(answersMatch('3.0', '3', false)).toBe(true);
    expect(answersMatch('"3"', '3', false)).toBe(false);
    expect(answersMatch('true', '1', false)).toBe(false);
    expect(answersMatch('undefined', '[]', true)).toBe(false);
  });
});
