import { QuestionStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { normalizePrompt } from './question.validation';
import { SeedQuestionEntry } from './question.seed.types';
import { SEED_BATCH_B } from './question.seed.batch-b';
import { SEED_BATCH_D } from './question.seed.batch-d';
import { SEED_BATCH_F } from './question.seed.batch-f';

/** 1-based positions; batch B ids continue from batch A, so B_027 is its first entry. */
const pick = (batch: SeedQuestionEntry[], positions: number[]) => positions.map((p) => batch[p - 1]!);

/**
 * Batch questions that repeat an earlier question in different words.
 * They stay in the bank as RETIRED so interviews never ask the same thing twice.
 */
export const SEMANTIC_DUPLICATES: SeedQuestionEntry[] = [
  ...pick(SEED_BATCH_B, [1, 3, 4, 14, 21]), // B_027, B_029, B_030, B_040, B_047
  ...pick(SEED_BATCH_D, [1, 16, 21]),
  ...pick(SEED_BATCH_F, [3, 5, 16, 17, 18, 19]),
];

/** Retires the duplicates above. Safe to run again; returns how many changed. */
export async function retireSemanticDuplicates(): Promise<number> {
  let retired = 0;
  for (const entry of SEMANTIC_DUPLICATES) {
    const { count } = await prisma.question.updateMany({
      where: {
        normalizedPrompt: normalizePrompt(entry.prompt),
        type: entry.type,
        status: QuestionStatus.ACTIVE,
      },
      data: { status: QuestionStatus.RETIRED },
    });
    retired += count;
  }
  return retired;
}
