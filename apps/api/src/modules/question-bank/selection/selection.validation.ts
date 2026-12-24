import { z } from 'zod';
import { InterviewType, QuestionType } from '@prisma/client';

const trimmedSlug = z
  .string()
  .min(1)
  .max(100)
  .transform((value) => value.trim())
  .refine((value) => value.length > 0, { message: 'Slug must not be blank' });

const uniqueValues = (values: string[]) => new Set(values).size === values.length;

export const selectFromBankSchema = z
  .object({
    roleSlug: trimmedSlug.optional(),
    count: z.number().int().min(1).max(20).optional(),
    difficultyMode: z.enum(['EASY', 'MEDIUM', 'HARD', 'MIXED']).optional(),
    difficultyDistribution: z
      .object({
        EASY: z.number().int().min(0).max(20).optional(),
        MEDIUM: z.number().int().min(0).max(20).optional(),
        HARD: z.number().int().min(0).max(20).optional(),
      })
      .strict()
      .optional(),
    interviewType: z.nativeEnum(InterviewType).optional(),
    questionTypes: z
      .array(z.nativeEnum(QuestionType))
      .min(1)
      .max(8)
      .optional()
      .refine((types) => !types || uniqueValues(types), {
        message: 'questionTypes must not contain duplicates',
      }),
    skillSlugs: z
      .array(trimmedSlug)
      .max(28)
      .optional()
      .refine((slugs) => !slugs || uniqueValues(slugs), {
        message: 'skillSlugs must not contain duplicates',
      }),
    topicSlugs: z
      .array(trimmedSlug)
      .max(81)
      .optional()
      .refine((slugs) => !slugs || uniqueValues(slugs), {
        message: 'topicSlugs must not contain duplicates',
      }),
    excludeQuestionIds: z
      .array(z.string().uuid())
      .max(100)
      .optional()
      .refine((ids) => !ids || uniqueValues(ids), {
        message: 'excludeQuestionIds must not contain duplicates',
      }),
    seed: z.number().int().min(0).max(4294967295).optional(),
    diversity: z
      .object({ maxPerSkill: z.number().int().min(1).max(100) })
      .strict()
      .optional(),
  })
  .strict();

export type SelectFromBankInput = z.infer<typeof selectFromBankSchema>;
