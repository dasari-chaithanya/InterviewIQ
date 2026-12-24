import { prisma } from '../src/config/database';
import { seedCodingProblems } from '../src/modules/coding/seed';
import { taxonomyService } from '../src/modules/question-bank/taxonomy.service';
import { seedQuestionBank } from '../src/modules/question-bank/question.seed';
import { seedBatchAB } from '../src/modules/question-bank/question.seed.batch';
import { seedBatchCD } from '../src/modules/question-bank/question.seed.batch-cd';
import { SEED_BATCH_C } from '../src/modules/question-bank/question.seed.batch-c';
import { SEED_BATCH_D } from '../src/modules/question-bank/question.seed.batch-d';
import { SEED_BATCH_F } from '../src/modules/question-bank/question.seed.batch-f';
import { SEED_BATCH_G } from '../src/modules/question-bank/question.seed.batch-g';
import { retireSemanticDuplicates } from '../src/modules/question-bank/question.seed.duplicates';

/** Loads everything a fresh database needs. Every step is safe to run again. */
async function main() {
  await seedCodingProblems();
  await taxonomyService.seedInitialTaxonomy();
  await seedQuestionBank();
  await seedBatchAB();
  for (const batch of [SEED_BATCH_C, SEED_BATCH_D, SEED_BATCH_F, SEED_BATCH_G]) {
    await seedBatchCD(batch);
  }
  await retireSemanticDuplicates();

  const active = await prisma.question.count({ where: { status: 'ACTIVE' } });
  console.log(`Seeding complete: ${active} active questions.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
