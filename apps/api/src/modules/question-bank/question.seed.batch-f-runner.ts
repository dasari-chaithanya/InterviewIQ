import { prisma } from '../../config/database';
import { SEED_BATCH_F } from './question.seed.batch-f';
import { seedBatchCD } from './question.seed.batch-cd';

/**
 * One-shot runner for curated expansion Batch F (not wired into boot).
 * Usage: npm run build && node dist/modules/question-bank/question.seed.batch-f-runner.js
 */
async function main() {
  const report = await seedBatchCD(SEED_BATCH_F);
  console.log(
    JSON.stringify(
      { ...report, notActivated: report.notActivated.slice(0, 30), notActivatedTotal: report.notActivated.length },
      null,
      2,
    ),
  );
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error('Batch F seed failed:', error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
