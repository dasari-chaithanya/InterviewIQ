import axios from "axios";
import { apiClient } from "@/lib/api/api.client";
import { AnalysisStatus, ResumeAnalysis, SectionAnalysis } from "./resume-analysis.types";

/** Every result is null until the analysis is complete. */
interface ApiResumeAnalysis {
  processingStatus: AnalysisStatus;
  processingCompletedAt: string | null;
  overallScore: number | null;
  atsScore: number | null;
  summary: string | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  missingKeywords: string[] | null;
  detectedSkills: string[] | null;
  experienceAnalysis: SectionAnalysis | null;
  educationAnalysis: SectionAnalysis | null;
  projectsAnalysis: SectionAnalysis | null;
  recommendations: string[] | null;
}

function toAnalysis(analysis: ApiResumeAnalysis): ResumeAnalysis {
  const sections: [string, SectionAnalysis | null][] = [
    ["Projects", analysis.projectsAnalysis],
    ["Experience", analysis.experienceAnalysis],
    ["Education", analysis.educationAnalysis],
  ];
  return {
    status: analysis.processingStatus,
    completedAt: analysis.processingCompletedAt,
    overallScore: analysis.overallScore ?? 0,
    atsScore: analysis.atsScore ?? 0,
    summary: analysis.summary ?? "",
    strengths: analysis.strengths ?? [],
    weaknesses: analysis.weaknesses ?? [],
    missingKeywords: analysis.missingKeywords ?? [],
    detectedSkills: analysis.detectedSkills ?? [],
    sections: sections.flatMap(([name, section]) => (section ? [{ name, analysis: section }] : [])),
    recommendations: analysis.recommendations ?? [],
  };
}

export const resumeAnalysisService = {
  /** Null when this resume was never analyzed. */
  async getAnalysis(resumeId: string): Promise<ResumeAnalysis | null> {
    try {
      return toAnalysis((await apiClient.get(`/resumes/${resumeId}/analysis`)).data.data.analysis);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) return null;
      throw error;
    }
  },

  async analyze(resumeId: string, again: boolean): Promise<ResumeAnalysis> {
    const response = await apiClient.post(`/resumes/${resumeId}/analysis${again ? "/reanalyze" : ""}`);
    return toAnalysis(response.data.data.analysis);
  },
};
