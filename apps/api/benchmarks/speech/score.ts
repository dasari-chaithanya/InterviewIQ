/**
 * Scores every version of every transcript with the answer scorer that the app uses.
 *
 *   npx ts-node --transpile-only benchmarks/speech/score.ts <folder>
 *
 * Reads transcripts.json from transcribe.py and writes scores.json. It can be stopped and
 * started again, because the same text is never scored twice.
 */
import fs from 'fs';
import path from 'path';
import { logger } from '../../src/common/logger';
import { gradeAnswer } from '../../src/modules/interview-evaluation/answer.grader';
import { SEED_OPEN_PART4A } from '../../src/modules/question-bank/question.seed.data-4a';
import { SEED_OPEN_PART4B } from '../../src/modules/question-bank/question.seed.data-4b';

interface Transcript {
  speaker: string;
  group: string;
  question: number;
  said: string;
  texts: { plain: string; questionHints: string; subjectHints: string };
  corrected: { allCorrected: string; technicalCorrected: string; everydayCorrected: string };
}

const TRANSCRIPT_NOTE =
  'The answer is an automatic speech-to-text transcript. A word that does not fit may be a misheard technical word with a similar sound.';

const versions = (row: Transcript): Record<string, { answer: string; note?: string }> => ({
  said: { answer: row.said },
  plain: { answer: row.texts.plain },
  allCorrected: { answer: row.corrected.allCorrected },
  technicalCorrected: { answer: row.corrected.technicalCorrected },
  everydayCorrected: { answer: row.corrected.everydayCorrected },
  questionHints: { answer: row.texts.questionHints },
  subjectHints: { answer: row.texts.subjectHints },
  note: { answer: row.texts.plain, note: TRANSCRIPT_NOTE },
});

async function main() {
  logger.silent = true;
  const folder = process.argv[2];
  if (!folder) throw new Error('Name the folder that holds transcripts.json');
  const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
  const rows: Transcript[] = read(path.join(folder, 'transcripts.json'));
  const { items } = read(path.join(__dirname, '../scoring/known-quality.json')) as { items: { question: string }[] };
  const bank = [...SEED_OPEN_PART4A, ...SEED_OPEN_PART4B];
  const cacheFile = path.join(folder, 'score-cache.json');
  const cache: Record<string, number> = fs.existsSync(cacheFile) ? read(cacheFile) : {};

  const scored = [];
  // The same question is scored in a row, so that the model can reuse the start of the prompt.
  for (const row of [...rows].sort((a, b) => a.question - b.question)) {
    const title = items[row.question].question;
    const entry = bank.find((q) => q.prompt === title);
    if (!entry) throw new Error(`Not in the question bank: ${title}`);
    const scores: Record<string, number> = {};
    for (const [name, { answer, note }] of Object.entries(versions(row))) {
      const key = JSON.stringify([title, note ?? '', answer]);
      cache[key] ??= (
        await gradeAnswer(
          { type: 'TECHNICAL', title, description: note, metadata: { expectedAnswer: entry.expectedAnswer, rubric: entry.rubric } },
          answer,
        )
      ).score;
      scores[name] = cache[key];
    }
    fs.writeFileSync(cacheFile, JSON.stringify(cache));
    scored.push({ speaker: row.speaker, group: row.group, question: row.question, scores });
    console.log(`${scored.length} of ${rows.length}`, JSON.stringify(scores));
  }
  fs.writeFileSync(path.join(folder, 'scores.json'), JSON.stringify(scored, null, 2));
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
