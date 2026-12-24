import { voiceTurnModelSchema } from '../../src/modules/voice-turn/voice-turn.validation';

/**
 * Phase 3E: the LLM owns language only (responseText + action).
 * Database identifiers must never come from the model — the backend
 * resolves nextQuestionId deterministically from persisted ordering.
 */
describe('Voice-turn LLM contract (Phase 3E)', () => {
  it('accepts a valid CONTINUE response', () => {
    const parsed = voiceTurnModelSchema.safeParse({
      responseText: 'Nice explanation. Let us move on when ready.',
      action: 'CONTINUE',
    });
    expect(parsed.success).toBe(true);
    // Phase 4A: omitted followUp defaults to false (non-adaptive compatible).
    if (parsed.success) expect(parsed.data.followUp).toBe(false);
  });

  it('accepts a valid END response', () => {
    const parsed = voiceTurnModelSchema.safeParse({
      responseText: 'That wraps up our interview. Thank you.',
      action: 'END',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.action).toBe('END');
  });

  it('accepts an explicit followUp intent flag', () => {
    const parsed = voiceTurnModelSchema.safeParse({
      responseText: 'Can you give a concrete example?',
      action: 'CONTINUE',
      followUp: true,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.followUp).toBe(true);
  });

  it('rejects non-boolean followUp', () => {
    expect(
      voiceTurnModelSchema.safeParse({ responseText: 'ok', action: 'CONTINUE', followUp: 'yes' }).success,
    ).toBe(false);
  });
  it('rejects malformed JSON-shaped payloads', () => {
    expect(voiceTurnModelSchema.safeParse(null).success).toBe(false);
    expect(voiceTurnModelSchema.safeParse('just a string').success).toBe(false);
    expect(voiceTurnModelSchema.safeParse({}).success).toBe(false);
  });

  it('rejects missing or empty responseText', () => {
    expect(voiceTurnModelSchema.safeParse({ action: 'CONTINUE' }).success).toBe(false);
    expect(voiceTurnModelSchema.safeParse({ responseText: '', action: 'CONTINUE' }).success).toBe(false);
  });

  it('rejects invalid actions', () => {
    expect(
      voiceTurnModelSchema.safeParse({ responseText: 'ok', action: 'NEXT' }).success,
    ).toBe(false);
    expect(
      voiceTurnModelSchema.safeParse({ responseText: 'ok', action: 'continue' }).success,
    ).toBe(false);
  });

  it('ignores model-supplied database IDs and hidden fields', () => {
    const parsed = voiceTurnModelSchema.safeParse({
      responseText: 'Moving on.',
      action: 'CONTINUE',
      nextQuestionId: '00000000-0000-4000-8000-000000000001',
      candidateTranscript: 'ignored',
      expectedAnswer: 'must never leak in',
      rubric: 'must never leak in',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ responseText: 'Moving on.', action: 'CONTINUE', followUp: false });
      expect('nextQuestionId' in parsed.data).toBe(false);
    }
  });
});
