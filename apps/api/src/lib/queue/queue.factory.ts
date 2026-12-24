import { queueManager } from './queue.manager';
import { QUEUES } from './queue.constants';

export class QueueFactory {
  static resume() {
    return queueManager.getQueue(QUEUES.RESUME_ANALYSIS);
  }

  static interviewQuestions() {
    return queueManager.getQueue(QUEUES.INTERVIEW_QUESTION);
  }

  static interviewEvaluation() {
    return queueManager.getQueue(QUEUES.INTERVIEW_EVALUATION);
  }

  static execution() {
    return queueManager.getQueue(QUEUES.CODE_EXECUTION);
  }

  static submission() {
    return queueManager.getQueue(QUEUES.SUBMISSION);
  }

  static review() {
    return queueManager.getQueue(QUEUES.CODE_REVIEW);
  }

  static analytics() {
    return queueManager.getQueue(QUEUES.ANALYTICS);
  }
}
