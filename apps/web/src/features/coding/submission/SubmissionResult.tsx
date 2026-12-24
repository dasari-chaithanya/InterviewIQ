import Link from "next/link";
import { SubmissionDetail } from "@/services/coding/coding.types";
import { cn } from "@/lib/utils";
import { VerdictBadge } from "../components/VerdictBadge";

export function SubmissionResult({ submission, linkToReport }: { submission: SubmissionDetail; linkToReport?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <VerdictBadge verdict={submission.verdict} className="text-lg" />
        {submission.verdict !== "Compilation Error" && submission.tests.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {submission.passedTests} of {submission.totalTests} tests passed · {submission.executionTimeMs} ms · {submission.memoryMb} MB
          </span>
        )}
        {linkToReport && (
          <Link href={`/coding/report/${submission.id}`} className="text-sm text-primary hover:underline">
            View report
          </Link>
        )}
      </div>

      {submission.error && (
        <pre className="bg-red-500/5 text-red-600 border border-red-500/20 p-3 rounded-md text-sm font-mono whitespace-pre-wrap break-all">
          {submission.error}
        </pre>
      )}

      {submission.tests.length > 0 && (
        <ol className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          {submission.tests.map((test, index) => (
            <li
              key={index}
              className={cn(
                "flex items-center justify-between gap-2 border rounded-md px-3 py-2 text-xs bg-card",
                test.verdict === "Accepted" ? "border-green-500/20" : test.verdict !== "Not Run" && "border-red-500/20"
              )}
            >
              <span className="text-muted-foreground">Test {index + 1}{test.isHidden && " (hidden)"}</span>
              <VerdictBadge verdict={test.verdict} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
