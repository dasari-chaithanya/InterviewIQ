"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSubmission } from "@/services/coding/use-coding";
import { PageError, PageLoading, PageMessage } from "@/features/coding/components/PageState";
import { CodeReviewCard } from "@/features/coding/submission/CodeReviewCard";
import { SubmissionResult } from "@/features/coding/submission/SubmissionResult";

export default function CodingReportPage({ params }: { params: Promise<{ submissionId: string }> }) {
  const { submissionId } = use(params);
  const { data: submission, isLoading, error, refetch } = useSubmission(submissionId);

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full space-y-6 pb-20">
      <Button variant="ghost" size="sm" asChild className="text-muted-foreground -ml-2">
        <Link href="/coding/history"><ArrowLeft className="mr-2 size-4" /> All submissions</Link>
      </Button>

      {isLoading ? (
        <PageLoading />
      ) : error ? (
        <PageError onRetry={() => refetch()} />
      ) : !submission ? (
        <PageMessage title="Submission not found">
          <p>It may have been deleted.</p>
        </PageMessage>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight">{submission.problemTitle}</h1>
              <p className="text-muted-foreground text-sm">
                {submission.difficulty} · {submission.language} · {new Date(submission.submittedAt).toLocaleString()}
              </p>
            </div>
            <Button asChild><Link href={`/coding/workspace/${submission.problemId}`}>Open workspace</Link></Button>
          </div>

          <Card>
            <CardHeader><CardTitle>Test results</CardTitle></CardHeader>
            <CardContent><SubmissionResult submission={submission} /></CardContent>
          </Card>

          <CodeReviewCard submissionId={submission.id} />

          <Card>
            <CardHeader><CardTitle>Submitted code</CardTitle></CardHeader>
            <CardContent>
              <pre className="bg-muted/50 border rounded-md p-4 text-sm font-mono overflow-x-auto">{submission.code}</pre>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
