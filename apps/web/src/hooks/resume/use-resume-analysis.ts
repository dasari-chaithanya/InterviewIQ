"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { resumeAnalysisService } from "@/services/resume/resume-analysis.service";
import { ResumeAnalysis } from "@/services/resume/resume-analysis.types";
import { handleApiError } from "@/lib/api/api.errors";

const POLL_MS = 3000;

const analysisKey = (resumeId: string) => ["resumeAnalysis", resumeId];

export const isRunning = (analysis: ResumeAnalysis | null | undefined) =>
  analysis?.status === "PENDING" || analysis?.status === "PROCESSING";

export function useResumeAnalysis(resumeId: string) {
  return useQuery({
    queryKey: analysisKey(resumeId),
    queryFn: () => resumeAnalysisService.getAnalysis(resumeId),
    enabled: !!resumeId,
    refetchInterval: (query) => (isRunning(query.state.data) ? POLL_MS : false),
  });
}

export function useAnalyzeResume(resumeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (again: boolean) => resumeAnalysisService.analyze(resumeId, again),
    onSuccess: (analysis) => queryClient.setQueryData(analysisKey(resumeId), analysis),
    onError: (error: unknown) => handleApiError(error, "Could not start the analysis"),
  });
}
