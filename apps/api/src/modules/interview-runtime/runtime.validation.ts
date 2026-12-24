import { z } from 'zod';
import { AnswerFormat } from '@prisma/client';

export const startInterviewSchema = z.object({}); // Currently empty

export const updateRuntimeSchema = z.object({
  action: z.enum(['NEXT', 'PREV', 'JUMP']),
  targetIndex: z.number().int().min(0).optional(),
});

export const saveAnswerSchema = z.object({
  answer: z.string().optional(),
  answerFormat: z.nativeEnum(AnswerFormat).optional().default(AnswerFormat.TEXT),
  durationSeconds: z.number().int().min(0).optional().default(0),
  isComplete: z.boolean().default(false),
  metadata: z.any().optional(),
});
