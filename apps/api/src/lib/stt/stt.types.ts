/**
 * Minimal STT (speech-to-text) contract for Phase 3A.
 *
 * NOTE on confidence: faster-whisper exposes per-segment log-probability
 * scores, but those are NOT calibrated word-level confidence values, so this
 * contract deliberately omits confidence rather than inventing it.
 */
export interface TranscriptionResult {
  /** Transcribed text. May be an empty string (e.g. silence) — still valid. */
  text: string;
  /** Detected or requested language code, when the engine provides one. */
  language?: string;
  /** Audio duration in seconds, when the engine provides it. */
  durationSeconds?: number;
}

export interface TranscribeOptions {
  /** Audio bytes to transcribe. Must be non-empty (validated). */
  audio: Buffer;
  /** MIME type of the audio, e.g. "audio/webm". Validated against allowlist. */
  mimeType: string;
  /** Optional language hint (BCP-47, e.g. "en"). Passed through if set. */
  language?: string;
  /** Text with words the speaker may use, such as the question. Never the expected answer. */
  hotwords?: string;
  /** Optional model override; defaults to server configuration. */
  model?: string;
  /** Optional per-call timeout override in milliseconds. */
  timeoutMs?: number;
}

export interface STTProvider {
  readonly name: string;
  transcribe(options: TranscribeOptions): Promise<TranscriptionResult>;
}
