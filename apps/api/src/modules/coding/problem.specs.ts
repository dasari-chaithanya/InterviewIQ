/** How the code runner calls a solution and compares its answer. */
export interface ProblemSpec {
  functionName: string;
  params: ('json' | 'linkedLists')[];
  returns: 'json' | 'linkedList';
  /** True when the items of the answer may come in any order. */
  anyOrder: boolean;
}

export type TestCase = {
  /** One JSON value per line, in the order of the function's parameters. */
  input: string;
  expectedOutput: string;
  isHidden: boolean;
};

const SPECS: Record<string, ProblemSpec> = {
  'two-sum': { functionName: 'twoSum', params: ['json', 'json'], returns: 'json', anyOrder: true },
  'longest-substring-without-repeating-characters': {
    functionName: 'lengthOfLongestSubstring',
    params: ['json'],
    returns: 'json',
    anyOrder: false,
  },
  'merge-k-sorted-lists': {
    functionName: 'mergeKLists',
    params: ['linkedLists'],
    returns: 'linkedList',
    anyOrder: false,
  },
};

export function getProblemSpec(slug: string): ProblemSpec | undefined {
  return SPECS[slug];
}
