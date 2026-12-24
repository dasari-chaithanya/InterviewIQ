export interface ResumeCheck {
  label: string;
  passed: boolean;
  advice: string;
}

const heading = (words: string) => new RegExp(`^[^a-z\\n]{0,4}(?:\\w+[ &]+){0,3}(?:${words})\\b.{0,30}$`, 'im');

/** A number with a unit, such as "40%", "120 students" or "6 minutes". Years and lengths of time in a job do not count. */
const RESULT = /(?<![\d.,+/-])(?!(?:19|20)\d\d\b)\d[\d,]*(?:\.\d+)?\+?\s?(?:%|[xk]\b|ms\b|(?!months?\b|years?\b)[a-z]{3,})/;

export interface ResumeSections {
  experience: boolean;
  education: boolean;
  projects: boolean;
  skills: boolean;
}

export function findSections(text: string): ResumeSections {
  return {
    experience: heading('experience|employment|internships?').test(text),
    education: heading('education|academics?|qualifications?').test(text),
    projects: heading('projects?').test(text),
    skills: heading('skills|technologies|competencies').test(text),
  };
}

/** What an applicant tracking system needs to read a resume. These are plain rules, with no model. */
export function checkResume(text: string): ResumeCheck[] {
  const sections = findSections(text);
  const words = text.split(/\s+/).length;
  const phone = (text.match(/\+?\d[\d\s().-]{8,}\d/g) ?? []).some((n) => /^\d{10,13}$/.test(n.replace(/\D/g, '')));
  return [
    { label: 'Email address', passed: /[\w.+-]+@[\w-]+\.[\w.]+/.test(text), advice: 'Add your email address as text.' },
    { label: 'Phone number', passed: phone, advice: 'Add your phone number as text.' },
    { label: 'Profile link', passed: /(?:linkedin|github)\.com\/\S+/i.test(text), advice: 'Write out your LinkedIn or GitHub link.' },
    { label: 'Education heading', passed: sections.education, advice: 'Add a section with the heading "Education".' },
    { label: 'Skills heading', passed: sections.skills, advice: 'Add a section with the heading "Skills".' },
    { label: 'Experience or projects heading', passed: sections.experience || sections.projects, advice: 'Add a section with the heading "Projects" or "Experience".' },
    { label: 'Results with numbers', passed: RESULT.test(text), advice: 'Give at least one result with a number, such as a time saved or a score reached.' },
    { label: 'One to two pages of text', passed: words >= 150 && words <= 1100, advice: 'Keep the resume between about 150 and 1100 words.' },
  ];
}
