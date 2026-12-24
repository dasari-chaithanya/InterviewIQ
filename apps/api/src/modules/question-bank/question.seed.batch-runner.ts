import { prisma } from '../../config/database';
import { seedBatchAB } from './question.seed.batch';

/**
 * One-shot runner for curated expansion batches A/B (not wired into boot).
 * Usage: npm run build && node dist/modules/question-bank/question.seed.batch-runner.js
 */
async function main() {
  const report = await seedBatchAB();
  console.log(
    JSON.stringify(
      {
        ...report,
        notActivated: report.notActivated.slice(0, 50),
        notActivatedTotal: report.notActivated.length,
      },
      null,
      2,
    ),
  );
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error('Batch seed failed:', error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
