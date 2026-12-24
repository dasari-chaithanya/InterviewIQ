import { z } from 'zod';
import { ResumeStatus } from '@prisma/client';

export const uploadResumeSchema = z.object({
  /** Defaults to the file's name. */
  title: z.string().min(1, 'Title is required').max(100, 'Title is too long').optional(),
});

export const updateResumeSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title is too long').optional(),
  isPrimary: z.boolean().optional(),
  status: z.nativeEnum(ResumeStatus).optional(),
});

export const resumeQuerySchema = z.object({
  page: z.string().optional().transform(val => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform(val => (val ? parseInt(val, 10) : 10)),
  sortBy: z.enum(['uploadedAt', 'updatedAt', 'title', 'version']).optional().default('uploadedAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  status: z.nativeEnum(ResumeStatus).optional(),
  isPrimary: z.string().optional().transform(val => (val === 'true' ? true : val === 'false' ? false : undefined)),
});
