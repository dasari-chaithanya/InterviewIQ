import { ResumeAnalysisProvider } from './resume-analysis.provider';
import { ResumeAnalysisResult } from './types';

export class MockResumeAnalysisProvider implements ResumeAnalysisProvider {
  async analyzeResume(resumeTitle: string, fileName: string, version: number): Promise<ResumeAnalysisResult> {
    // Generate deterministic values based on input
    const seed = (resumeTitle.length + fileName.length + version) * 7;
    
    // Simulate AI processing time
    await new Promise(resolve => setTimeout(resolve, 3000));

    const overallScore = 60 + (seed % 35); // 60 to 95
    const atsScore = 55 + (seed % 40); // 55 to 95

    return {
      overallScore,
      atsScore,
      summary: `A strong resume demonstrating solid experience in software development. The candidate effectively highlights technical skills but could improve the phrasing of impact statements in the most recent role. Version ${version} analysis.`,
      strengths: [
        'Clear chronological progression',
        'Strong technical keywords presence',
        'Good use of action verbs'
      ],
      weaknesses: [
        'Some bullet points lack measurable impact',
        'Summary section is slightly generic',
        'Inconsistent date formatting'
      ],
      missingKeywords: [
        'Agile',
        'CI/CD',
        'Docker',
        'Microservices'
      ],
      detectedSkills: [
        'JavaScript',
        'TypeScript',
        'React',
        'Node.js',
        'SQL'
      ],
      experienceAnalysis: [
        {
          role: 'Senior Developer',
          feedback: 'Excellent description of responsibilities. Consider adding more metrics.'
        }
      ],
      educationAnalysis: {
        feedback: 'Education section is concise and well-placed.',
        score: 90
      },
      projectsAnalysis: [
        {
          name: 'E-commerce Platform',
          feedback: 'Good project, highlights full-stack capabilities well.'
        }
      ],
      recommendations: [
        'Quantify achievements (e.g. increased performance by 20%)',
        'Add a dedicated skills section at the top',
        'Include links to active GitHub repositories'
      ]
    };
  }
}
