"use client";

import { Loader2, Play, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Language, LANGUAGES } from "@/services/coding/coding.types";
import { useWorkspaceStore } from "../store/use-workspace-store";

interface WorkspaceToolbarProps {
  isRunning: boolean;
  isSubmitting: boolean;
  canSend: boolean;
  onRun: () => void;
  onSubmit: () => void;
  onReset: () => void;
}

export function WorkspaceToolbar({ isRunning, isSubmitting, canSend, onRun, onSubmit, onReset }: WorkspaceToolbarProps) {
  const { language, setLanguage } = useWorkspaceStore();

  return (
    <div className="h-14 border-b bg-card flex items-center justify-between gap-2 px-4 shrink-0">
      <div className="flex items-center gap-2">
        <Select items={LANGUAGES} value={language} onValueChange={(value) => setLanguage(value as Language)}>
          <SelectTrigger className="w-[140px] h-9" aria-label="Language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGES.map(({ value, label }) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onReset}>
          <RotateCcw className="size-4 mr-2" /> Reset code
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={!canSend} onClick={onRun} title="Ctrl + Enter">
          {isRunning ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Play className="mr-2 size-4 fill-current" />}
          {isRunning ? "Running" : "Run"}
        </Button>
        <Button
          size="sm"
          disabled={!canSend}
          onClick={onSubmit}
          title="Ctrl + Shift + Enter"
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          {isSubmitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Upload className="mr-2 size-4" />}
          {isSubmitting ? "Submitting" : "Submit"}
        </Button>
      </div>
    </div>
  );
}
