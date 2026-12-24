import { ProblemDetail } from "@/services/coding/coding.types";
import { ProblemMetadata } from "@/features/coding/problem-details/components/ProblemMetadata";
import { ProblemContent } from "@/features/coding/problem-details/components/ProblemContent";

export function ProblemPanel({ problem }: { problem: ProblemDetail }) {
  return (
    <div className="h-full bg-card overflow-y-auto p-6">
      <h1 className="text-2xl font-bold tracking-tight">{problem.title}</h1>
      <ProblemMetadata problem={problem} />
      <ProblemContent problem={problem} />
    </div>
  );
}
