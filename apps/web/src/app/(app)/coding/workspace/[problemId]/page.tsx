"use client";

import { use } from "react";
import { useProblem } from "@/services/coding/use-coding";
import { CodingWorkspace } from "@/features/coding/workspace/components/CodingWorkspace";
import { WorkspaceSkeleton, WorkspaceEmptyState, WorkspaceErrorState } from "@/features/coding/workspace/components/WorkspaceSkeleton";

export default function WorkspacePage({ params }: { params: Promise<{ problemId: string }> }) {
  const { problemId } = use(params);
  const { data: problem, isLoading, error, refetch } = useProblem(problemId);

  if (isLoading) return <WorkspaceSkeleton />;
  if (error) return <WorkspaceErrorState onRetry={() => refetch()} />;
  if (!problem) return <WorkspaceEmptyState />;
  return <CodingWorkspace key={problem.id} problem={problem} />;
}
