import { judge0Client, ExecutionTimeoutError } from './judge0.client';

export class PollingService {
  static async pollSubmission(
    token: string, 
    maxAttempts: number = parseInt(process.env.JUDGE0_MAX_POLLING || '10', 10),
    baseIntervalMs: number = parseInt(process.env.JUDGE0_POLL_INTERVAL_MS || '1000', 10)
  ): Promise<any> {
    let attempt = 0;

    while (attempt < maxAttempts) {
      const result = await judge0Client.getSubmission(token);
      
      // Status 1 = In Queue, Status 2 = Processing
      if (result.status.id !== 1 && result.status.id !== 2) {
        return result;
      }

      attempt++;
      const delay = baseIntervalMs * Math.pow(1.5, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }

    throw new ExecutionTimeoutError('Polling timed out waiting for execution to complete');
  }
}
