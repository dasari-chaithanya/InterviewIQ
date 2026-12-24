import { ExperienceLevel } from '@prisma/client';

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  headline?: string;
  bio?: string;
  location?: string;
  timezone?: string;
  experienceLevel?: ExperienceLevel;
  preferredLanguage?: string;
  targetRole?: string;
  targetCompanies?: string[];
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
}

export interface UpdatePreferencesInput {
  theme?: 'light' | 'dark' | 'system';
  notifications?: {
    email?: boolean;
    push?: boolean;
  };
  interviewPreferences?: any;
  codingPreferences?: any;
  accessibility?: any;
  language?: string;
  timezone?: string;
}
