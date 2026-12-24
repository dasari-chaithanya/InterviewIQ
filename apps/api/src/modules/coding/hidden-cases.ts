import { TestCase } from './problem.specs';

const hidden = (args: unknown[], expected: unknown): TestCase => ({
  input: args.map((arg) => JSON.stringify(arg)).join('\n'),
  expectedOutput: JSON.stringify(expected),
  isHidden: true,
});

const range = (length: number, value: (i: number) => number) => Array.from({ length }, (_, i) => value(i));

// Large cases are built so that the answer is known from how they are made.

/** 10,000 distinct even numbers and one odd one, so only that one can give an odd total. */
function largeTwoSum(): TestCase {
  const nums = range(10_000, (i) => i * 2);
  nums[9_998] = 7_777_777;
  return hidden([nums, 7_777_777 + 19_998], [9_998, 9_999]);
}

const PRINTABLE = String.fromCharCode(...range(95, (i) => 32 + i));

export const TWO_SUM_HIDDEN: TestCase[] = [
  hidden([[1, 2], 3], [0, 1]),
  hidden([[-1, -2, -3, -4, -5], -8], [2, 4]),
  hidden([[0, 4, 3, 0], 0], [0, 3]),
  hidden([[-3, 4, 3, 90], 0], [0, 2]),
  hidden([[5, 75, 25], 100], [1, 2]),
  hidden([[3, 1, 3, 8], 9], [1, 3]),
  hidden([[4, 1, 9, 4], 8], [0, 3]),
  hidden([[1_000_000_000, 5, -1_000_000_000, 11], 0], [0, 2]),
  largeTwoSum(),
];

export const LONGEST_SUBSTRING_HIDDEN: TestCase[] = [
  hidden([''], 0),
  hidden([' '], 1),
  hidden(['au'], 2),
  hidden(['dvdf'], 3),
  hidden(['abba'], 2),
  hidden(['tmmzuxt'], 5),
  hidden(['a1 b2!a1'], 6),
  hidden(['a'.repeat(50_000)], 1),
  hidden([PRINTABLE.repeat(527).slice(0, 50_000)], 95),
];

export const MERGE_K_LISTS_HIDDEN: TestCase[] = [
  hidden([[]], []),
  hidden([[[]]], []),
  hidden([[[], [1], []]], [1]),
  hidden([[[5]]], [5]),
  hidden([[[1, 1], [1], [1, 1, 1]]], [1, 1, 1, 1, 1, 1]),
  hidden([[[-10, -3, 0], [-5, 4], [-10_000, 10_000]]], [-10_000, -10, -5, -3, 0, 4, 10_000]),
  hidden([[[7, 8, 9], [1, 2, 3]]], [1, 2, 3, 7, 8, 9]),
  // 20 lists of 500 numbers that interleave into 0 to 9,999.
  hidden([range(20, (k) => k).map((k) => range(500, (i) => i * 20 + k))], range(10_000, (i) => i)),
  // 10,000 lists of one number each, in descending order.
  hidden([range(10_000, (k) => k).map((k) => [9_999 - k])], range(10_000, (i) => i)),
];
