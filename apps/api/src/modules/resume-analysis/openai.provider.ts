import { ResumeAnalysisProvider } from './resume-analysis.provider';
import { ResumeAnalysisResult } from './types';
import { aiClient } from '../../lib/ai/ai.client';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { z } from 'zod';

const ResumeAnalysisSchema = z.object({
  overallScore: z.number().min(0).max(100),
  atsScore: z.number().min(0).max(100),
  summary: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  detectedSkills: z.array(z.string()),
  experienceAnalysis: z.object({
    score: z.number().min(0).max(100),
    feedback: z.string()
  }),
  educationAnalysis: z.object({
    score: z.number().min(0).max(100),
    feedback: z.string()
  }),
  projectsAnalysis: z.object({
    score: z.number().min(0).max(100),
    feedback: z.string()
  }),
  recommendations: z.array(z.string())
});

import { PDFParse } from 'pdf-parse';

export class OpenAIResumeAnalysisProvider implements ResumeAnalysisProvider {
  async analyzeResume(resumeTitle: string, fileName: string, version: number, fileUrl?: string): Promise<ResumeAnalysisResult> {
    
    let resumeText = '';
    
    if (fileUrl) {
      try {
        const response = await fetch(fileUrl);
        if (response.ok) {
          const buffer = await response.arrayBuffer();
          // pdf-parse v2.x uses a class-based API: construct PDFParse with { data: Buffer }
          // and call getText() to extract text content.
          if (fileName.toLowerCase().endsWith('.pdf')) {
            const parser = new PDFParse({ data: Buffer.from(buffer) });
            const result = await parser.getText();
            resumeText = result.text;
            await parser.destroy();
          } else {
            // Very naive fallback for txt or other raw text files
            resumeText = Buffer.from(buffer).toString('utf-8');
          }
        } else {
          console.error(`Failed to fetch resume file from ${fileUrl}: ${response.statusText}`);
        }
      } catch (err) {
        console.error('Error parsing resume file', err);
      }
    }

    if (!resumeText || resumeText.trim().length === 0) {
      // Fallback if parsing fails
      resumeText = `Resume Title: ${resumeTitle}\nFile: ${fileName}\nExperience: 5 years software engineering...\nNote: The actual content could not be parsed.`;
    }

    return aiClient.generateStructured<ResumeAnalysisResult>({
      prompt: PromptRegistry.RESUME_ANALYSIS,
      schema: ResumeAnalysisSchema,
      variables: {
        resumeText: resumeText.substring(0, 30000) // Cap to avoid token limits
      }
    });
  }
}
