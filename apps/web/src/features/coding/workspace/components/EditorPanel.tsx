"use client";

import Editor from "@monaco-editor/react";
import { Loader2 } from "lucide-react";
import { Language } from "@/services/coding/coding.types";

interface EditorPanelProps {
  language: Language;
  code: string;
  onChange: (code: string) => void;
}

export function EditorPanel({ language, code, onChange }: EditorPanelProps) {
  return (
    <div className="h-full w-full bg-[#1e1e1e]">
      <Editor
        height="100%"
        path={`solution.${language}`}
        language={language}
        theme="vs-dark"
        value={code}
        // Undefined and unchanged values come from switching languages, not from typing.
        onChange={(value) => value !== undefined && value !== code && onChange(value)}
        loading={<Loader2 className="size-8 animate-spin text-muted-foreground" />}
        options={{
          fontSize: 14,
          wordWrap: "on",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          padding: { top: 16, bottom: 16 },
        }}
      />
    </div>
  );
}
