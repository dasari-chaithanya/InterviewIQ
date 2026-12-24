import { z } from 'zod';
import { ProgrammingLanguage } from '@prisma/client';

export const runExecutionSchema = z.object({
  workspaceId: z.string().uuid(),
  language: z.nativeEnum(ProgrammingLanguage),
  sourceCode: z.string().min(1, 'Source code cannot be empty'),
  stdin: z.string().optional(),
});
