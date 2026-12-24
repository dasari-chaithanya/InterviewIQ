import { prisma } from '../../config/database';
import { SEED_BATCH_C } from './question.seed.batch-c';
import { SEED_BATCH_D } from './question.seed.batch-d';
import { seedBatchCD } from './question.seed.batch-cd';

/**
 * One-shot runner for curated expansion batches C and D (not wired into boot).
 * Usage: npm run build && node dist/modules/question-bank/question.seed.batch-cd-runner.js
 */
async function main() {
  const reportC = await seedBatchCD(SEED_BATCH_C);
  const reportD = await seedBatchCD(SEED_BATCH_D);
  const summarize = (r: typeof reportC) => ({
    ...r,
    notActivated: r.notActivated.slice(0, 30),
    notActivatedTotal: r.notActivated.length,
  });
  console.log(JSON.stringify({ batchC: summarize(reportC), batchD: summarize(reportD) }, null, 2));
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error('Batch C/D seed failed:', error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
