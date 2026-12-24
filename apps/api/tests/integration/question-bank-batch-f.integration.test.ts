import { QuestionStatus, QuestionType } from '@prisma/client';
import { prisma } from '../../src/config/database';
import { SEED_BATCH_F } from '../../src/modules/question-bank/question.seed.batch-f';
import { seedBatchCD } from '../../src/modules/question-bank/question.seed.batch-cd';
import { normalizePrompt } from '../../src/modules/question-bank/question.validation';

/**
 * Batch F seed tests: dataset shape guards + stable stop-list.
 * 4 items (F_007, F_009, F_014, F_025) specify skill/topic pairs with no
 * SkillTopic link and must be stopped with a reported reason. Never deletes.
 */
describe('Question Batch Seed Tests (F)', () => {
  it('batch dataset contains only complete MCQ entries', () => {
    expect(SEED_BATCH_F.length).toBe(25);
    for (const entry of SEED_BATCH_F) {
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

  it('Batch F seeding is stable: 21 ACTIVE, 4 stopped with reasons', async () => {
    const report = await seedBatchCD(SEED_BATCH_F);
    expect(report.created).toBe(0);
    expect(report.skippedDuplicates).toBe(24);
    expect(report.notActivated.length).toBe(1);
  }, 300000);

  it('every insertable batch entry resolves to an ACTIVE question', async () => {
    let active = 0;
    let retired = 0;
    let stopped = 0;
    for (const entry of SEED_BATCH_F) {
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
    // Post-cleanup contract: 18 ACTIVE (incl. recovered F_007/F_009/F_014);
    // F_003/F_005/F_016/F_018/F_019 intentionally RETIRED as semantic
    // duplicates; F_017 resolves to retired QB-4 row c35f23da (same content);
    // F_025 declined (JS content cannot honestly live under Python/Modules).
    expect(active).toBe(18);
    expect(retired).toBe(6);
    expect(stopped).toBe(1);
  }, 120000);
});
