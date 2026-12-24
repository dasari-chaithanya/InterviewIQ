import { z } from 'zod';

/**
 * Minimal audio contract. Browsers record with MediaRecorder (Opus in
 * WebM/MP4); WAV/OGG/MP3 cover uploads and test fixtures. Parameters
 * (e.g. ";codecs=opus") are stripped before matching.
 */
export const SUPPORTED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
] as const;

export function baseMimeType(mimeType: string): string {
  return mimeType.split(';')[0]!.trim().toLowerCase();
}

export function isSupportedAudioMimeType(mimeType: string): boolean {
  return (SUPPORTED_AUDIO_MIME_TYPES as readonly string[]).includes(baseMimeType(mimeType));
}

/** Strict shape of a valid transcription payload from the STT service. */
export const transcriptionResponseSchema = z.object({
  text: z.string(),
  language: z.string().optional(),
  durationSeconds: z.number().nonnegative().optional(),
});

export type TranscriptionResponse = z.infer<typeof transcriptionResponseSchema>;
