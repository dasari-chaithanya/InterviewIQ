import { prisma } from '../../config/database';
import { seedQuestionBank } from './question.seed';

/**
 * QB-4 one-shot runner (not wired into server boot).
 * Usage: npm run build && node dist/modules/question-bank/question.seed.runner.js
 */
async function main() {
  const report = await seedQuestionBank();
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
  console.error('Question seed failed:', error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
