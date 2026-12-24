import { z } from 'zod';
import { ProgrammingLanguage } from '@prisma/client';

export const createWorkspaceSchema = z.object({
  problemId: z.string().uuid(),
  language: z.nativeEnum(ProgrammingLanguage).optional(),
});

export const updateWorkspaceSchema = z.object({
  currentCode: z.string(),
  isAutosave: z.boolean().optional().default(false),
  metadata: z.any().optional(),
});

export const changeLanguageSchema = z.object({
  language: z.nativeEnum(ProgrammingLanguage),
});
