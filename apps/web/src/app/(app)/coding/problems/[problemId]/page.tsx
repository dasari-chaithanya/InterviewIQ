"use client";

import { use } from "react";
import { Building2, Tags } from "lucide-react";
import { useProblem, useProblems } from "@/services/coding/use-coding";
import { ProblemHeader } from "@/features/coding/problem-details/components/ProblemHeader";
import { ProblemMetadata } from "@/features/coding/problem-details/components/ProblemMetadata";
import { ProblemContent } from "@/features/coding/problem-details/components/ProblemContent";
import { ProblemDetailsSkeleton, ProblemDetailsEmptyState, ProblemDetailsErrorState } from "@/features/coding/problem-details/components/ProblemDetailsSkeleton";
import { ProblemTopicTags } from "@/features/coding/library/components/ProblemTopicTags";
import { ProblemCompanyTags } from "@/features/coding/library/components/ProblemCompanyTags";

export default function ProblemDetailsPage({ params }: { params: Promise<{ problemId: string }> }) {
  const { problemId } = use(params);
  const { data: problem, isLoading, error, refetch } = useProblem(problemId);
  // The list carries the user's own progress, which the problem itself does not.
  const { data: problems } = useProblems();
  const status = problems?.find((p) => p.id === problemId)?.status ?? "Todo";

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto w-full pb-24">
      {isLoading ? (
        <ProblemDetailsSkeleton />
      ) : error ? (
        <ProblemDetailsErrorState onRetry={() => refetch()} />
      ) : !problem ? (
        <ProblemDetailsEmptyState />
      ) : (
        <>
          <ProblemHeader problem={{ ...problem, status }} />
          <ProblemMetadata problem={problem} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 md:gap-12">
            <div className="lg:col-span-2">
              <ProblemContent problem={problem} />
            </div>
            <div className="space-y-8 mt-6">
              <section className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2"><Tags className="size-4 text-muted-foreground" /> Topics</h3>
                <ProblemTopicTags topics={problem.topics} maxDisplay={10} />
              </section>
              <section className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2"><Building2 className="size-4 text-muted-foreground" /> Companies</h3>
                <ProblemCompanyTags companies={problem.companies} maxDisplay={10} />
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
