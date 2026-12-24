import { ExecutionStatus, SubmissionStatus } from '@prisma/client';

export const Judge0StatusMapper = {
  toExecutionStatus(judge0Id: number): ExecutionStatus {
    switch (judge0Id) {
      case 1: // In Queue
      case 2: // Processing
        return 'RUNNING';
      case 3: // Accepted
        return 'COMPLETED';
      case 4: // Wrong Answer
      case 5: // Time Limit Exceeded
      case 6: // Compilation Error
      case 7: // Runtime Error (SIGSEGV)
      case 8: // Runtime Error (SIGXFSZ)
      case 9: // Runtime Error (SIGFPE)
      case 10: // Runtime Error (SIGABRT)
      case 11: // Non Zero Exit Status
      case 12: // Runtime Error (Other)
      case 13: // Internal Error
      case 14: // Exec Format Error
        return 'FAILED';
      default:
        return 'FAILED';
    }
  },

  toSubmissionStatus(judge0Id: number): SubmissionStatus {
    switch (judge0Id) {
      case 1: // In Queue
      case 2: // Processing
        return 'RUNNING';
      case 3: // Accepted
        return 'ACCEPTED';
      case 4: // Wrong Answer
        return 'WRONG_ANSWER';
      case 5: // Time Limit Exceeded
        return 'TIME_LIMIT_EXCEEDED';
      case 6: // Compilation Error
        return 'COMPILATION_ERROR';
      case 7: 
      case 8: 
      case 9: 
      case 10:
      case 11:
      case 12:
        return 'RUNTIME_ERROR';
      case 13:
      case 14:
        return 'FAILED';
      default:
        return 'FAILED';
    }
  }
};
