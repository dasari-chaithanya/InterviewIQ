/**
 * Minimal TTS (text-to-speech) contract for Phase 3D.
 *
 * Mirrors the Phase 3A STT seam: a tiny interface with swappable
 * implementations. The local implementation shells out over HTTP to the
 * Piper sidecar (see services/tts/); a `disabled` implementation throws a
 * machine-readable error so callers fall back to text-only output.
 */
export interface SynthesisResult {
  /** Raw audio bytes (WAV from the local sidecar). Never empty. */
  audio: Buffer;
  /** MIME type of the audio, e.g. "audio/wav". */
  mimeType: string;
  /** Voice/model that produced the audio, when the engine reports it. */
  voice?: string;
  /** Sample rate in Hz, when the engine reports it. */
  sampleRate?: number;
  /** Number of input characters synthesized. */
  chars?: number;
}

export interface SynthesizeOptions {
  /** Text to speak. Must be non-empty (validated). */
  text: string;
  /** Optional voice override; defaults to server configuration. */
  voice?: string;
  /** Optional per-call timeout override in milliseconds. */
  timeoutMs?: number;
}

export interface TTSProvider {
  readonly name: string;
  synthesize(options: SynthesizeOptions): Promise<SynthesisResult>;
}
