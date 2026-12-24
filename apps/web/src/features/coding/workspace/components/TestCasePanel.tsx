"use client";

import { RunResult, SampleCase, SampleResult } from "@/services/coding/coding.types";
import { cn } from "@/lib/utils";
import { VerdictBadge } from "../../components/VerdictBadge";

interface TestCasePanelProps {
  sampleCases: SampleCase[];
  result?: RunResult;
  isRunning: boolean;
}

export function TestCasePanel({ sampleCases, result, isRunning }: TestCasePanelProps) {
  if (isRunning) {
    return <p role="status" className="p-4 text-sm text-muted-foreground animate-pulse">Running your code...</p>;
  }

  const passed = result?.cases.filter((testCase) => testCase.verdict === "Accepted").length ?? 0;
  const cases: (SampleCase & Partial<SampleResult>)[] = result?.cases.length ? result.cases : sampleCases;

  return (
    <div className="p-4 space-y-4">
      {result ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <VerdictBadge verdict={result.verdict} className="text-lg" />
          {result.verdict !== "Compilation Error" && result.cases.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {passed} of {result.cases.length} sample cases passed · {result.executionTimeMs} ms · {result.memoryMb} MB
            </span>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Run your code to check it against these sample cases.</p>
      )}

      {result?.error && <ErrorText text={result.error} />}

      {cases.map((testCase, index) => (
        <div key={index} className="rounded-lg border bg-card overflow-hidden">
          <div className="px-4 py-2 border-b flex items-center justify-between text-sm font-medium">
            <span>Case {index + 1}</span>
            {testCase.verdict && <VerdictBadge verdict={testCase.verdict} />}
          </div>
          <div className="p-4 space-y-3 text-sm">
            <Value label="Input" text={testCase.input} />
            <Value label="Expected" text={testCase.expectedOutput} />
            {testCase.actualOutput != null && (
              <Value label="Your answer" text={testCase.actualOutput} isWrong={testCase.verdict !== "Accepted"} />
            )}
            {testCase.error && <ErrorText text={testCase.error} />}
          </div>
        </div>
      ))}
    </div>
  );
}

function Value({ label, text, isWrong }: { label: string; text: string; isWrong?: boolean }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <pre className={cn(
        "font-mono p-2 rounded-md whitespace-pre-wrap break-all",
        isWrong ? "bg-red-500/10 text-red-600" : "bg-muted/50"
      )}>{text}</pre>
    </div>
  );
}

function ErrorText({ text }: { text: string }) {
  return (
    <pre className="bg-red-500/5 text-red-600 border border-red-500/20 p-3 rounded-md text-sm font-mono whitespace-pre-wrap break-all">
      {text}
    </pre>
  );
}
