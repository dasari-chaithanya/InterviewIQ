import {
  CodeReview,
  CodingAnalytics,
  LANGUAGES,
  Problem,
  ProblemDetail,
  ProblemDifficulty,
  ProblemStatus,
  RunResult,
  SampleCase,
  SubmissionDetail,
  SubmissionSummary,
  Verdict,
} from "./coding.types";

/** Shapes returned by the API, where they differ from what the pages use. */
export interface ApiProblem {
  id: string;
  title: string;
  difficulty: string;
  estimatedMinutes: number;
  status?: string;
  topics: string[];
  companies: string[];
  bookmarks?: { id: string }[];
}

export interface ApiProblemDetail extends ApiProblem {
  description: string;
  constraints: string;
  examples: ProblemDetail["examples"];
  hints: string[];
  starterCode: { language: string; code: string }[];
  sampleCases: SampleCase[];
  hiddenCaseCount: number;
}

export interface ApiExecution {
  status: string;
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  executionTimeMs: number | null;
  memoryKb: number | null;
  sampleResults: (SampleCase & {
    verdict: string;
    actualOutput: string | null;
    error: string | null;
    executionTimeMs: number;
  })[] | null;
}

export interface ApiSubmission {
  id: string;
  problemId: string;
  problem: { title: string; difficulty: string };
  language: string;
  status: string;
  sourceCode: string;
  stderr: string | null;
  compileOutput: string | null;
  passedTests: number | null;
  totalTests: number | null;
  executionTimeMs: number | null;
  memoryKb: number | null;
  submittedAt: string;
  hiddenResults: { isHidden: boolean; verdict: string; executionTimeMs: number }[] | null;
}

/** "LINKED_LIST" becomes "Linked List". */
export const titleCase = (value: string) =>
  value.toLowerCase().split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

export const languageLabel = (value: string) =>
  LANGUAGES.find((language) => language.value === value.toLowerCase())?.label ?? titleCase(value);

/** FAILED is what the API stores when the runner itself did not work. */
const toVerdict = (value: string): Verdict =>
  value === "FAILED" ? "Runner Unavailable" : (titleCase(value) as Verdict);

const toMb = (kb: number | null) => Math.round((kb ?? 0) / 102.4) / 10;

export const isPending = (status: string) => status === "QUEUED" || status === "RUNNING";

export const toProblem = (problem: ApiProblem): Problem => ({
  id: problem.id,
  title: problem.title,
  difficulty: titleCase(problem.difficulty) as ProblemDifficulty,
  estimatedTime: problem.estimatedMinutes,
  status: titleCase(problem.status ?? "TODO") as ProblemStatus,
  isFavorite: (problem.bookmarks?.length ?? 0) > 0,
  topics: problem.topics,
  companies: problem.companies,
});

export const toProblemDetail = (problem: ApiProblemDetail): ProblemDetail => ({
  ...toProblem(problem),
  description: problem.description,
  examples: problem.examples,
  constraints: problem.constraints
    .split("\n")
    .map((line) => line.replace(/^-\s*/, "").replace(/`/g, ""))
    .filter(Boolean),
  hints: problem.hints,
  starterCode: Object.fromEntries(problem.starterCode.map(({ language, code }) => [language, code])),
  sampleCases: problem.sampleCases,
  hiddenCaseCount: problem.hiddenCaseCount,
});

export const toRunResult = (execution: ApiExecution): RunResult => {
  const cases = (execution.sampleResults ?? []).map((result) => ({ ...result, verdict: toVerdict(result.verdict) }));
  const failed = cases.find((result) => result.verdict !== "Accepted" && result.verdict !== "Not Run");
  const allPassed = cases.length > 0 && cases.every((result) => result.verdict === "Accepted");

  let verdict: Verdict = "Runner Unavailable";
  if (execution.status === "COMPILATION_ERROR") verdict = "Compilation Error";
  else if (failed) verdict = failed.verdict;
  else if (allPassed) verdict = "Accepted";
  else if (cases.length > 0) verdict = "Runtime Error";

  return {
    verdict,
    cases,
    output: execution.stdout ?? "",
    error: execution.compileOutput || execution.stderr || null,
    executionTimeMs: execution.executionTimeMs ?? 0,
    memoryMb: toMb(execution.memoryKb),
  };
};

export const toSubmissionSummary = (submission: ApiSubmission): SubmissionSummary => ({
  id: submission.id,
  problemId: submission.problemId,
  problemTitle: submission.problem.title,
  difficulty: titleCase(submission.problem.difficulty) as ProblemDifficulty,
  language: languageLabel(submission.language),
  verdict: toVerdict(submission.status),
  passedTests: submission.passedTests ?? 0,
  totalTests: submission.totalTests ?? 0,
  executionTimeMs: submission.executionTimeMs ?? 0,
  memoryMb: toMb(submission.memoryKb),
  submittedAt: submission.submittedAt,
});

export const toSubmissionDetail = (submission: ApiSubmission): SubmissionDetail => ({
  ...toSubmissionSummary(submission),
  code: submission.sourceCode,
  error: submission.compileOutput || submission.stderr || null,
  tests: (submission.hiddenResults ?? []).map((test) => ({ ...test, verdict: toVerdict(test.verdict) })),
});

export const toAnalytics = (analytics: CodingAnalytics): CodingAnalytics => ({
  ...analytics,
  byDifficulty: analytics.byDifficulty
    .map((group) => ({ ...group, name: titleCase(group.name) }))
    .sort((a, b) => ["Easy", "Medium", "Hard"].indexOf(a.name) - ["Easy", "Medium", "Hard"].indexOf(b.name)),
  byCategory: analytics.byCategory.map((group) => ({ ...group, name: titleCase(group.name) })),
  languages: analytics.languages.map((language) => ({ ...language, name: languageLabel(language.name) })),
});

/** Every result is null until the review is complete. */
export interface ApiCodeReview {
  processingStatus: CodeReview["status"];
  overallScore: number | null;
  correctnessScore: number | null;
  readabilityScore: number | null;
  maintainabilityScore: number | null;
  performanceScore: number | null;
  bestPracticesScore: number | null;
  summary: string | null;
  complexity: string | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  suggestions: string[] | null;
  codeSmells: string[] | null;
}

export function toCodeReview(review: ApiCodeReview): CodeReview {
  return {
    status: review.processingStatus,
    overallScore: review.overallScore ?? 0,
    scores: [
      { name: "Tests passed", value: review.correctnessScore ?? 0 },
      { name: "Readability", value: review.readabilityScore ?? 0 },
      { name: "Maintainability", value: review.maintainabilityScore ?? 0 },
      { name: "Performance", value: review.performanceScore ?? 0 },
      { name: "Good practice", value: review.bestPracticesScore ?? 0 },
    ],
    summary: review.summary ?? "",
    complexity: review.complexity ?? "",
    strengths: review.strengths ?? [],
    weaknesses: review.weaknesses ?? [],
    suggestions: review.suggestions ?? [],
    codeSmells: review.codeSmells ?? [],
  };
}
