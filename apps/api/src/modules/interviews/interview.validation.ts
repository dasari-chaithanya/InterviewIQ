import { z } from 'zod';
import { InterviewType, Difficulty, InterviewStatus } from '@prisma/client';

export const createSessionSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  role: z.string().min(1, 'Role is required'),
  company: z.string().min(1, 'Company is required'),
  difficulty: z.nativeEnum(Difficulty),
  durationMinutes: z.number().int().min(15).max(180),
  questionCount: z.number().int().min(1).max(20),
  interviewType: z.nativeEnum(InterviewType),
  resumeId: z.string().uuid().optional().nullable(),
  focusAreas: z.any().optional(),
});

export const updateSessionSchema = createSessionSchema.partial();

/**
 * Phase 5 scheduling input. The browser sends a wall-clock datetime plus an
 * explicit IANA zone — never a pre-converted UTC instant, never an offset.
 * Conversion happens server-side (see scheduling.util).
 */
export const scheduleSessionSchema = z
  .object({
    scheduledAtLocal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'scheduledAtLocal must be "YYYY-MM-DDTHH:mm"'),
    timeZone: z.string().min(1, 'timeZone is required').max(100),
  })
  .strict();

export type ScheduleSessionInput = z.infer<typeof scheduleSessionSchema>;

export const queryParamsSchema = z.object({  page: z.string().optional().transform(val => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform(val => (val ? parseInt(val, 10) : 10)),
  sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'startedAt']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  status: z.nativeEnum(InterviewStatus).optional(),
  role: z.string().optional(),
  company: z.string().optional(),
  interviewType: z.nativeEnum(InterviewType).optional(),
  difficulty: z.nativeEnum(Difficulty).optional(),
});
