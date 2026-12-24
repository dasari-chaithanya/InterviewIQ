import { z } from 'zod';
import { ExperienceLevel } from '@prisma/client';

export const updateProfileSchema = z.object({
  firstName: z.string().min(1, 'First name must not be empty').optional(),
  lastName: z.string().min(1, 'Last name must not be empty').optional(),
  headline: z.string().optional(),
  bio: z.string().optional(),
  location: z.string().optional(),
  timezone: z.string().optional(),
  experienceLevel: z.nativeEnum(ExperienceLevel).optional(),
  preferredLanguage: z.string().optional(),
  targetRole: z.string().optional(),
  targetCompanies: z.array(z.string()).optional(),
  linkedinUrl: z.string().url('Invalid LinkedIn URL').optional().or(z.literal('')),
  githubUrl: z.string().url('Invalid GitHub URL').optional().or(z.literal('')),
  portfolioUrl: z.string().url('Invalid Portfolio URL').optional().or(z.literal('')),
});

export const updatePreferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  notifications: z.object({
    email: z.boolean().optional(),
    push: z.boolean().optional(),
  }).optional(),
  interviewPreferences: z.any().optional(),
  codingPreferences: z.any().optional(),
  accessibility: z.any().optional(),
  language: z.string().optional(),
  timezone: z.string().optional(),
});
