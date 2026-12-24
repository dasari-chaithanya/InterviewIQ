import { z } from 'zod';
import { ProblemDifficulty, ProblemCategory, ProgrammingLanguage, SubmissionStatus } from '@prisma/client';

export const historyQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).default('20'),
  difficulty: z.nativeEnum(ProblemDifficulty).optional(),
  category: z.nativeEnum(ProblemCategory).optional(),
  language: z.nativeEnum(ProgrammingLanguage).optional(),
  status: z.nativeEnum(SubmissionStatus).optional(),
  company: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const analyticsQuerySchema = z.object({
  timeframe: z.enum(['week', 'month', 'all']).default('all')
});

export const learningQuerySchema = z.object({
  targetCompany: z.string().optional()
});
