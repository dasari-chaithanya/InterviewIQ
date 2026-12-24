import { AppError } from '../../common/errors/AppError';

/** Ollama server cannot be reached (connection refused, DNS, fetch failure). */
export class OllamaUnavailableError extends AppError {
  constructor(message = 'Ollama server is unavailable') {
    super(message, 503);
  }
}

/** Requested model is not installed on the Ollama server. */
export class ModelNotFoundError extends AppError {
  constructor(model: string) {
    super(`Ollama model "${model}" is not installed. Install it with: ollama pull ${model}`, 404);
  }
}
