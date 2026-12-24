import { z } from 'zod';

export const analyzeCodeReviewSchema = z.object({
  // No body needed for now as we use the submissionId from path param
  // and load existing data.
});
