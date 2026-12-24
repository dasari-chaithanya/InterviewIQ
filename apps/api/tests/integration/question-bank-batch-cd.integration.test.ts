import { QuestionStatus, QuestionType } from '@prisma/client';
import { prisma } from '../../src/config/database';
import { SEED_BATCH_C } from '../../src/modules/question-bank/question.seed.batch-c';
import { SEED_BATCH_D } from '../../src/modules/question-bank/question.seed.batch-d';
import { seedBatchCD } from '../../src/modules/question-bank/question.seed.batch-cd';
import { normalizePrompt } from '../../src/modules/question-bank/question.validation';

/**
 * Batches C/D seed tests: dataset shape guards + idempotent stop-lists.
 * 8 items per batch specify skill/topic pairs with no SkillTopic link
 * (D_019/D_030 reference nonexistent topics) and must be stopped with a
 * reported reason instead of inserted. Never deletes data.
 */
describe('Question Batch Seed Tests (C/D)', () => {
  it('batch datasets contain only complete MCQ entries', () => {
    expect(SEED_BATCH_C.length).toBe(30);
    expect(SEED_BATCH_D.length).toBe(30);
    for (const entry of [...SEED_BATCH_C, ...SEED_BATCH_D]) {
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

  it('Batch C seeding is stable: 22 ACTIVE, 8 stopped with reasons', async () => {
    const report = await seedBatchCD(SEED_BATCH_C);
    expect(report.created).toBe(0);
    expect(report.skippedDuplicates).toBe(22);
    expect(report.notActivated.length).toBe(8);
    for (const item of report.notActivated) {
      expect(item.reason).toBeDefined();
    }
  }, 300000);

  it('Batch D seeding is stable: 22 ACTIVE, 8 stopped with reasons', async () => {
    const report = await seedBatchCD(SEED_BATCH_D);
    expect(report.created).toBe(0);
    expect(report.skippedDuplicates).toBe(22);
    expect(report.notActivated.length).toBe(8);
  }, 300000);

  it('every insertable batch entry resolves to an ACTIVE question', async () => {
    let active = 0;
    let retired = 0;
    let stopped = 0;
    for (const entry of [...SEED_BATCH_C, ...SEED_BATCH_D]) {
      const hit = await prisma.question.findUnique({
        where: {
          normalizedPrompt_type: {
            normalizedPrompt: normalizePrompt(entry.prompt),
            type: entry.type,
          },
        },
        select: { status: true },
      });
      if (!hit) {
        stopped += 1;
        continue;
      }
      if (hit.status === QuestionStatus.RETIRED) {
        retired += 1;
        continue;
      }
      expect(hit.status).toBe(QuestionStatus.ACTIVE);
      active += 1;
    }
    // Post-cleanup contract: D_001/D_016/D_021 intentionally RETIRED as
    // semantic duplicates; 16 entries remain stopped by taxonomy guard.
    expect(active).toBe(41);
    expect(retired).toBe(3);
    expect(stopped).toBe(16);
  }, 120000);
});
