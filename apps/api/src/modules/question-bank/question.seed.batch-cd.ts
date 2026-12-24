import { prisma } from '../../config/database';
import { normalizeTaxonomyName } from './taxonomy.util';
import { questionService } from './question.service';
import { normalizePrompt } from './question.validation';
import { SeedQuestionEntry, SeedReport } from './question.seed.types';
import { SEED_BATCH_C } from './question.seed.batch-c';
import { SEED_BATCH_D } from './question.seed.batch-d';

export const SEED_BATCH_CD: SeedQuestionEntry[] = [...SEED_BATCH_C, ...SEED_BATCH_D];

/**
 * Batches C/D seeder. Same DRAFT -> REVIEW -> ACTIVE semantics as the QB-4
 * seeder, but taxonomy name resolution happens per question inside the
 * guarded block so that a stopped item (unknown taxonomy or incoherent
 * mapping) is recorded in the report instead of aborting the whole run.
 * Never deletes or modifies existing questions.
 */
export async function seedBatchCD(entries: SeedQuestionEntry[] = SEED_BATCH_CD): Promise<SeedReport> {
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
    try {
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
          throw new Error(`STOPPED: skill "${name}" does not exist in taxonomy`);
        }
        skillIds.push(skill.id);
      }
      const topicIds: string[] = [];
      for (const name of entry.topicNames) {
        const topic = topicByNormalized.get(normalizeTaxonomyName(name));
        if (!topic) {
          throw new Error(`STOPPED: topic "${name}" does not exist in taxonomy`);
        }
        topicIds.push(topic.id);
      }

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
