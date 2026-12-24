import { z } from 'zod';
import { InterviewType, Difficulty } from '@prisma/client';

export const historyQuerySchema = z.object({
  page: z.string().optional().transform(val => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform(val => (val ? parseInt(val, 10) : 10)),
  sortBy: z.enum(['createdAt', 'completedAt', 'overallScore']).optional().default('completedAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  company: z.string().optional(),
  role: z.string().optional(),
  interviewType: z.nativeEnum(InterviewType).optional(),
  difficulty: z.nativeEnum(Difficulty).optional(),
  minScore: z.string().optional().transform(val => (val ? parseInt(val, 10) : undefined)),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const analyticsQuerySchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});
