/**
 * Local TTS sidecar contract (Phase 3D, Piper-based — see services/tts/).
 *
 * Success is raw audio bytes, not JSON:
 *   200 + Content-Type: audio/wav (+ X-TTS-Voice / X-TTS-Sample-Rate)
 * Failures are JSON `{ "error": string }` with 400/404/413/500/504.
 */
export const TTS_AUDIO_MIME_TYPE = 'audio/wav';

/** WAV files start with the RIFF magic bytes; anything else is not audio. */
export function isWavAudio(buffer: Buffer): boolean {
  return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF';
}

export function isAudioContentType(contentType: string | undefined): boolean {
  if (!contentType) return false;
  return contentType.split(';')[0]!.trim().toLowerCase().startsWith('audio/');
}
