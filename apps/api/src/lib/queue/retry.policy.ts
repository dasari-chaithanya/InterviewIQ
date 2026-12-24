export const RetryPolicy = {
  attempts: parseInt(process.env.QUEUE_RETRIES || '3', 10),
  backoff: {
    type: 'exponential',
    delay: parseInt(process.env.QUEUE_BACKOFF_MS || '1000', 10)
  }
};
