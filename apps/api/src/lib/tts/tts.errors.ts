import { AppError } from '../../common/errors/AppError';

/** Base class for TTS domain errors (machine-readable `code` for mapping). */
export class TTSError extends AppError {
  public readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message, statusCode);
    this.code = code;
  }
}

/** Input text is empty. */
export class TTSTextEmptyError extends TTSError {
  constructor() {
    super('Cannot synthesize empty text', 400, 'TTS_EMPTY_TEXT');
  }
}

/** Input text exceeds the configured character limit. */
export class TTSTextTooLongError extends TTSError {
  constructor(limitChars: number) {
    super(`Text exceeds the ${limitChars} character synthesis limit`, 413, 'TTS_TEXT_TOO_LONG');
  }
}

/** TTS request timed out. */
export class TTSTimeoutError extends TTSError {
  constructor(timeoutMs: number) {
    super(`Speech synthesis timed out after ${timeoutMs}ms`, 504, 'TTS_TIMEOUT');
  }
}

/** Local TTS service cannot be reached. No mock audio is produced. */
export class TTSUnavailableError extends TTSError {
  constructor(message = 'Local TTS service is unavailable') {
    super(message, 503, 'TTS_UNAVAILABLE');
  }
}

/** Requested TTS voice is not installed/available. */
export class TTSVoiceNotFoundError extends TTSError {
  constructor(voice: string) {
    super(`TTS voice "${voice}" is not available on the local TTS service`, 404, 'TTS_VOICE_NOT_FOUND');
  }
}

/** TTS service returned malformed/unparseable output. */
export class MalformedSynthesisError extends TTSError {
  constructor(message = 'TTS service returned malformed audio output') {
    super(message, 502, 'MALFORMED_SYNTHESIS');
  }
}

/** TTS is explicitly disabled by configuration. */
export class TTSDisabledError extends TTSError {
  constructor() {
    super('Speech synthesis is disabled by server configuration (TTS_PROVIDER=disabled)', 503, 'TTS_DISABLED');
  }
}
