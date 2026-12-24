"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSubmissionHistory } from "@/services/coding/use-coding";
import { VerdictBadge } from "../../components/VerdictBadge";

export function RecentActivityCard() {
  const { data } = useSubmissionHistory(1, 5);

  return (
    <Card>
      <CardHeader><CardTitle>Recent submissions</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {data?.total === 0 && <p className="text-muted-foreground">Nothing submitted yet.</p>}
        {data?.submissions.map((submission) => (
          <Link
            key={submission.id}
            href={`/coding/report/${submission.id}`}
            className="flex flex-wrap items-center justify-between gap-2 border rounded-md p-3 hover:bg-muted/40 transition-colors"
          >
            <span>
              <span className="font-medium">{submission.problemTitle}</span>
              <span className="text-muted-foreground"> · {submission.language} · {new Date(submission.submittedAt).toLocaleDateString()}</span>
            </span>
            <VerdictBadge verdict={submission.verdict} />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
