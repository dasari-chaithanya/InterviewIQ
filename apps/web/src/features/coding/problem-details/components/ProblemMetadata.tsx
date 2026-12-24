import { Clock, ListChecks } from "lucide-react";
import { ProblemDetail } from "@/services/coding/coding.types";
import { ProblemDifficultyBadge } from "@/features/coding/library/components/ProblemDifficultyBadge";

export function ProblemMetadata({ problem }: { problem: ProblemDetail }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mt-4 border-b pb-6">
      <ProblemDifficultyBadge difficulty={problem.difficulty} />
      <span className="flex items-center gap-1.5"><Clock className="size-4" /> About {problem.estimatedTime} min</span>
      <span className="flex items-center gap-1.5">
        <ListChecks className="size-4" /> {problem.sampleCases.length} sample and {problem.hiddenCaseCount} hidden test cases
      </span>
    </div>
  );
}
