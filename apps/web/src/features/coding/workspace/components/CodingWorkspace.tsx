"use client";

import { useCallback, useEffect, useState } from "react";
import { ProblemDetail } from "@/services/coding/coding.types";
import { useRunCode, useSubmitSolution } from "@/services/coding/use-coding";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { cn } from "@/lib/utils";
import { draftKey, useWorkspaceStore } from "../store/use-workspace-store";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { WorkspaceToolbar } from "./WorkspaceToolbar";
import { ProblemPanel } from "./ProblemPanel";
import { EditorPanel } from "./EditorPanel";
import { ConsolePanel, ConsoleTab } from "./ConsolePanel";

export function CodingWorkspace({ problem }: { problem: ProblemDetail }) {
  const { language, drafts, isFullscreen, saveDraft, clearDraft } = useWorkspaceStore();
  const [tab, setTab] = useState<ConsoleTab>("tests");
  const run = useRunCode();
  const submit = useSubmitSolution();

  const code = drafts[draftKey(problem.id, language)] ?? problem.starterCode[language] ?? "";
  const isBusy = run.isPending || submit.isPending;
  const canSend = !isBusy && code.trim().length > 0;

  const runMutate = run.mutate;
  const handleRun = useCallback(() => {
    if (!canSend) return;
    setTab("tests");
    runMutate({ problemId: problem.id, language, code });
  }, [canSend, code, language, problem.id, runMutate]);

  const submitMutate = submit.mutate;
  const handleSubmit = useCallback(() => {
    if (!canSend) return;
    setTab("submission");
    submitMutate({ problemId: problem.id, language, code });
  }, [canSend, code, language, problem.id, submitMutate]);

  // Listens in the capture phase, so the editor does not also insert a line.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key !== "Enter") return;
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) handleSubmit();
      else handleRun();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [handleRun, handleSubmit]);

  return (
    <div className={cn(
      "flex flex-col bg-background overflow-hidden",
      isFullscreen ? "fixed inset-0 z-50" : "h-[calc(100vh-6rem)] md:h-[calc(100vh-7rem)] lg:h-[calc(100vh-8rem)]"
    )}>
      <WorkspaceHeader problem={problem} />

      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="h-full w-full">
          <ResizablePanel defaultSize="40%" minSize="25%" maxSize="60%">
            <ProblemPanel problem={problem} />
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize="60%" minSize="30%">
            <div className="h-full flex flex-col bg-card">
              <WorkspaceToolbar
                isRunning={run.isPending}
                isSubmitting={submit.isPending}
                canSend={canSend}
                onRun={handleRun}
                onSubmit={handleSubmit}
                onReset={() => clearDraft(problem.id, language)}
              />
              <ResizablePanelGroup direction="vertical" className="flex-1">
                <ResizablePanel defaultSize="60%" minSize="20%">
                  <EditorPanel
                    language={language}
                    code={code}
                    onChange={(value) => saveDraft(problem.id, language, value)}
                  />
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize="40%" minSize="15%">
                  <ConsolePanel
                    problem={problem}
                    tab={tab}
                    onTabChange={setTab}
                    run={run.data}
                    isRunning={run.isPending}
                    submission={submit.data}
                    isSubmitting={submit.isPending}
                  />
                </ResizablePanel>
              </ResizablePanelGroup>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
