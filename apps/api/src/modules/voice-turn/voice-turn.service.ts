import { InterviewStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../common/errors/AppError';
import { InterviewService } from '../interviews/interview.service';
import { STTProviderFactory } from '../../lib/stt/stt.factory';
import type { STTProvider } from '../../lib/stt/stt.types';
import { TTSProviderFactory } from '../../lib/tts/tts.factory';
import type { TTSProvider } from '../../lib/tts/tts.types';
import { TTSError } from '../../lib/tts/tts.errors';
import { isSupportedAudioMimeType } from '../../lib/stt/stt.validation';
import { AudioTooLargeError, UnsupportedAudioError } from '../../lib/stt/stt.errors';
import { ollamaClient } from '../../lib/ai/ollama.client';
import { ExternalProviderError } from '../../lib/ai/retry.policy';
import { PromptRegistry } from '../../lib/ai/prompt.registry';
import { VoiceTurnAction } from '@prisma/client';
import { VoiceTurnModelOutput, voiceTurnModelSchema } from './voice-turn.validation';

function codedError(message: string, statusCode: number, code: string): AppError {
  const error = new AppError(message, statusCode);
  (error as AppError & { code?: string }).code = code;
  return error;
}

export interface VoiceTurnLLMContext {
  role: string;
  difficulty: string;
  interviewType: string;
  questionOrder: number;
  questionTotal: number;
  questionTitle: string;
  questionDescription: string;
  transcript: string;
  recentTurns: { transcript: string; responseText: string }[];
  /** True when this candidate turn answers a previously asked follow-up. */
  answersFollowUp: boolean;
}

export type VoiceTurnGenerateFn = (context: VoiceTurnLLMContext) => Promise<VoiceTurnModelOutput>;

export interface ProcessTurnInput {
  audio: Buffer;
  mimeType: string;
  turnId: string;
  language?: string;
}

export interface VoiceTurnAudio {
  mimeType: string;
  /** Base64-encoded WAV bytes for direct browser playback. */
  base64: string;
  voice: string;
}

export interface VoiceTurnTTSStatus {
  available: boolean;
  code: string | null;
  message: string | null;
}

/**
 * One recorded follow-up exchange on an InterviewAnswer's metadata.
 * No schema change: follow-ups live in the existing schemaless metadata
 * alongside voiceTurnId/voiceTurnCount so evaluation can distinguish the
 * main answer from follow-up conversation.
 */
export interface VoiceTurnFollowUpEntry {
  turnId: string;
  transcript: string;
  responseText: string;
  /** The follow-up question text (previous turn's response), for evaluation. */
  question: string;
  /** Whether this turn's own response asked a further follow-up. */
  followUpAsked: boolean;
}

export interface VoiceTurnResult {
  turnId: string;
  replay: boolean;
  questionId: string;
  questionOrder: number;
  transcript: string;
  responseText: string;
  action: VoiceTurnAction;
  nextQuestionId: string | null;
  /** True when this turn answers a previously asked follow-up. */
  followUp: boolean;
  /** True when this turn's response asks a follow-up (post backend cap). */
  followUpAsked: boolean;
  /** Server-synthesized response audio; null when TTS is unavailable. */
  audio: VoiceTurnAudio | null;
  /** Machine-readable TTS outcome; text fallback applies when unavailable. */
  tts: VoiceTurnTTSStatus;
}

export interface VoiceTurnServiceDeps {
  stt?: STTProvider;
  generate?: VoiceTurnGenerateFn;
  tts?: TTSProvider;
}

function maxAudioBytes(): number {
  const mb = parseInt(process.env.STT_MAX_AUDIO_MB || '25', 10);
  return (Number.isFinite(mb) && mb > 0 ? mb : 25) * 1024 * 1024;
}

/**
 * Backend orchestration for a single voice-interview turn.
 *
 * Audio -> STT -> current-question context -> Ollama (language only) ->
 * transactional persistence (VoiceTurn ledger + InterviewAnswer upsert).
 *
 * The service (never the model) owns: ownership, lifecycle, question
 * selection, answer persistence, completion, idempotency, authorization
 * and transaction boundaries.
 */
export class VoiceTurnService {
  private interviewService: InterviewService;
  private deps: VoiceTurnServiceDeps;

  constructor(deps: VoiceTurnServiceDeps = {}) {
    this.interviewService = new InterviewService();
    this.deps = deps;
  }

  /** Test seam: override STT/LLM without touching production wiring. */
  configureForTests(deps: VoiceTurnServiceDeps): void {
    this.deps = { ...this.deps, ...deps };
  }

  async processTurn(userId: string, sessionId: string, input: ProcessTurnInput): Promise<VoiceTurnResult> {
    this.validateAudio(input.audio, input.mimeType);

    const session = await this.interviewService.validateOwnership(userId, sessionId);
    if (session.status !== InterviewStatus.IN_PROGRESS) {
      throw codedError(
        `Voice turns require an IN_PROGRESS session (current: ${session.status})`,
        400,
        'INVALID_SESSION_STATE',
      );
    }

    const replay = await prisma.voiceTurn.findUnique({
      where: { sessionId_turnId: { sessionId, turnId: input.turnId } },
    });
    if (replay) {
      const replayQuestion = await prisma.interviewQuestion.findUniqueOrThrow({
        where: { id: replay.questionId },
      });
      // Idempotent replay: no duplicate ledger row; fresh audio attempt only.
      const replayAudio = await this.synthesizeResponse(replay.responseText);
      const replayFlags = await this.followUpFlags(sessionId, replay.questionId, replay.turnId);
      return this.toResult(replay, true, replayQuestion.order, replayAudio, replayFlags);
    }

    const questions = await prisma.interviewQuestion.findMany({
      where: { sessionId },
      orderBy: { order: 'asc' },
    });
    if (questions.length === 0) {
      throw codedError('Session has no questions to answer', 400, 'NO_CURRENT_QUESTION');
    }
    const index = Math.min(Math.max(session.currentQuestionIndex ?? 0, 0), questions.length - 1);
    const question = questions[index]!;

    // Phase 4A bounded follow-up state (from existing answer metadata —
    // no schema change). At most one follow-up answer per question, and a
    // follow-up answer can never itself open a chained follow-up.
    const priorState = await this.followUpState(sessionId, question.id);
    const answersFollowUp = priorState.followUpRequested && priorState.followUps.length === 0;

    const transcription = await this.stt().transcribe({
      audio: input.audio,
      mimeType: input.mimeType,
      language: input.language,
      // Only what the candidate can see, so the hints cannot give the answer away.
      hotwords: [question.title, question.description].filter(Boolean).join('\n'),
    });

    const recentRows = await prisma.voiceTurn.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { transcript: true, responseText: true },
    });
    const recentTurns = recentRows.reverse().map((row) => ({
      transcript: row.transcript,
      responseText: row.responseText,
    }));

    const modelOutput = await this.generate({
      role: session.role,
      difficulty: String(session.difficulty),
      interviewType: String(session.interviewType),
      questionOrder: question.order,
      questionTotal: questions.length,
      questionId: question.id,
      questionTitle: question.title,
      questionDescription: question.description,
      transcript: transcription.text,
      recentTurns,
      answersFollowUp,
    });

    // Service-owned snapshot fields: candidate text always comes from STT.
    // Phase 3E: the next question is resolved deterministically from the
    // session's persisted ordering. The model never supplies database IDs.
    // Phase 4A: the model's followUp intent is honored only within the bound
    // (one follow-up answer per question, never chained).
    const transcript = transcription.text;
    let nextQuestionId: string | null = null;
    if (modelOutput.action === 'CONTINUE' && index < questions.length - 1) {
      nextQuestionId = questions[index + 1]!.id;
    }
    // The local model sometimes asks a question and still returns followUp false.
    const asksQuestion = modelOutput.followUp === true || modelOutput.responseText.trim().endsWith('?');
    const followUpAsked = asksQuestion && priorState.followUps.length === 0 && !answersFollowUp;
    // The question this follow-up answers = the previous turn's response.
    let followUpQuestion = '';
    if (answersFollowUp) {
      const previousTurn = await prisma.voiceTurn.findFirst({
        where: { sessionId, questionId: question.id, turnId: { not: input.turnId } },
        orderBy: { createdAt: 'desc' },
        select: { responseText: true },
      });
      followUpQuestion = previousTurn?.responseText ?? '';
    }
    const followUpEntry: VoiceTurnFollowUpEntry = {
      turnId: input.turnId,
      transcript,
      responseText: modelOutput.responseText,
      question: followUpQuestion,
      followUpAsked,
    };

    try {
      const created = await prisma.$transaction(async (tx) => {
        const turn = await tx.voiceTurn.create({
          data: {
            sessionId,
            questionId: question.id,
            turnId: input.turnId,
            transcript,
            responseText: modelOutput.responseText,
            action: modelOutput.action,
            nextQuestionId,
          },
        });
        const existingAnswer = await tx.interviewAnswer.findFirst({
          where: { sessionId, questionId: question.id },
        });
        const existingMetadata =
          existingAnswer && typeof existingAnswer.metadata === 'object' && existingAnswer.metadata !== null
            ? (existingAnswer.metadata as Record<string, unknown>)
            : {};
        const priorFollowUps = Array.isArray(existingMetadata['followUps'])
          ? (existingMetadata['followUps'] as VoiceTurnFollowUpEntry[])
          : [];
        // Evaluation compatibility: the main answer text is preserved once a
        // follow-up exchange begins; follow-ups accumulate in metadata.
        const nextFollowUps = answersFollowUp ? [...priorFollowUps, followUpEntry] : priorFollowUps;
        const nextMetadata = {
          ...existingMetadata,
          voiceTurnId: input.turnId,
          voiceTurnCount: ((existingMetadata['voiceTurnCount'] as number) ?? 0) + 1,
          followUpRequested: followUpAsked,
          followUps: nextFollowUps,
        };
        await tx.interviewAnswer.upsert({
          where: { sessionId_questionId: { sessionId, questionId: question.id } },
          update: {
            ...(answersFollowUp ? {} : { answer: transcript }),
            answerFormat: 'TEXT',
            durationSeconds: transcription.durationSeconds ?? existingAnswer?.durationSeconds ?? 0,
            lastSavedAt: new Date(),
            metadata: nextMetadata as unknown as Prisma.InputJsonValue,
          },
          create: {
            sessionId,
            questionId: question.id,
            answer: transcript,
            answerFormat: 'TEXT',
            durationSeconds: transcription.durationSeconds ?? 0,
            startedAt: new Date(),
            lastSavedAt: new Date(),
            metadata: {
              voiceTurnId: input.turnId,
              voiceTurnCount: 1,
              followUpRequested: followUpAsked,
              followUps: answersFollowUp ? [followUpEntry] : [],
            } as unknown as Prisma.InputJsonValue,
          },
        });
        return turn;
      });
      // TTS is best-effort and runs AFTER persistence: synthesis failure
      // must never lose the interview response (text fallback applies).
      const audio = await this.synthesizeResponse(modelOutput.responseText);
      return this.toResult(created, false, question.order, audio, {
        followUp: answersFollowUp,
        followUpAsked,
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const winner = await prisma.voiceTurn.findUniqueOrThrow({
          where: { sessionId_turnId: { sessionId, turnId: input.turnId } },
        });
        const winnerQuestion = await prisma.interviewQuestion.findUniqueOrThrow({
          where: { id: winner.questionId },
        });
        const winnerAudio = await this.synthesizeResponse(winner.responseText);
        const winnerFlags = await this.followUpFlags(sessionId, winner.questionId, winner.turnId);
        return this.toResult(winner, true, winnerQuestion.order, winnerAudio, winnerFlags);
      }
      throw error;
    }
  }

  /**
   * Bounded follow-up state for one question, read from the existing
   * InterviewAnswer metadata (no schema change).
   */
  private async followUpState(
    sessionId: string,
    questionId: string,
  ): Promise<{ followUpRequested: boolean; followUps: VoiceTurnFollowUpEntry[] }> {
    const answer = await prisma.interviewAnswer.findUnique({
      where: { sessionId_questionId: { sessionId, questionId } },
      select: { metadata: true },
    });
    const metadata =
      answer && typeof answer.metadata === 'object' && answer.metadata !== null
        ? (answer.metadata as Record<string, unknown>)
        : {};
    return {
      followUpRequested: metadata['followUpRequested'] === true,
      followUps: Array.isArray(metadata['followUps'])
        ? (metadata['followUps'] as VoiceTurnFollowUpEntry[])
        : [],
    };
  }

  /** Per-turn follow-up flags for replay paths (derived, never invented). */
  private async followUpFlags(
    sessionId: string,
    questionId: string,
    turnId: string,
  ): Promise<{ followUp: boolean; followUpAsked: boolean }> {
    const state = await this.followUpState(sessionId, questionId);
    const entry = state.followUps.find((f) => f.turnId === turnId);
    if (!entry) return { followUp: false, followUpAsked: false };
    return { followUp: true, followUpAsked: entry.followUpAsked === true };
  }

  private validateAudio(audio: Buffer, mimeType: string): void {
    if (!audio || audio.length === 0) {
      throw new UnsupportedAudioError('Audio input is empty');
    }
    if (audio.length > maxAudioBytes()) {
      throw new AudioTooLargeError(maxAudioBytes());
    }
    if (!isSupportedAudioMimeType(mimeType)) {
      throw new UnsupportedAudioError(
        `Unsupported audio content type "${mimeType}". Supported: audio/webm, audio/mp4, audio/mpeg, audio/ogg, audio/wav.`,
      );
    }
  }

  private stt(): STTProvider {
    return this.deps.stt ?? STTProviderFactory.create();
  }

  private tts(): TTSProvider {
    return this.deps.tts ?? TTSProviderFactory.create();
  }

  /**
   * Best-effort response synthesis. Never throws: every failure becomes
   * machine-readable `tts` metadata so the caller falls back to text.
   */
  private async synthesizeResponse(
    responseText: string,
  ): Promise<{ audio: VoiceTurnAudio | null; tts: VoiceTurnTTSStatus }> {
    try {
      const result = await this.tts().synthesize({ text: responseText });
      return {
        audio: {
          mimeType: result.mimeType,
          base64: result.audio.toString('base64'),
          voice: result.voice ?? '',
        },
        tts: { available: true, code: null, message: null },
      };
    } catch (error) {
      const code = error instanceof TTSError ? error.code : 'TTS_UNAVAILABLE';
      const message = error instanceof Error ? error.message : 'Speech synthesis is unavailable';
      return { audio: null, tts: { available: false, code, message } };
    }
  }

  private async generate(
    context: VoiceTurnLLMContext & { questionId: string },
  ): Promise<VoiceTurnModelOutput> {
    if (this.deps.generate) {
      const output = await this.deps.generate(context);
      const parsed = voiceTurnModelSchema.safeParse(output);
      if (!parsed.success) {
        throw new ExternalProviderError(`Invalid voice-turn model response: ${parsed.error.message}`);
      }
      return parsed.data;
    }
    // Cast: the schema's input allows omitting followUp (default false),
    // while the validated output always carries a boolean. Runtime parsing
    // is unchanged (safeParse applies the default).
    return ollamaClient.generateStructured<VoiceTurnModelOutput>({
      prompt: PromptRegistry.VOICE_TURN_ADAPTIVE_LOCAL,
      schema: voiceTurnModelSchema as unknown as import('zod').ZodType<VoiceTurnModelOutput>,
      temperature: 0.4,
      variables: {
        role: context.role,
        difficulty: context.difficulty,
        interviewType: context.interviewType,
        questionOrder: String(context.questionOrder),
        questionTotal: String(context.questionTotal),
        questionTitle: context.questionTitle,
        questionDescription: context.questionDescription,
        transcript: context.transcript,
        answersFollowUp: context.answersFollowUp ? 'yes' : 'no',
        recentTurns:
          context.recentTurns.length > 0
            ? context.recentTurns
                .map((t, i) => `Turn ${i + 1} candidate: ${t.transcript}\nTurn ${i + 1} interviewer: ${t.responseText}`)
                .join('\n')
            : '(none yet)',
      },
    });
  }

  private toResult(
    turn: {
      turnId: string;
      questionId: string;
      transcript: string;
      responseText: string;
      action: VoiceTurnAction;
      nextQuestionId: string | null;
    },
    replay: boolean,
    questionOrder: number,
    audio: { audio: VoiceTurnAudio | null; tts: VoiceTurnTTSStatus },
    followUp: { followUp: boolean; followUpAsked: boolean },
  ): VoiceTurnResult {
    return {
      turnId: turn.turnId,
      replay,
      questionId: turn.questionId,
      questionOrder,
      transcript: turn.transcript,
      responseText: turn.responseText,
      action: turn.action,
      nextQuestionId: turn.nextQuestionId,
      followUp: followUp.followUp,
      followUpAsked: followUp.followUpAsked,
      audio: audio.audio,
      tts: audio.tts,
    };
  }
}

export const voiceTurnService = new VoiceTurnService();
