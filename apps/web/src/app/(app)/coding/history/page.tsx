"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useSubmissionHistory } from "@/services/coding/use-coding";
import { PageError, PageLoading, PageMessage } from "@/features/coding/components/PageState";
import { SubmissionTable } from "@/features/coding/submission/SubmissionTable";

const PAGE_SIZE = 20;

export default function CodingHistoryPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useSubmissionHistory(page, PAGE_SIZE);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full space-y-6 pb-20">
      <div className="space-y-1 border-b pb-6">
        <h1 className="text-3xl font-bold tracking-tight">Submissions</h1>
        <p className="text-muted-foreground">Every solution you submitted, newest first.</p>
      </div>

      {isLoading ? (
        <PageLoading />
      ) : error || !data ? (
        <PageError onRetry={() => refetch()} />
      ) : data.total === 0 ? (
        <PageMessage title="No submissions yet">
          <Button asChild><Link href="/coding/problems">Browse problems</Link></Button>
        </PageMessage>
      ) : (
        <>
          <SubmissionTable submissions={data.submissions} />
          {data.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Page {page} of {data.totalPages}, {data.total} submissions</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
