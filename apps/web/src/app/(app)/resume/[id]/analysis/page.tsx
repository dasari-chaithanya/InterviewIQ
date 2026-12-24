"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isRunning, useAnalyzeResume, useResumeAnalysis } from "@/hooks/resume/use-resume-analysis";
import { AnalysisReport } from "@/features/resume/components/analysis/analysis-report";

export default function AnalysisPage() {
  const resumeId = useParams().id as string;
  const { data: analysis, isLoading, isError, refetch } = useResumeAnalysis(resumeId);
  const { mutate: analyze, isPending, isError: isStartError } = useAnalyzeResume(resumeId);

  // Opening the page of a resume that was never analyzed starts the first analysis.
  const hasStarted = useRef(false);
  useEffect(() => {
    if (analysis === null && !hasStarted.current) {
      hasStarted.current = true;
      analyze(false);
    }
  }, [analysis, analyze]);

  const isWorking = isPending || isRunning(analysis);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/resume" aria-label="Back to resumes"><ArrowLeft className="size-4" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Resume analysis</h1>
            {analysis?.status === "COMPLETED" && analysis.completedAt && (
              <p className="text-sm text-muted-foreground">
                Finished {new Date(analysis.completedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
        {analysis?.status === "COMPLETED" && (
          <Button variant="outline" onClick={() => analyze(true)} disabled={isWorking}>
            <RefreshCw className="mr-2 size-4" /> Analyze again
          </Button>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : isError ? (
        <Problem title="The analysis could not be loaded" action="Try again" onAction={() => refetch()} />
      ) : isWorking ? (
        <div role="status" className="flex flex-col items-center gap-3 py-24 text-center">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="font-medium">Reading your resume</p>
          <p className="text-sm text-muted-foreground max-w-sm">
            The model runs on your own computer, so this can take a minute or two. You can leave this page and come back.
          </p>
        </div>
      ) : analysis?.status === "COMPLETED" ? (
        <AnalysisReport analysis={analysis} />
      ) : analysis?.status === "FAILED" ? (
        <Problem
          title="The analysis did not finish"
          detail="Check that Ollama is running, and that the file has text you can select. A scanned image cannot be read."
          action="Try again"
          onAction={() => analyze(true)}
        />
      ) : (
        isStartError && (
          <Problem title="The analysis could not be started" action="Try again" onAction={() => analyze(false)} />
        )
      )}
    </div>
  );
}

function Problem({ title, detail, action, onAction }: { title: string; detail?: string; action: string; onAction: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      {detail && <p className="text-sm text-muted-foreground max-w-md">{detail}</p>}
      <Button onClick={onAction}>{action}</Button>
    </div>
  );
}
