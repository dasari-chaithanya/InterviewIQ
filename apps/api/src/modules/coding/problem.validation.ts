import { z } from 'zod';
import { ProblemDifficulty, ProblemCategory } from '@prisma/client';

export const problemQuerySchema = z.object({
  page: z.string().optional().transform(val => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform(val => (val ? parseInt(val, 10) : 20)),
  search: z.string().optional(),
  difficulty: z.nativeEnum(ProblemDifficulty).optional(),
  category: z.nativeEnum(ProblemCategory).optional(),
  company: z.string().optional(),
  topic: z.string().optional(),
  minTime: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
  maxTime: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
  bookmarkedOnly: z.string().optional().transform(val => val === 'true'),
});

export const bookmarkSchema = z.object({
  // Empty, can add metadata later if needed
});
