import { QuestionStatus, QuestionType } from '@prisma/client';
import { prisma } from '../../src/config/database';
import { SEED_BATCH_G } from '../../src/modules/question-bank/question.seed.batch-g';
import { seedBatchCD } from '../../src/modules/question-bank/question.seed.batch-cd';
import { normalizePrompt } from '../../src/modules/question-bank/question.validation';

/**
 * Batch G seed tests: dataset shape guards + idempotency + ACTIVE resolution.
 * Never deletes data.
 */
describe('Question Batch Seed Tests (G)', () => {
  it('batch dataset contains only complete MCQ entries', () => {
    expect(SEED_BATCH_G.length).toBe(83);
    for (const entry of SEED_BATCH_G) {
      expect(entry.type).toBe(QuestionType.MCQ);
      expect(entry.prompt.trim().length).toBeGreaterThanOrEqual(5);
      expect(entry.mcq).toBeDefined();
      expect(entry.mcq!.options.length).toBe(4);
      expect(entry.mcq!.correctOption).toBeGreaterThanOrEqual(0);
      expect(entry.mcq!.correctOption).toBeLessThan(4);
      expect(entry.explanation).toBeDefined();
      expect(entry.skillNames.length).toBeGreaterThanOrEqual(1);
      expect(entry.topicNames.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('Batch G seeding is stable and idempotent', async () => {
    const report = await seedBatchCD(SEED_BATCH_G);
    expect(report.created).toBe(0);
    expect(report.skippedDuplicates).toBe(report.total);
    expect(report.notActivated).toEqual([]);
  }, 300000);

  it('every Batch G entry resolves to an ACTIVE question', async () => {
    let active = 0;
    for (const entry of SEED_BATCH_G) {
      const hit = await prisma.question.findUnique({
        where: {
          normalizedPrompt_type: {
            normalizedPrompt: normalizePrompt(entry.prompt),
            type: entry.type,
          },
        },
        select: { status: true },
      });
      expect(hit).toBeDefined();
      expect(hit!.status).toBe(QuestionStatus.ACTIVE);
      active += 1;
    }
    expect(active).toBe(83);
  }, 120000);
});
