import { QuestionStatus, QuestionType } from '@prisma/client';
import { prisma } from '../../src/config/database';
import { seedBatchAB, SEED_BATCH_AB } from '../../src/modules/question-bank/question.seed.batch';

/**
 * Batch A/B seed/import tests: dataset shape guards + idempotency.
 * The seeder only skips or creates via service validation; it never deletes.
 */
describe('Question Batch Seed/Import Tests (A/B)', () => {
  it('batch dataset contains only valid MCQ entries with complete metadata', () => {
    expect(SEED_BATCH_AB.length).toBe(49);
    for (const entry of SEED_BATCH_AB) {
      expect(entry.type).toBe(QuestionType.MCQ);
      expect(entry.prompt.trim().length).toBeGreaterThanOrEqual(5);
      expect(entry.mcq).toBeDefined();
      expect(entry.mcq!.options.length).toBeGreaterThanOrEqual(4);
      expect(entry.mcq!.correctOption).toBeGreaterThanOrEqual(0);
      expect(entry.mcq!.correctOption).toBeLessThan(entry.mcq!.options.length);
      expect(entry.explanation).toBeDefined();
      expect(entry.skillNames.length).toBeGreaterThanOrEqual(1);
      expect(entry.topicNames.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('batch seeder is idempotent: re-running creates zero duplicates', async () => {
    const before = await prisma.question.count({ where: { status: QuestionStatus.ACTIVE } });
    const report = await seedBatchAB();
    const after = await prisma.question.count({ where: { status: QuestionStatus.ACTIVE } });
    expect(after).toBe(before);
    expect(report.created).toBe(0);
    expect(report.skippedDuplicates).toBe(report.total);
    expect(report.notActivated).toEqual([]);
  }, 300000);

  it('every batch entry resolves to an ACTIVE question (or a documented pre-existing duplicate)', async () => {
    const { normalizePrompt } = await import('../../src/modules/question-bank/question.validation');
    // Post-cleanup contract: B_027/B_029/B_030/B_040/B_047 intentionally
    // RETIRED as semantic duplicates; B_048 resolves to the pre-existing
    // QB-4 ACTIVE row. Every present row must be ACTIVE or intentionally
    // RETIRED.
    let active = 0;
    let retired = 0;
    for (const entry of SEED_BATCH_AB) {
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
      if (hit!.status === QuestionStatus.RETIRED) {
        retired += 1;
        continue;
      }
      expect(hit!.status).toBe(QuestionStatus.ACTIVE);
      active += 1;
    }
    expect(active).toBe(44);
    expect(retired).toBe(5);
  }, 120000);
});
