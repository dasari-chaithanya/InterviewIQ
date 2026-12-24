"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Language, LANGUAGES } from "@/services/coding/coding.types";

interface WorkspaceState {
  language: Language;
  isFullscreen: boolean;
  /** Unsent code by problem and language. Kept in this browser only. */
  drafts: Record<string, string>;

  setLanguage: (language: Language) => void;
  setFullscreen: (isFullscreen: boolean) => void;
  saveDraft: (problemId: string, language: Language, code: string) => void;
  clearDraft: (problemId: string, language: Language) => void;
}

export const draftKey = (problemId: string, language: Language) => `${problemId}_${language}`;

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      language: "javascript",
      isFullscreen: false,
      drafts: {},

      setLanguage: (language) => set({ language }),
      setFullscreen: (isFullscreen) => set({ isFullscreen }),
      saveDraft: (problemId, language, code) =>
        set((state) => ({ drafts: { ...state.drafts, [draftKey(problemId, language)]: code } })),
      clearDraft: (problemId, language) =>
        set((state) => {
          const drafts = { ...state.drafts };
          delete drafts[draftKey(problemId, language)];
          return { drafts };
        }),
    }),
    {
      name: "interview-iq-workspace-store",
      version: 1,
      partialize: ({ language, drafts }) => ({ language, drafts }),
      // Version 0 also stored simulated runs, which are dropped here. The code is kept.
      migrate: (stored) => {
        const old = stored as { language?: string; code?: Record<string, string> } | undefined;
        const known = LANGUAGES.find(({ value }) => value === old?.language);
        return { language: known?.value ?? "javascript", drafts: old?.code ?? {} };
      },
    }
  )
);
