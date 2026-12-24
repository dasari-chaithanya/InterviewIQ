export type ProblemDifficulty = "Easy" | "Medium" | "Hard";
export type ProblemStatus = "Solved" | "Attempted" | "Todo";

/** Languages that the code runner supports. */
export type Language = "javascript" | "python";
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "javascript", label: "JavaScript" },
  { value: "python", label: "Python" },
];

export interface Problem {
  id: string;
  title: string;
  difficulty: ProblemDifficulty;
  estimatedTime: number; // in minutes
  status: ProblemStatus;
  isFavorite: boolean;
  topics: string[];
  companies: string[];
}

export interface ProblemExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface SampleCase {
  input: string;
  expectedOutput: string;
}

export interface ProblemDetail extends Problem {
  description: string;
  examples: ProblemExample[];
  constraints: string[];
  hints: string[];
  starterCode: Partial<Record<Language, string>>;
  sampleCases: SampleCase[];
  hiddenCaseCount: number;
}

export type Verdict =
  | "Accepted"
  | "Wrong Answer"
  | "Runtime Error"
  | "Compilation Error"
  | "Time Limit Exceeded"
  | "Memory Limit Exceeded"
  | "Not Run"
  /** The code could not be judged, for example because Docker was not running. */
  | "Runner Unavailable";

export interface CodeRequest {
  problemId: string;
  code: string;
  language: Language;
}

export interface SampleResult extends SampleCase {
  verdict: Verdict;
  actualOutput: string | null;
  error: string | null;
  executionTimeMs: number;
}

export interface RunResult {
  verdict: Verdict;
  cases: SampleResult[];
  /** Text that the program printed. */
  output: string;
  /** Compiler message, or an error that did not belong to one case. */
  error: string | null;
  executionTimeMs: number;
  memoryMb: number;
}

export interface SubmissionSummary {
  id: string;
  problemId: string;
  problemTitle: string;
  difficulty: ProblemDifficulty;
  language: string;
  verdict: Verdict;
  passedTests: number;
  totalTests: number;
  executionTimeMs: number;
  memoryMb: number;
  submittedAt: string;
}

export interface SubmissionTest {
  isHidden: boolean;
  verdict: Verdict;
  executionTimeMs: number;
}

export interface SubmissionDetail extends SubmissionSummary {
  code: string;
  error: string | null;
  tests: SubmissionTest[];
}

export interface SubmissionPage {
  submissions: SubmissionSummary[];
  total: number;
  totalPages: number;
}

export interface SolvedCount {
  name: string;
  solved: number;
  total: number;
}

export interface CodingAnalytics {
  problemsSolved: number;
  totalProblems: number;
  totalSubmissions: number;
  /** Null until there is a submission. */
  acceptanceRate: number | null;
  byDifficulty: SolvedCount[];
  byCategory: SolvedCount[];
  languages: { name: string; submissions: number }[];
  dailyActivity: { date: string; submissions: number }[];
}

export interface CodingAchievement {
  title: string;
  description: string;
  unlockedAt: string | null;
  progress: number;
}

export interface CodeReview {
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  overallScore: number;
  scores: { name: string; value: number }[];
  summary: string;
  complexity: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  codeSmells: string[];
}
