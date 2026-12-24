import { execFileSync } from 'child_process';
import { judge } from '../../src/lib/execution/judge';
import { summariseSubmission } from '../../src/modules/coding-submission/submission.summary';
import { TestCase } from '../../src/modules/coding/problem.specs';
import { LONGEST_SUBSTRING_HIDDEN, MERGE_K_LISTS_HIDDEN, TWO_SUM_HIDDEN } from '../../src/modules/coding/hidden-cases';

// Runs real containers, so it needs Docker. The first run also downloads two images.
jest.setTimeout(180_000);

const samples: TestCase[] = [
  { input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
  { input: '[3,2,4]\n6', expectedOutput: '[1,2]', isHidden: false },
];
const twoSumCases = [...samples, ...TWO_SUM_HIDDEN];

const JS_TWO_SUM = `var twoSum = function (nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (seen.has(target - nums[i])) return [i, seen.get(target - nums[i])];
    seen.set(nums[i], i);
  }
};`;

const js = (body: string) => `var twoSum = function (nums, target) { ${body} };`;
const py = (body: string) => `class Solution:\n    def twoSum(self, nums, target):\n        ${body}`;
const verdicts = async (language: string, code: string, cases = samples) => {
  const result = await judge('two-sum', language, code, cases);
  return { ...result, each: result.cases.map((c) => c.verdict) };
};

describe('code judge', () => {
  describe('correct solutions pass every case', () => {
    it.each([
      ['two-sum', 'JAVASCRIPT', JS_TWO_SUM, twoSumCases],
      ['two-sum', 'PYTHON', `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, n in enumerate(nums):
            if target - n in seen:
                return (seen[target - n], i)
            seen[n] = i`, twoSumCases],
      ['longest-substring-without-repeating-characters', 'JAVASCRIPT', `const lengthOfLongestSubstring = (s) => {
  const last = {}; let start = 0, best = 0;
  for (let i = 0; i < s.length; i++) {
    if (last[s[i]] >= start) start = last[s[i]] + 1;
    last[s[i]] = i; best = Math.max(best, i - start + 1);
  }
  return best;
} // no newline at the end`, LONGEST_SUBSTRING_HIDDEN],
      ['longest-substring-without-repeating-characters', 'PYTHON', `class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        last, start, best = {}, 0, 0
        for i, c in enumerate(s):
            if last.get(c, -1) >= start:
                start = last[c] + 1
            last[c] = i
            best = max(best, i - start + 1)
        return best`, LONGEST_SUBSTRING_HIDDEN],
      ['merge-k-sorted-lists', 'JAVASCRIPT', `function mergeKLists(lists) {
  const all = [];
  for (let node of lists) for (; node; node = node.next) all.push(node.val);
  return all.sort((a, b) => a - b).reduceRight((next, val) => new ListNode(val, next), null);
}`, MERGE_K_LISTS_HIDDEN],
      ['merge-k-sorted-lists', 'PYTHON', `class Solution:
    def mergeKLists(self, lists: List[Optional[ListNode]]) -> Optional[ListNode]:
        heap = [(n.val, i, n) for i, n in enumerate(lists) if n]
        heapq.heapify(heap)
        head = tail = ListNode()
        while heap:
            _, i, node = heapq.heappop(heap)
            tail.next = tail = node
            if node.next:
                heapq.heappush(heap, (node.next.val, i, node.next))
        return head.next`, MERGE_K_LISTS_HIDDEN],
    ])('%s in %s', async (slug, language, code, cases) => {
      const result = await judge(slug, language, code, cases);
      expect(result.cases.filter((c) => c.verdict !== 'ACCEPTED')).toEqual([]);
      expect(result.verdict).toBe('ACCEPTED');
      expect(result.memoryKb).toBeGreaterThan(0);
    });
  });

  it('tells wrong answers from right ones, case by case', async () => {
    for (const [language, code] of [['JAVASCRIPT', js('return [0, 1]')], ['PYTHON', py('return [0, 1]')]]) {
      const result = await verdicts(language, code);
      expect(result.verdict).toBe('WRONG_ANSWER');
      expect(result.each).toEqual(['ACCEPTED', 'WRONG_ANSWER']);
    }
  });

  it('does not accept a program that only prints an answer', async () => {
    const result = await verdicts('JAVASCRIPT', js('console.log(42); console.log("[0,1]")'));
    expect(result.each).toEqual(['WRONG_ANSWER', 'WRONG_ANSWER']);
    expect(result.stdout).toContain('42');
  });

  it('reports syntax errors with the line in the user code', async () => {
    const javascript = await verdicts('JAVASCRIPT', 'var twoSum = function () {\n  return [0, 1;\n};');
    expect(javascript.verdict).toBe('COMPILATION_ERROR');
    expect(javascript.compileOutput).toContain('solution.js:2');
    expect(javascript.each).toEqual(['NOT_RUN', 'NOT_RUN']);

    const python = await verdicts('PYTHON', 'class Solution:\n    def twoSum(self:\n        pass');
    expect(python.verdict).toBe('COMPILATION_ERROR');
    expect(python.compileOutput).toContain('line 2');
  });

  it('reports a missing function', async () => {
    const result = await verdicts('PYTHON', 'x = 1');
    expect(result.verdict).toBe('RUNTIME_ERROR');
    expect(result.loadError).toContain('twoSum');
  });

  it('reports errors and still runs the other cases', async () => {
    const javascript = await verdicts('JAVASCRIPT', js('\nif (target === 9) return null.x; return [1, 2]'));
    expect(javascript.each).toEqual(['RUNTIME_ERROR', 'ACCEPTED']);
    expect(javascript.cases[0].error).toContain('solution.js:2');

    const python = await verdicts('PYTHON', py('return [1, 2] if target == 6 else 1 // 0'));
    expect(python.each).toEqual(['RUNTIME_ERROR', 'ACCEPTED']);
    expect(python.cases[0].error).toContain('ZeroDivisionError');
  });

  it('stops an endless loop and keeps the results before it', async () => {
    for (const [language, code] of [
      ['JAVASCRIPT', js('if (target === 9) return [0, 1]; while (true) {}')],
      ['PYTHON', py('\n        while target != 9: pass\n        return [0, 1]')],
    ]) {
      const result = await verdicts(language, code);
      expect(result.verdict).toBe('TIME_LIMIT_EXCEEDED');
      expect(result.each).toEqual(['ACCEPTED', 'TIME_LIMIT_EXCEEDED']);
    }
  });

  it('stops programs that use too much memory', async () => {
    const javascript = await verdicts('JAVASCRIPT', js('const a = []; while (true) a.push(new Array(1e5).fill(1.5))'));
    expect(javascript.verdict).toBe('MEMORY_LIMIT_EXCEEDED');
    const python = await verdicts('PYTHON', py('\n        a = []\n        while True: a.append(bytearray(10**7))'));
    expect(python.verdict).toBe('MEMORY_LIMIT_EXCEEDED');
  });

  it('stops programs that print without end or exit early', async () => {
    const printing = await verdicts('PYTHON', py('\n        while True: print("x" * 1000)'));
    expect(printing.verdict).toBe('RUNTIME_ERROR');
    expect(printing.cases[0].error).toContain('too much output');

    const leaving = await verdicts('JAVASCRIPT', js('process.exit(0)'));
    expect(leaving.each).toEqual(['RUNTIME_ERROR', 'NOT_RUN']);
  });

  it('gives the program no network, no writable disk, no root and no expected answers', async () => {
    const result = await verdicts('PYTHON', `import os, socket, sys
def attempt(action):
    try:
        action()
        return 'allowed'
    except OSError:
        return 'blocked'
class Solution:
    def twoSum(self, nums, target):
        frame, found = sys._getframe(), []
        while frame:
            found.append(str(frame.f_globals.get('payload', '')))
            frame = frame.f_back
        return [
            attempt(lambda: socket.create_connection(('1.1.1.1', 53), 2)),
            attempt(lambda: open('/tmp/x', 'w')),
            attempt(lambda: os.setuid(0)),
            os.getuid(),
            # Split, because this source is itself part of the payload.
            'expected' + 'Output' in ''.join(found), len(''.join(found)) > 100,
            sorted(k for k in os.environ if 'DATABASE' in k or 'JWT' in k),
        ]`);
    expect(JSON.parse(result.cases[0].actualOutput!)).toEqual(
      ['blocked', 'blocked', 'blocked', 65534, false, true, []]
    );
  });

  it('does not let a program start unlimited processes', async () => {
    const result = await verdicts('PYTHON', `import os, time
class Solution:
    def twoSum(self, nums, target):
        started = 0
        try:
            while started < 500:
                if os.fork() == 0:
                    time.sleep(3); os._exit(0)
                started += 1
        except OSError:
            pass
        return started`, samples.slice(0, 1));
    expect(Number(result.cases[0].actualOutput)).toBeLessThan(64);
  });

  it('refuses languages and problems that it cannot run', async () => {
    await expect(judge('two-sum', 'JAVA', 'class Solution {}', samples)).rejects.toThrow('Only JavaScript and Python');
    await expect(judge('no-such-problem', 'PYTHON', 'x = 1', samples)).rejects.toThrow('cannot be run');
  });

  it('never repeats hidden inputs in a submission result', async () => {
    const secret = 987654;
    const cases: TestCase[] = [
      ...samples,
      { input: `[${secret},1]\n${secret + 1}`, expectedOutput: '[0,1]', isHidden: true },
    ];
    const code = js(`console.log(nums); if (nums[0] === ${secret}) throw new Error('saw ' + nums); return target === 9 ? [0, 1] : [1, 2]`);
    const summary = summariseSubmission(await judge('two-sum', 'JAVASCRIPT', code, cases), cases);

    expect(summary).toMatchObject({ status: 'RUNTIME_ERROR', passedTests: 2, totalTests: 3, score: 66 });
    expect(summary.stderr).toBe('Test 3 (hidden) raised Error.');
    expect(JSON.stringify(summary)).not.toContain(String(secret));
  });

  it('leaves no containers behind', async () => {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const left = execFileSync('docker', ['ps', '-a', '--quiet', '--filter', 'name=interviewiq-run-']).toString();
    expect(left).toBe('');
  });
});
