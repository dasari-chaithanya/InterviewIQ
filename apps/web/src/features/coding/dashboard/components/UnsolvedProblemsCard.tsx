import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Problem } from "@/services/coding/coding.types";
import { ProblemDifficultyBadge } from "../../library/components/ProblemDifficultyBadge";

/** Problems that are left, with started ones first. */
export function UnsolvedProblemsCard({ problems }: { problems: Problem[] }) {
  const unsolved = problems
    .filter((problem) => problem.status !== "Solved")
    .sort((a, b) => Number(b.status === "Attempted") - Number(a.status === "Attempted"))
    .slice(0, 5);

  return (
    <Card>
      <CardHeader><CardTitle>Up next</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {unsolved.length === 0 && <p className="text-muted-foreground">You have solved every problem.</p>}
        {unsolved.map((problem) => (
          <div key={problem.id} className="flex items-center justify-between gap-3 border rounded-md p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/coding/problems/${problem.id}`} className="font-medium hover:underline">{problem.title}</Link>
              <ProblemDifficultyBadge difficulty={problem.difficulty} />
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/coding/workspace/${problem.id}`}>{problem.status === "Attempted" ? "Continue" : "Solve"}</Link>
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
