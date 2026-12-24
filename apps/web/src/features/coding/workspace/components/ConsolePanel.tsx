"use client";

import { ListChecks, Terminal, Upload } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProblemDetail, RunResult, SubmissionDetail } from "@/services/coding/coding.types";
import { SubmissionResult } from "../../submission/SubmissionResult";
import { TestCasePanel } from "./TestCasePanel";

export type ConsoleTab = "tests" | "output" | "submission";

const TABS = [
  { value: "tests", label: "Test Cases", icon: ListChecks },
  { value: "output", label: "Output", icon: Terminal },
  { value: "submission", label: "Submission", icon: Upload },
] as const;

interface ConsolePanelProps {
  problem: ProblemDetail;
  tab: ConsoleTab;
  onTabChange: (tab: ConsoleTab) => void;
  run?: RunResult;
  isRunning: boolean;
  submission?: SubmissionDetail;
  isSubmitting: boolean;
}

export function ConsolePanel({ problem, tab, onTabChange, run, isRunning, submission, isSubmitting }: ConsolePanelProps) {
  const totalCases = problem.sampleCases.length + problem.hiddenCaseCount;

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => onTabChange(value as ConsoleTab)}
      className="h-full flex flex-col gap-0 bg-card border-t"
    >
      <div className="h-10 border-b bg-muted/30 px-2 flex items-center shrink-0 overflow-x-auto">
        <TabsList className="h-8 bg-transparent p-0">
          {TABS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="text-xs">
              <Icon className="mr-2 size-3.5" />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      <div className="flex-1 overflow-auto bg-background/50">
        <TabsContent value="tests" className="m-0">
          <TestCasePanel sampleCases={problem.sampleCases} result={run} isRunning={isRunning} />
        </TabsContent>

        <TabsContent value="output" className="m-0 p-4">
          {run?.output ? (
            <pre className="font-mono text-sm whitespace-pre-wrap break-all">{run.output}</pre>
          ) : (
            <p className="text-sm text-muted-foreground">
              {run ? "Your last run printed nothing." : "Text that your code prints during a run appears here."}
            </p>
          )}
        </TabsContent>

        <TabsContent value="submission" className="m-0 p-4">
          {isSubmitting ? (
            <p role="status" className="text-sm text-muted-foreground animate-pulse">Judging {totalCases} test cases...</p>
          ) : submission ? (
            <SubmissionResult submission={submission} linkToReport />
          ) : (
            <p className="text-sm text-muted-foreground">
              Submit to check your code against all {totalCases} test cases, {problem.hiddenCaseCount} of them hidden.
            </p>
          )}
        </TabsContent>
      </div>
    </Tabs>
  );
}
