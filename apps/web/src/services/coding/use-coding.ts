"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { handleApiError } from "@/lib/api/api.errors";
import { queryKeys } from "@/lib/api/query.keys";
import { codingService } from "./coding.service";
import { CodeRequest, CodeReview } from "./coding.types";

export function useProblems() {
  return useQuery({
    queryKey: queryKeys.coding.problems,
    queryFn: () => codingService.getProblems(),
  });
}

export function useProblem(id: string) {
  return useQuery({
    queryKey: queryKeys.coding.problemDetail(id),
    queryFn: () => codingService.getProblem(id),
    enabled: !!id,
  });
}

export function useSetFavorite(problemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (favorite: boolean) => codingService.setFavorite(problemId, favorite),
    // The detail keys start with the list key, so this refreshes both.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.coding.problems }),
    onError: (error: unknown) => handleApiError(error, "Could not update the bookmark"),
  });
}

export function useRunCode() {
  return useMutation({
    mutationFn: (request: CodeRequest) => codingService.runCode(request),
    onError: (error: unknown) => handleApiError(error, "Failed to run code"),
  });
}

export function useSubmitSolution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CodeRequest) => codingService.submitSolution(request),
    onSuccess: (submission) => {
      queryClient.setQueryData(queryKeys.coding.submission(submission.id), submission);
      queryClient.invalidateQueries({ queryKey: queryKeys.coding.problems });
      queryClient.invalidateQueries({ queryKey: queryKeys.coding.history });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.coding });
    },
    onError: (error: unknown) => handleApiError(error, "Failed to submit solution"),
  });
}

export function useSubmission(id: string) {
  return useQuery({
    queryKey: queryKeys.coding.submission(id),
    queryFn: () => codingService.getSubmission(id),
    enabled: !!id,
  });
}

export function useCodeReview(submissionId: string) {
  return useQuery({
    queryKey: queryKeys.coding.review(submissionId),
    queryFn: () => codingService.getReview(submissionId),
    refetchInterval: (query) => (isReviewRunning(query.state.data) ? 3000 : false),
  });
}

export const isReviewRunning = (review: CodeReview | null | undefined) =>
  review?.status === "PENDING" || review?.status === "PROCESSING";

export function useRequestReview(submissionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => codingService.requestReview(submissionId),
    // After a failed review the response still shows the old state, so ask again.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.coding.review(submissionId) }),
    onError: (error: unknown) => handleApiError(error, "Could not start the review"),
  });
}

export function useSubmissionHistory(page: number, limit: number) {
  return useQuery({
    queryKey: [...queryKeys.coding.history, page, limit],
    queryFn: () => codingService.getHistory(page, limit),
    placeholderData: keepPreviousData,
  });
}

export function useCodingAnalytics() {
  return useQuery({
    queryKey: queryKeys.analytics.coding,
    queryFn: () => codingService.getAnalytics(),
  });
}

export function useCodingAchievements() {
  return useQuery({
    queryKey: [...queryKeys.analytics.coding, "achievements"],
    queryFn: () => codingService.getAchievements(),
  });
}
