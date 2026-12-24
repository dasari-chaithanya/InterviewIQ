import { z } from 'zod';
import { ProgrammingLanguage } from '@prisma/client';

export const submitSolutionSchema = z.object({
  workspaceId: z.string().uuid(),
  language: z.nativeEnum(ProgrammingLanguage),
  sourceCode: z.string().trim().min(1, 'Source code cannot be empty').max(50_000, 'Source code is too long'),
});
