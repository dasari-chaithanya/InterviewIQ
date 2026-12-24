import { CodeReviewResult, ReviewInput } from './types';

export interface CodeReviewProvider {
  reviewSubmission(input: ReviewInput): Promise<CodeReviewResult>;
}
