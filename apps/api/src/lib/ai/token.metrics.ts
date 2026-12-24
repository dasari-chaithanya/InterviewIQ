import { logger } from '../../common/logger';

export class TokenMetrics {
  static record(metrics: {
    requestId: string;
    provider: string;
    model: string;
    latencyMs: number;
    retries: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    success: boolean;
    error?: string;
  }) {
    if (metrics.success) {
      logger.info('AI Request Completed', metrics);
    } else {
      logger.error('AI Request Failed', metrics);
    }
  }
}
