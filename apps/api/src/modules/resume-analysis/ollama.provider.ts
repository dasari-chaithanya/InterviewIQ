import { z } from 'zod';
import type { StructuredClient } from '../../lib/ai/ai.types';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { ResumeAnalysisProvider } from './resume-analysis.provider';
import { checkResume, findSections } from './resume.checks';
import { ResumeAnalysisResult, SectionAnalysis } from './types';

/** About 4500 tokens, which leaves room for the instructions and the reply. */
const MAX_CHARACTERS = 18000;

const SectionSchema = z.object({
  feedback: z.string(),
  score: z.number().int().min(0).max(100),
});

const ResumeReviewSchema = z.object({
  detectedSkills: z.array(z.string()).max(25),
  experience: SectionSchema,
  education: SectionSchema,
  projects: SectionSchema,
  strengths: z.array(z.string()).max(5),
  weaknesses: z.array(z.string()).max(5),
  missingKeywords: z.array(z.string()).max(6),
  recommendations: z.array(z.string()).max(5),
  summary: z.string(),
});

/**
 * The model judges the writing. Everything that can be checked without it is worked
 * out here: the ATS score, the overall score, which sections exist, and whether a listed
 * skill is really in the resume.
 */
export class OllamaResumeAnalysisProvider implements ResumeAnalysisProvider {
  constructor(private readonly client: StructuredClient = ollamaClient) {}

  async analyzeResume(resumeText: string): Promise<ResumeAnalysisResult> {
    const present = findSections(resumeText);
    const names = Object.entries(present).filter(([, isPresent]) => isPresent).map(([name]) => name);
    const review = await this.client.generateStructured({
      prompt: PromptRegistry.RESUME_ANALYSIS,
      schema: ResumeReviewSchema,
      temperature: 0,
      variables: { resumeText: resumeText.slice(0, MAX_CHARACTERS), sections: names.join(', ') || 'none' },
    });
    const checks = checkResume(resumeText);
    const failed = checks.filter((check) => !check.passed);
    const atsScore = Math.round(((checks.length - failed.length) / checks.length) * 100);
    const sections = [
      toSection(review.experience, present.experience),
      toSection(review.education, present.education),
      toSection(review.projects, present.projects),
    ];
    const scores = [...sections.map((s) => s.score), atsScore].filter((s): s is number => s !== null);
    const mentions = (term: string) => isInText(term, resumeText);

    return {
      overallScore: Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length),
      atsScore,
      summary: review.summary,
      strengths: unique(review.strengths),
      weaknesses: unique(review.weaknesses),
      missingKeywords: unique(review.missingKeywords).filter((term) => !mentions(term)),
      detectedSkills: unique(review.detectedSkills).filter(mentions),
      experienceAnalysis: sections[0],
      educationAnalysis: sections[1],
      projectsAnalysis: sections[2],
      recommendations: unique([...failed.map((check) => check.advice), ...review.recommendations]),
    };
  }
}

function toSection({ score, feedback }: z.infer<typeof SectionSchema>, isPresent: boolean): SectionAnalysis {
  return { score: isPresent ? score : null, feedback };
}

const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

function isInText(term: string, text: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?<![\\w])${escaped}(?![\\w])`, 'i').test(text);
}
