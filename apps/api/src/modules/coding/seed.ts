import { prisma } from '../../config/database';
import { ProblemDifficulty, ProblemCategory } from '@prisma/client';
import { LONGEST_SUBSTRING_HIDDEN, MERGE_K_LISTS_HIDDEN, TWO_SUM_HIDDEN } from './hidden-cases';

export async function seedCodingProblems() {
  const problems = [
    {
      slug: 'two-sum',
      title: 'Two Sum',
      description: 'Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`. You may assume that each input would have exactly one solution, and you may not use the same element twice. You can return the answer in any order.',
      difficulty: ProblemDifficulty.EASY,
      category: ProblemCategory.ARRAY,
      companies: ['Google', 'Facebook', 'Amazon', 'Apple'],
      topics: ['Array', 'Hash Table'],
      constraints: '- `2 <= nums.length <= 10^4`\n- `-10^9 <= nums[i] <= 10^9`\n- `-10^9 <= target <= 10^9`\n- Only one valid answer exists.',
      examples: [
        { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'Because nums[0] + nums[1] == 9, we return [0, 1].' },
        { input: 'nums = [3,2,4], target = 6', output: '[1,2]' },
        { input: 'nums = [3,3], target = 6', output: '[0,1]' },
      ],
      starterCode: [
        { language: 'javascript', code: '/**\n * @param {number[]} nums\n * @param {number} target\n * @return {number[]}\n */\nvar twoSum = function(nums, target) {\n    \n};' },
        { language: 'python', code: 'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        pass' },
      ],
      testCases: [
        { input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
        { input: '[3,2,4]\n6', expectedOutput: '[1,2]', isHidden: false },
        { input: '[3,3]\n6', expectedOutput: '[0,1]', isHidden: false },
        ...TWO_SUM_HIDDEN,
      ],
      hints: [
        'A really brute force way would be to search for all possible pairs of numbers but that would be too slow. Again, it\'s best to try out brute force solutions for just for completeness. It is from these brute force solutions that you can come up with optimizations.',
        'So, if we fix one of the numbers, say `x`, we have to scan the entire array to find the next number `y` which is `target - x` where value (but not index) could equal `x`. Can we change our array keeping how it\'s elements are indexed so that we could search `y` faster?'
      ],
      solutionTemplate: [
        { language: 'javascript', code: 'var twoSum = function(nums, target) {\n    const map = new Map();\n    for (let i = 0; i < nums.length; i++) {\n        const complement = target - nums[i];\n        if (map.has(complement)) {\n            return [map.get(complement), i];\n        }\n        map.set(nums[i], i);\n    }\n    return [];\n};' }
      ],
      estimatedMinutes: 15,
      acceptanceRate: 0,
    },
    {
      slug: 'longest-substring-without-repeating-characters',
      title: 'Longest Substring Without Repeating Characters',
      description: 'Given a string `s`, find the length of the longest substring without repeating characters.',
      difficulty: ProblemDifficulty.MEDIUM,
      category: ProblemCategory.STRING,
      companies: ['Amazon', 'Microsoft', 'Bloomberg'],
      topics: ['Hash Table', 'String', 'Sliding Window'],
      constraints: '- `0 <= s.length <= 5 * 10^4`\n- `s` consists of English letters, digits, symbols and spaces.',
      examples: [
        { input: 's = "abcabcbb"', output: '3', explanation: 'The answer is "abc", with the length of 3.' },
        { input: 's = "bbbbb"', output: '1', explanation: 'The answer is "b", with the length of 1.' },
        { input: 's = "pwwkew"', output: '3', explanation: 'The answer is "wke", with the length of 3.' },
      ],
      starterCode: [
        { language: 'javascript', code: '/**\n * @param {string} s\n * @return {number}\n */\nvar lengthOfLongestSubstring = function(s) {\n    \n};' },
        { language: 'python', code: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass' },
      ],
      testCases: [
        { input: '"abcabcbb"', expectedOutput: '3', isHidden: false },
        { input: '"bbbbb"', expectedOutput: '1', isHidden: false },
        { input: '"pwwkew"', expectedOutput: '3', isHidden: false },
        ...LONGEST_SUBSTRING_HIDDEN,
      ],
      hints: [
        'Think about sliding window.'
      ],
      solutionTemplate: [],
      estimatedMinutes: 30,
      acceptanceRate: 0,
    },
    {
      slug: 'merge-k-sorted-lists',
      title: 'Merge k Sorted Lists',
      description: 'You are given an array of `k` linked-lists `lists`, each linked-list is sorted in ascending order.\n\nMerge all the linked-lists into one sorted linked-list and return it.',
      difficulty: ProblemDifficulty.HARD,
      category: ProblemCategory.LINKED_LIST,
      companies: ['Amazon', 'Facebook', 'Google', 'Microsoft'],
      topics: ['Linked List', 'Divide and Conquer', 'Heap (Priority Queue)', 'Merge Sort'],
      constraints: '- `k == lists.length`\n- `0 <= k <= 10^4`\n- `0 <= lists[i].length <= 500`\n- `-10^4 <= lists[i][j] <= 10^4`\n- `lists[i]` is sorted in ascending order.\n- The sum of `lists[i].length` will not exceed `10^4`.',
      examples: [
        { input: 'lists = [[1,4,5],[1,3,4],[2,6]]', output: '[1,1,2,3,4,4,5,6]', explanation: 'The linked-lists are:\n[\n  1->4->5,\n  1->3->4,\n  2->6\n]\nmerging them into one sorted list:\n1->1->2->3->4->4->5->6' },
      ],
      starterCode: [
        { language: 'javascript', code: '/**\n * Definition for singly-linked list.\n * function ListNode(val, next) {\n *     this.val = (val===undefined ? 0 : val)\n *     this.next = (next===undefined ? null : next)\n * }\n */\n/**\n * @param {ListNode[]} lists\n * @return {ListNode}\n */\nvar mergeKLists = function(lists) {\n    \n};' },
        { language: 'python', code: '# Definition for singly-linked list.\n# class ListNode:\n#     def __init__(self, val=0, next=None):\n#         self.val = val\n#         self.next = next\nclass Solution:\n    def mergeKLists(self, lists: List[Optional[ListNode]]) -> Optional[ListNode]:\n        pass' },
      ],
      testCases: [
        { input: '[[1,4,5],[1,3,4],[2,6]]', expectedOutput: '[1,1,2,3,4,4,5,6]', isHidden: false },
        ...MERGE_K_LISTS_HIDDEN,
      ],
      hints: [
        'Can you do this using a priority queue/min-heap?'
      ],
      solutionTemplate: [],
      estimatedMinutes: 45,
      acceptanceRate: 0,
    }
  ];

  // Updates existing rows too, so older databases get the current test cases.
  for (const { slug, ...content } of problems) {
    await prisma.codingProblem.upsert({
      where: { slug },
      create: { slug, ...content },
      update: content,
    });
  }
  console.log(`Seeded ${problems.length} coding problems.`);
}
