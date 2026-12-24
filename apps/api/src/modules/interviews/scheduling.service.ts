import { InterviewStatus } from '@prisma/client';
import { InterviewSessionRepository } from './interview.repository';
import { InterviewService } from './interview.service';
import { AppError } from '../../common/errors/AppError';
import { SchedulingError, toUtcInstant } from './scheduling.util';

function codedError(message: string, statusCode: number, code: string): AppError {
  const error = new AppError(message, statusCode);
  (error as AppError & { code?: string }).code = code;
  return error;
}

function toSchedulingError(error: unknown): AppError {
  if (error instanceof SchedulingError) {
    return codedError(error.message, 400, error.code);
  }
  throw error;
}

export interface ScheduleInput {
  scheduledAtLocal: string;
  timeZone: string;
}

export interface ScheduledSessionDTO {
  id: string;
  status: InterviewStatus;
  scheduledAt: string;
  scheduledTimezone: string;
}

function toDTO(session: {
  id: string;
  status: InterviewStatus;
  scheduledAt: Date | null;
  scheduledTimezone: string | null;
}): ScheduledSessionDTO {
  return {
    id: session.id,
    status: session.status,
    scheduledAt: session.scheduledAt!.toISOString(),
    scheduledTimezone: session.scheduledTimezone!,
  };
}

/**
 * Interview scheduling (Phase 5). Sits on top of InterviewSession —
 * no parallel system, no AI, no background jobs.
 *
 * Lifecycle: READY --(schedule)--> SCHEDULED --(reschedule)--> SCHEDULED
 *            SCHEDULED --(start, when due)--> IN_PROGRESS (via startInterview)
 * Only the two scheduling columns are ever written here; questions,
 * configuration, answers, turns, and evaluations are never touched.
 */
export class SchedulingService {
  private sessionRepo: InterviewSessionRepository;
  private interviewService: InterviewService;

  constructor() {
    this.sessionRepo = new InterviewSessionRepository();
    this.interviewService = new InterviewService();
  }

  private resolveInstant(input: ScheduleInput): { instant: Date; timeZone: string } {
    try {
      const instant = toUtcInstant(input.scheduledAtLocal, input.timeZone);
      return { instant, timeZone: input.timeZone };
    } catch (error) {
      throw toSchedulingError(error);
    }
  }

  private assertFuture(instant: Date): void {
    if (instant.getTime() <= Date.now()) {
      throw codedError('Scheduled time must be in the future', 400, 'SCHEDULED_AT_MUST_BE_FUTURE');
    }
  }

  async schedule(userId: string, sessionId: string, input: ScheduleInput): Promise<ScheduledSessionDTO> {
    const session = await this.interviewService.validateOwnership(userId, sessionId);
    if (session.status !== InterviewStatus.READY) {
      throw codedError(
        `Only READY sessions can be scheduled (current: ${session.status})`,
        400,
        'SCHEDULE_NOT_ALLOWED',
      );
    }
    const { instant, timeZone } = this.resolveInstant(input);
    this.assertFuture(instant);
    const updated = await this.sessionRepo.update(sessionId, {
      status: InterviewStatus.SCHEDULED,
      scheduledAt: instant,
      scheduledTimezone: timeZone,
    });
    return toDTO(updated);
  }

  async reschedule(userId: string, sessionId: string, input: ScheduleInput): Promise<ScheduledSessionDTO> {
    const session = await this.interviewService.validateOwnership(userId, sessionId);
    if (session.status !== InterviewStatus.SCHEDULED) {
      throw codedError(
        `Only SCHEDULED sessions can be rescheduled (current: ${session.status})`,
        400,
        'RESCHEDULE_NOT_ALLOWED',
      );
    }
    const { instant, timeZone } = this.resolveInstant(input);
    this.assertFuture(instant);
    const updated = await this.sessionRepo.update(sessionId, {
      scheduledAt: instant,
      scheduledTimezone: timeZone,
    });
    return toDTO(updated);
  }
}
