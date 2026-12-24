import { QuestionType } from '@prisma/client';
import { prisma } from '../../config/database';
import { normalizeTaxonomyName } from './taxonomy.util';
import { questionService } from './question.service';
import { SeedQuestionEntry, SeedReport } from './question.seed.types';
import { SEED_MCQ_PART1 } from './question.seed.data-1';
import { SEED_MCQ_PART2 } from './question.seed.data-2';
import { SEED_MCQ_PART3 } from './question.seed.data-3';
import { SEED_MCQ_PART3B } from './question.seed.data-3b';
import { SEED_OPEN_PART4A } from './question.seed.data-4a';
import { SEED_OPEN_PART4B } from './question.seed.data-4b';
import { normalizePrompt } from './question.validation';
import { seedCodingProblems } from '../coding/seed';

export const SEED_QUESTIONS: SeedQuestionEntry[] = [
  ...SEED_MCQ_PART1,
  ...SEED_MCQ_PART2,
  ...SEED_MCQ_PART3,
  ...SEED_MCQ_PART3B,
  ...SEED_OPEN_PART4A,
  ...SEED_OPEN_PART4B,
];

/**
 * QB-4 deterministic, idempotent seed.
 * - Ensures coding problems exist via the existing repo seed (skips if present).
 * - Resolves skill/topic names to IDs; fails fast on unknown taxonomy.
 * - create (DRAFT) -> submitReview -> approve (ACTIVE) per question.
 * - Re-running skips existing normalizedPrompt+type via pre-check and 409 guard.
 * - Never deletes or modifies existing questions.
 */
export async function seedQuestionBank(): Promise<SeedReport> {
  await seedCodingProblems();

  const skills = await prisma.skill.findMany({ where: { status: 'ACTIVE' } });
  const topics = await prisma.topic.findMany({ where: { status: 'ACTIVE' } });
  const skillByNormalized = new Map(skills.map((s) => [s.normalizedName, s]));
  const topicByNormalized = new Map(topics.map((t) => [t.normalizedName, t]));

  const report: SeedReport = {
    total: SEED_QUESTIONS.length,
    created: 0,
    activated: 0,
    skippedDuplicates: 0,
    notActivated: [],
  };

  for (const entry of SEED_QUESTIONS) {
    const normalized = normalizePrompt(entry.prompt);

    const existing = await prisma.question.findUnique({
      where: { normalizedPrompt_type: { normalizedPrompt: normalized, type: entry.type } },
    });
    if (existing) {
      report.skippedDuplicates += 1;
      continue;
    }

    const skillIds: string[] = [];
    for (const name of entry.skillNames) {
      const skill = skillByNormalized.get(normalizeTaxonomyName(name));
      if (!skill) {
        throw new Error(`Seed taxonomy error: skill "${name}" does not exist (question: "${entry.prompt.slice(0, 60)}...")`);
      }
      skillIds.push(skill.id);
    }
    const topicIds: string[] = [];
    for (const name of entry.topicNames) {
      const topic = topicByNormalized.get(normalizeTaxonomyName(name));
      if (!topic) {
        throw new Error(`Seed taxonomy error: topic "${name}" does not exist (question: "${entry.prompt.slice(0, 60)}...")`);
      }
      topicIds.push(topic.id);
    }

    try {
      const created = await questionService.createQuestion(
        {
          prompt: entry.prompt,
          type: entry.type,
          difficulty: entry.difficulty,
          expectedAnswer: entry.expectedAnswer,
          rubric: entry.rubric,
          explanation: entry.explanation,
          source: 'curated',
          estimatedSeconds: entry.estimatedSeconds,
          metadata: entry.mcq ? { options: entry.mcq.options, correctOption: entry.mcq.correctOption } : undefined,
          codingProblemSlug: entry.codingProblemSlug,
          skillIds,
          topicIds,
        },
        undefined,
      );
      report.created += 1;

      const reviewed = await questionService.submitReview(created.id);
      const approved = await questionService.approveQuestion(reviewed.id);
      if (approved.status === 'ACTIVE') {
        report.activated += 1;
      } else {
        report.notActivated.push({ prompt: entry.prompt, reason: `Unexpected status ${approved.status}` });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('already exists')) {
        report.skippedDuplicates += 1;
        continue;
      }
      if (entry.type === QuestionType.MCQ) {
        // MCQ approval is strict; leave for review rather than forcing ACTIVE.
        report.notActivated.push({ prompt: entry.prompt, reason: message });
        continue;
      }
      report.notActivated.push({ prompt: entry.prompt, reason: message });
    }
  }

  return report;
}
