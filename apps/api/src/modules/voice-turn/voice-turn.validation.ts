import { z } from 'zod';

export const voiceTurnBodySchema = z
  .object({
    turnId: z.string().uuid('turnId must be a valid UUID'),
    language: z.string().min(2).max(10).optional(),
  })
  .strict();

export type VoiceTurnBody = z.infer<typeof voiceTurnBodySchema>;

/**
 * Dedicated schema for the voice-turn model response (candidate-safe fields only).
 *
 * Phase 3E: the model returns language only — responseText + action.
 * Phase 4A: plus a single explicit followUp intent flag.
 * Database identifiers (nextQuestionId) are resolved deterministically by the
 * backend from the session's persisted question ordering and must never come
 * from the model. followUp defaults to false so older clients that omit the
 * flag keep working (non-adaptive behavior preserved).
 */
export const voiceTurnModelSchema = z.object({
  responseText: z.string().min(1),
  action: z.enum(['CONTINUE', 'END']),
  followUp: z.boolean().default(false),
});

export type VoiceTurnModelOutput = z.infer<typeof voiceTurnModelSchema>;
