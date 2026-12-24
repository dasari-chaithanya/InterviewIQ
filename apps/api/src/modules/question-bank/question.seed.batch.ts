import { prisma } from '../../config/database';
import { normalizeTaxonomyName } from './taxonomy.util';
import { questionService } from './question.service';
import { normalizePrompt } from './question.validation';
import { SeedQuestionEntry, SeedReport } from './question.seed.types';
import { SEED_BATCH_A } from './question.seed.batch-a';
import { SEED_BATCH_B } from './question.seed.batch-b';

export const SEED_BATCH_AB: SeedQuestionEntry[] = [...SEED_BATCH_A, ...SEED_BATCH_B];

/**
 * Curated expansion batches (A/B) seeder.
 * Same semantics as the QB-4 seeder: deterministic, idempotent,
 * create (DRAFT) -> submitReview -> approve (ACTIVE), never deletes.
 */
export async function seedBatchAB(entries: SeedQuestionEntry[] = SEED_BATCH_AB): Promise<SeedReport> {
  const skills = await prisma.skill.findMany({ where: { status: 'ACTIVE' } });
  const topics = await prisma.topic.findMany({ where: { status: 'ACTIVE' } });
  const skillByNormalized = new Map(skills.map((s) => [s.normalizedName, s]));
  const topicByNormalized = new Map(topics.map((t) => [t.normalizedName, t]));

  const report: SeedReport = {
    total: entries.length,
    created: 0,
    activated: 0,
    skippedDuplicates: 0,
    notActivated: [],
  };

  for (const entry of entries) {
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
        throw new Error(`Batch taxonomy error: skill "${name}" does not exist (question: "${entry.prompt.slice(0, 60)}...")`);
      }
      skillIds.push(skill.id);
    }
    const topicIds: string[] = [];
    for (const name of entry.topicNames) {
      const topic = topicByNormalized.get(normalizeTaxonomyName(name));
      if (!topic) {
        throw new Error(`Batch taxonomy error: topic "${name}" does not exist (question: "${entry.prompt.slice(0, 60)}...")`);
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
      report.notActivated.push({ prompt: entry.prompt, reason: message });
    }
  }

  return report;
}
