import { SeedQuestionEntry } from './question.seed.types';
import { SEED_BATCH_G1 } from './question.seed.batch-g1';
import { SEED_BATCH_G2 } from './question.seed.batch-g2';
import { SEED_BATCH_G3 } from './question.seed.batch-g3';
import { SEED_BATCH_G4 } from './question.seed.batch-g4';

/** Curated expansion Batch G — 83 MCQs (E30/M47/H6). Source: curated. */
export const SEED_BATCH_G: SeedQuestionEntry[] = [
  ...SEED_BATCH_G1,
  ...SEED_BATCH_G2,
  ...SEED_BATCH_G3,
  ...SEED_BATCH_G4,
];
