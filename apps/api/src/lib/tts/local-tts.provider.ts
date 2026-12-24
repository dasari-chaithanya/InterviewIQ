import axios, { AxiosError } from 'axios';
import {
  MalformedSynthesisError,
  TTSTextEmptyError,
  TTSTextTooLongError,
  TTSTimeoutError,
  TTSUnavailableError,
  TTSVoiceNotFoundError,
} from './tts.errors';
import { TTS_AUDIO_MIME_TYPE, isAudioContentType, isWavAudio } from './tts.validation';
import type { SynthesisResult, SynthesizeOptions, TTSProvider } from './tts.types';

export interface LocalTTSProviderOptions {
  baseURL?: string;
  voice?: string;
  timeoutMs?: number;
  maxChars?: number;
}

const DEFAULT_BASE_URL = 'http://localhost:8002';
const DEFAULT_VOICE = 'en_US-lessac-medium';
const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_MAX_CHARS = 2000;

/**
 * HTTP client for the local TTS sidecar (see services/tts/).
 *
 * Contract: POST {baseURL}/synthesize with JSON body {text} and optional
 * X-TTS-Voice header. 200 + raw WAV bytes (Content-Type: audio/wav).
 * Error statuses map to typed TTSErrors; transport failures map to
 * TTSUnavailableError.
 *
 * There is deliberately NO mock fallback: every failure surfaces as a
 * specific TTSError so orchestration can persist the text response and let
 * the client fall back to text-only output.
 */
export class LocalTTSProvider implements TTSProvider {
  readonly name = 'local';
  private readonly baseURL: string;
  private readonly defaultVoice: string;
  private readonly timeoutMs: number;
  private readonly maxChars: number;

  constructor(options: LocalTTSProviderOptions = {}) {
    this.baseURL = (options.baseURL || process.env.TTS_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
    this.defaultVoice = options.voice || process.env.TTS_MODEL || DEFAULT_VOICE;
    this.timeoutMs =
      options.timeoutMs ?? parseInt(process.env.TTS_TIMEOUT_MS || String(DEFAULT_TIMEOUT_MS), 10);
    const maxChars = parseInt(process.env.TTS_MAX_CHARS || String(DEFAULT_MAX_CHARS), 10);
    this.maxChars = options.maxChars ?? (Number.isFinite(maxChars) && maxChars > 0 ? maxChars : DEFAULT_MAX_CHARS);
  }

  getBaseURL(): string {
    return this.baseURL;
  }

  getVoice(): string {
    return this.defaultVoice;
  }

  getMaxChars(): number {
    return this.maxChars;
  }

  async synthesize(options: SynthesizeOptions): Promise<SynthesisResult> {
    const text = (options.text ?? '').trim();
    if (!text) {
      throw new TTSTextEmptyError();
    }
    if (text.length > this.maxChars) {
      throw new TTSTextTooLongError(this.maxChars);
    }
    const voice = options.voice || this.defaultVoice;
    const timeout = options.timeoutMs ?? this.timeoutMs;

    let response;
    try {
      response = await axios.post(`${this.baseURL}/synthesize`, { text }, {
        headers: {
          'Content-Type': 'application/json',
          ...(voice ? { 'X-TTS-Voice': voice } : {}),
        },
        timeout,
        maxBodyLength: this.maxChars * 4,
        responseType: 'arraybuffer',
        validateStatus: () => true,
      });
    } catch (error) {
      throw this.toTransportError(error);
    }

    if (response.status === 404) {
      throw new TTSVoiceNotFoundError(voice);
    }
    if (response.status === 408 || response.status === 504) {
      throw new TTSTimeoutError(timeout);
    }
    if (response.status === 413) {
      throw new TTSTextTooLongError(this.maxChars);
    }
    if (response.status < 200 || response.status >= 300) {
      throw new MalformedSynthesisError(
        `TTS service responded with HTTP ${response.status}: ${this.errorDetail(response.data)}`,
      );
    }

    const contentType = response.headers?.['content-type'] as string | undefined;
    const audio = Buffer.from(response.data as ArrayBuffer);
    if (!isAudioContentType(contentType) || audio.length === 0 || !isWavAudio(audio)) {
      throw new MalformedSynthesisError(
        'TTS service did not return valid WAV audio (expected audio/wav with RIFF header)',
      );
    }

    const sampleRateHeader = response.headers?.['x-tts-sample-rate'] as string | undefined;
    const sampleRate = sampleRateHeader ? parseInt(sampleRateHeader, 10) : undefined;
    const reportedVoice = response.headers?.['x-tts-voice'] as string | undefined;
    return {
      audio,
      mimeType: TTS_AUDIO_MIME_TYPE,
      ...(reportedVoice || voice ? { voice: reportedVoice || voice } : {}),
      ...(sampleRate && Number.isFinite(sampleRate) ? { sampleRate } : {}),
      chars: text.length,
    };
  }

  private errorDetail(data: unknown): string {
    try {
      const text = Buffer.isBuffer(data)
        ? data.toString('utf8')
        : typeof data === 'string'
          ? data
          : JSON.stringify(data ?? '');
      return text.slice(0, 200);
    } catch {
      return '';
    }
  }

  private toTransportError(error: unknown): Error {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError & { code?: string };
      if (axiosError.code === 'ECONNABORTED' || /timeout/i.test(axiosError.message)) {
        return new TTSTimeoutError(this.timeoutMs);
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    return new TTSUnavailableError(`Cannot reach local TTS service at ${this.baseURL}: ${message}`);
  }
}

export const localTTSProvider = new LocalTTSProvider();
