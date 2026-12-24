import axios, { AxiosError } from 'axios';
import {
  AudioTooLargeError,
  MalformedTranscriptionError,
  STTModelNotFoundError,
  STTTimeoutError,
  STTUnavailableError,
  UnsupportedAudioError,
} from './stt.errors';
import { baseMimeType, isSupportedAudioMimeType, transcriptionResponseSchema } from './stt.validation';
import type { STTProvider, TranscribeOptions, TranscriptionResult } from './stt.types';

export interface LocalSTTProviderOptions {
  baseURL?: string;
  model?: string;
  timeoutMs?: number;
  maxAudioBytes?: number;
}

const DEFAULT_BASE_URL = 'http://localhost:8001';
const DEFAULT_MODEL = 'small';
/** Without a language Whisper guesses it, and a strong accent can make it guess wrong. */
const DEFAULT_LANGUAGE = 'en';
const DEFAULT_TIMEOUT_MS = 120000;
const DEFAULT_MAX_AUDIO_MB = 25;

/**
 * HTTP client for the local STT sidecar (see services/stt/).
 *
 * Contract: POST {baseURL}/transcribe with the raw audio bytes as the body,
 * Content-Type set to the audio MIME type, X-STT-Model and X-STT-Language
 * headers, and an optional hotwords query parameter. 200 + {text, language?, durationSeconds?} JSON.
 *
 * There is deliberately NO mock fallback: every failure surfaces as a
 * specific STTError so callers (and Phase 3B orchestration) see the truth.
 */
export class LocalSTTProvider implements STTProvider {
  readonly name = 'local';
  private readonly baseURL: string;
  private readonly defaultModel: string;
  private readonly timeoutMs: number;
  private readonly maxAudioBytes: number;

  constructor(options: LocalSTTProviderOptions = {}) {
    this.baseURL = (options.baseURL || process.env.STT_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
    this.defaultModel = options.model || process.env.STT_MODEL || DEFAULT_MODEL;
    this.timeoutMs =
      options.timeoutMs ?? parseInt(process.env.STT_TIMEOUT_MS || String(DEFAULT_TIMEOUT_MS), 10);
    const maxMb = parseInt(process.env.STT_MAX_AUDIO_MB || String(DEFAULT_MAX_AUDIO_MB), 10);
    this.maxAudioBytes = options.maxAudioBytes ?? maxMb * 1024 * 1024;
  }

  getBaseURL(): string {
    return this.baseURL;
  }

  getModel(): string {
    return this.defaultModel;
  }

  getMaxAudioBytes(): number {
    return this.maxAudioBytes;
  }

  async transcribe(options: TranscribeOptions): Promise<TranscriptionResult> {
    if (!options.audio || options.audio.length === 0) {
      throw new UnsupportedAudioError('Audio input is empty');
    }
    if (options.audio.length > this.maxAudioBytes) {
      throw new AudioTooLargeError(this.maxAudioBytes);
    }
    if (!isSupportedAudioMimeType(options.mimeType)) {
      throw new UnsupportedAudioError(
        `Unsupported audio content type "${options.mimeType}". Supported: ${['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav'].join(', ')}`,
      );
    }

    const language = options.language || process.env.STT_LANGUAGE || DEFAULT_LANGUAGE;
    const timeout = options.timeoutMs ?? this.timeoutMs;
    let response;
    try {
      response = await axios.post(`${this.baseURL}/transcribe`, options.audio, {
        headers: {
          'Content-Type': baseMimeType(options.mimeType),
          ...(options.model || this.defaultModel ? { 'X-STT-Model': options.model || this.defaultModel } : {}),
          'X-STT-Language': language,
        },
        ...(options.hotwords ? { params: { hotwords: options.hotwords } } : {}),
        timeout,
        maxBodyLength: this.maxAudioBytes,
        validateStatus: () => true,
      });
    } catch (error) {
      throw this.toTransportError(error, timeout);
    }

    if (response.status === 404) {
      throw new STTModelNotFoundError(options.model || this.defaultModel);
    }
    if (response.status === 408 || response.status === 504) {
      throw new STTTimeoutError(timeout);
    }
    if (response.status === 413) {
      throw new AudioTooLargeError(this.maxAudioBytes);
    }
    if (response.status < 200 || response.status >= 300) {
      const detail = typeof response.data === 'string' ? response.data.slice(0, 200) : JSON.stringify(response.data ?? '').slice(0, 200);
      throw new MalformedTranscriptionError(
        `STT service responded with HTTP ${response.status}: ${detail}`,
      );
    }

    const parsed = transcriptionResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      throw new MalformedTranscriptionError(`STT service returned an invalid transcription: ${parsed.error.message}`);
    }
    return {
      text: parsed.data.text,
      ...(parsed.data.language !== undefined ? { language: parsed.data.language } : {}),
      ...(parsed.data.durationSeconds !== undefined ? { durationSeconds: parsed.data.durationSeconds } : {}),
    };
  }

  private toTransportError(error: unknown, timeout: number): Error {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError & { code?: string };
      if (axiosError.code === 'ECONNABORTED' || /timeout/i.test(axiosError.message)) {
        return new STTTimeoutError(timeout);
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    return new STTUnavailableError(`Cannot reach local STT service at ${this.baseURL}: ${message}`);
  }
}

export const localSTTProvider = new LocalSTTProvider();
