import { ExecutionProvider } from '../../modules/coding-execution/execution.provider';
import { SubmissionProvider } from '../../modules/coding-submission/submission.provider';

import { Judge0ExecutionProvider } from '../../modules/coding-execution/judge0.provider';
import { Judge0SubmissionProvider } from '../../modules/coding-submission/judge0.provider';

export class ExecutionProviderFactory {
  static execution(): ExecutionProvider {
    return new Judge0ExecutionProvider();
  }

  static submission(): SubmissionProvider {
    return new Judge0SubmissionProvider();
  }
}
