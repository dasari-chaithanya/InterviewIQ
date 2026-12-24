import { AppError } from '../../common/errors/AppError';

export class ExternalProviderRateLimitError extends AppError {
  constructor(message: string = 'Provider rate limit exceeded') {
    super(message, 429);
  }
}

export class ExternalProviderTimeoutError extends AppError {
  constructor(message: string = 'Provider request timed out') {
    super(message, 504);
  }
}

export class ExternalProviderError extends AppError {
  constructor(message: string = 'Provider encountered an error') {
    super(message, 502);
  }
}

export const executeWithRetry = async <T>(
  operation: () => Promise<T>,
  maxRetries: number,
  baseDelayMs: number = 1000,
  onRetry?: (attempt: number, error: any) => void
): Promise<T> => {
  let attempt = 0;
  
  while (attempt <= maxRetries) {
    try {
      return await operation();
    } catch (error: any) {
      if (attempt === maxRetries) {
        if (error.status === 429) {
          throw new ExternalProviderRateLimitError();
        }
        if (error.status === 408 || error.code === 'ECONNABORTED' || error.type === 'request_timeout') {
          throw new ExternalProviderTimeoutError();
        }
        throw new ExternalProviderError(error.message);
      }

      // Check if error is retriable (429, 500, 502, 503, 504, timeout)
      const isRetriable = 
        error.status === 429 || 
        error.status >= 500 || 
        error.code === 'ECONNABORTED' ||
        error.type === 'request_timeout' ||
        error.code === 'ETIMEDOUT';

      if (!isRetriable) {
        throw new ExternalProviderError(error.message);
      }

      attempt++;
      if (onRetry) onRetry(attempt, error);

      // Exponential backoff
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw new ExternalProviderError('Max retries exceeded');
};
