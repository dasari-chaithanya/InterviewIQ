import { checkResume } from '../../src/modules/resume-analysis/resume.checks';
import { extractResumeText } from '../../src/modules/resume-analysis/resume.text';
import { OllamaResumeAnalysisProvider } from '../../src/modules/resume-analysis/ollama.provider';
import { OllamaCodeReviewProvider } from '../../src/modules/coding-review/ollama.provider';
import { fillTemplate } from '../../src/lib/ai/prompt.template';

const RESUME = `Asha Rao
asha.rao@example.com | +91 98765 43210 | github.com/example
EDUCATION
B.Tech in Computer Science
TECHNICAL SKILLS
Java, C++, Python
PROJECTS
Attendance app: cut manual entry time by 40% for 120 users
${'Built and tested a feature with the team. '.repeat(20)}`;

const reply = (value: unknown) => ({ generateStructured: async <T>() => value as T });

describe('resume checks', () => {
  it('passes a complete resume and names what is missing in a bare one', () => {
    expect(checkResume(RESUME).filter((c) => !c.passed)).toEqual([]);
    expect(checkResume('Asha Rao, developer').filter((c) => !c.passed).map((c) => c.label)).toContain('Email address');
  });

  it.each([
    ['Cut the time from 6 minutes to 1 minute', true], ['Used by 120 students', true], ['Trained on 20,000 listings', true],
    ['3x faster', true], ['2023 onwards', false], ['Intern for 6 months', false], ['CGPA 8.4 of 10', false],
  ])('"%s" is a result with a number: %s', (line, expected) => {
    expect(checkResume(line).find((c) => c.label === 'Results with numbers')!.passed).toBe(expected);
  });

  it('refuses files without readable text instead of inventing some', async () => {
    await expect(extractResumeText(Buffer.from('x'), 'resume.txt')).rejects.toThrow('Only PDF and DOCX');
  });
});

describe('resume analysis', () => {
  it('drops skills that are not in the resume, and sections that do not exist', async () => {
    const section = (score: number) => ({ score, feedback: 'ok' });
    const result = await new OllamaResumeAnalysisProvider(reply({
      detectedSkills: ['Java', 'JavaScript', 'C++'],
      missingKeywords: ['Docker', 'python'],
      experience: section(10), education: section(80), projects: section(60),
      strengths: [], weaknesses: [], recommendations: ['Add links'], summary: 'Good.',
    })).analyzeResume(RESUME);
    expect(result).toMatchObject({
      detectedSkills: ['Java', 'C++'], missingKeywords: ['Docker'],
      experienceAnalysis: { score: null }, atsScore: 100, overallScore: 80,
    });
  });
});

describe('code review', () => {
  it('takes correctness from the tests and not from the model', async () => {
    const result = await new OllamaCodeReviewProvider(reply({
      readabilityScore: 90, maintainabilityScore: 90, performanceScore: 90, bestPracticesScore: 90,
    })).reviewSubmission({
      problemTitle: '', problemDescription: '', language: 'PYTHON', sourceCode: '', status: 'WRONG_ANSWER',
      passedTests: 3, totalTests: 12,
    });
    expect(result).toMatchObject({ correctnessScore: 25, overallScore: 77 });
  });
});

it('puts code into a prompt unchanged', () => {
  expect(fillTemplate('{{code}}|{{other}}', { code: "a.replace(x, '$&$$') {{other}}", other: 'o' }))
    .toBe("a.replace(x, '$&$$') {{other}}|o");
});
