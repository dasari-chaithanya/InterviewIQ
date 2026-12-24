import { AppError } from '../../common/errors/AppError';

/** Base class for STT domain errors (machine-readable `code` for mapping). */
export class STTError extends AppError {
  public readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message, statusCode);
    this.code = code;
  }
}

/** Audio fails local contract validation (type/empty/malformed input). */
export class UnsupportedAudioError extends STTError {
  constructor(message = 'Unsupported audio input') {
    super(message, 400, 'UNSUPPORTED_AUDIO');
  }
}

/** Audio exceeds the configured size limit. */
export class AudioTooLargeError extends STTError {
  constructor(limitBytes: number) {
    super(`Audio exceeds the ${limitBytes} byte limit`, 413, 'AUDIO_TOO_LARGE');
  }
}

/** STT request timed out. */
export class STTTimeoutError extends STTError {
  constructor(timeoutMs: number) {
    super(`Speech transcription timed out after ${timeoutMs}ms`, 504, 'STT_TIMEOUT');
  }
}

/** Local STT service cannot be reached. No mock fallback is produced. */
export class STTUnavailableError extends STTError {
  constructor(message = 'Local STT service is unavailable') {
    super(message, 503, 'STT_UNAVAILABLE');
  }
}

/** Requested STT model is not installed/available. */
export class STTModelNotFoundError extends STTError {
  constructor(model: string) {
    super(`STT model "${model}" is not available on the local STT service`, 404, 'STT_MODEL_NOT_FOUND');
  }
}

/** STT service returned malformed/unparseable output. */
export class MalformedTranscriptionError extends STTError {
  constructor(message = 'STT service returned a malformed transcription') {
    super(message, 502, 'MALFORMED_TRANSCRIPTION');
  }
}

/** STT is explicitly disabled by configuration. */
export class STTDisabledError extends STTError {
  constructor() {
    super('Speech transcription is disabled by server configuration (STT_PROVIDER=disabled)', 503, 'STT_DISABLED');
  }
}
