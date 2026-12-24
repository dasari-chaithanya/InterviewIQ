import axios from "axios";
import { apiClient } from "@/lib/api/api.client";
import {
  ApiCodeReview,
  ApiExecution,
  ApiProblem,
  ApiProblemDetail,
  ApiSubmission,
  isPending,
  toAnalytics,
  toCodeReview,
  toProblem,
  toProblemDetail,
  toRunResult,
  toSubmissionDetail,
  toSubmissionSummary,
} from "./coding.mapper";
import {
  CodeRequest,
  CodeReview,
  CodingAchievement,
  CodingAnalytics,
  Problem,
  ProblemDetail,
  RunResult,
  SubmissionDetail,
  SubmissionPage,
} from "./coding.types";

const POLL_MS = 700;
/** Longer than the runner's own limit, plus the first download of a language image. */
const GIVE_UP_MS = 5 * 60 * 1000;

async function getOrNull<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

async function waitUntilDone<T extends { status: string }>(load: () => Promise<T>): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < GIVE_UP_MS) {
    const record = await load();
    if (!isPending(record.status)) return record;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error("The code runner did not answer in time.");
}

async function send(path: string, request: CodeRequest) {
  const workspace = await apiClient.get(`/coding/workspaces/problem/${request.problemId}`);
  const response = await apiClient.post(path, {
    workspaceId: workspace.data.data.workspace.id,
    language: request.language.toUpperCase(),
    sourceCode: request.code,
  });
  return response.data.data;
}

const fetchSubmission = async (id: string): Promise<ApiSubmission> =>
  (await apiClient.get(`/coding/submissions/${id}`)).data.data.submission;

export const codingService = {
  async getProblems(): Promise<Problem[]> {
    const response = await apiClient.get("/coding/problems", { params: { limit: 100 } });
    return (response.data.data as ApiProblem[]).map(toProblem);
  },

  async getProblem(id: string): Promise<ProblemDetail | null> {
    return getOrNull(async () => {
      const response = await apiClient.get(`/coding/problems/${id}`);
      return toProblemDetail(response.data.data.problem as ApiProblemDetail);
    });
  },

  async setFavorite(problemId: string, favorite: boolean): Promise<void> {
    const path = `/coding/problems/${problemId}/bookmark`;
    await (favorite ? apiClient.post(path) : apiClient.delete(path));
  },

  /** Runs the code on the sample cases. */
  async runCode(request: CodeRequest): Promise<RunResult> {
    const { execution } = await send("/coding/executions/run", request);
    const done = await waitUntilDone<ApiExecution>(
      async () => (await apiClient.get(`/coding/executions/${execution.id}`)).data.data.execution
    );
    return toRunResult(done);
  },

  /** Judges the code on every case, hidden ones included. */
  async submitSolution(request: CodeRequest): Promise<SubmissionDetail> {
    const { submission } = await send("/coding/submissions", request);
    return toSubmissionDetail(await waitUntilDone(() => fetchSubmission(submission.id)));
  },

  async getSubmission(id: string): Promise<SubmissionDetail | null> {
    return getOrNull(async () => toSubmissionDetail(await waitUntilDone(() => fetchSubmission(id))));
  },

  /** Null when no review was asked for yet. */
  async getReview(submissionId: string): Promise<CodeReview | null> {
    return getOrNull(async () =>
      toCodeReview((await apiClient.get(`/coding/reviews/${submissionId}`)).data.data.review as ApiCodeReview)
    );
  },

  async requestReview(submissionId: string): Promise<CodeReview> {
    const response = await apiClient.post(`/coding/reviews/${submissionId}/analyze`);
    return toCodeReview(response.data.data.review as ApiCodeReview);
  },

  async getHistory(page: number, limit: number): Promise<SubmissionPage> {
    const response = await apiClient.get("/coding/history", { params: { page, limit } });
    return {
      submissions: (response.data.data as ApiSubmission[])
        .filter((submission) => !isPending(submission.status))
        .map(toSubmissionSummary),
      total: response.data.meta.total,
      totalPages: response.data.meta.totalPages,
    };
  },

  async getAnalytics(): Promise<CodingAnalytics> {
    return toAnalytics((await apiClient.get("/coding/analytics")).data.data);
  },

  async getAchievements(): Promise<CodingAchievement[]> {
    return (await apiClient.get("/coding/achievements")).data.data;
  },
};
