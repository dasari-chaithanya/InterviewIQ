/**
 * Measures the answer scorer with the local model.
 *
 *   npm run benchmark:scoring -- known-quality
 *   npm run benchmark:scoring -- misheard-words "with reference"
 *   npm run benchmark:scoring -- human-graded.json
 *
 * It compares three scorers on the same answers: the old one (whole interview in one
 * call, no reference), the new one without the reference, and the new one with it.
 */
import fs from 'fs';
import path from 'path';
import { logger } from '../../src/common/logger';
import { gradeAnswer } from '../../src/modules/interview-evaluation/answer.grader';
import { SEED_OPEN_PART4A } from '../../src/modules/question-bank/question.seed.data-4a';
import { SEED_OPEN_PART4B } from '../../src/modules/question-bank/question.seed.data-4b';
import { gradeWholeInterview } from './whole-interview.baseline';
import { bootstrapInterval, mean, meanAbsoluteError, spearman } from './statistics';

interface Item {
  question: string;
  answer: string;
  metadata: Record<string, unknown>;
  /** Set in the sets that come with this script. */
  quality?: string;
  /** Average human grade from 0 to 100, set in a human-graded set. */
  human?: number;
}

type Scorer = (items: Item[]) => Promise<number[]>;

const INTERVIEW_SIZE = 6;

const one = (item: Item, metadata: Record<string, unknown>) =>
  gradeAnswer({ type: 'TECHNICAL', title: item.question, metadata }, item.answer);

const SCORERS: Record<string, Scorer> = {
  'Old scorer': async (items) => {
    const scores: number[] = [];
    for (let i = 0; i < items.length; i += INTERVIEW_SIZE) {
      scores.push(...(await gradeWholeInterview(items.slice(i, i + INTERVIEW_SIZE))));
    }
    return scores;
  },
  'New scorer, no reference': (items) => eachInTurn(items, (item) => one(item, {})),
  'New scorer with reference': (items) => eachInTurn(items, (item) => one(item, item.metadata)),
};

async function eachInTurn(items: Item[], grade: (item: Item) => Promise<{ score: number }>) {
  const scores: number[] = [];
  for (const item of items) scores.push((await grade(item)).score);
  return scores;
}

/** Sets that come with this script. Every quality appears equally often, and each interview mixes them. */
const OWN_SETS = ['known-quality', 'misheard-words'];

function loadOwnSet(name: string): Item[] {
  const bank = [...SEED_OPEN_PART4A, ...SEED_OPEN_PART4B];
  const file = path.join(__dirname, `${name}.json`);
  const { items } = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    items: { question: string; answers: Record<string, string> }[];
  };
  const qualities = Object.keys(items[0].answers);
  return qualities.flatMap((_, shift) =>
    items.map((item, i) => {
      const entry = bank.find((q) => q.prompt === item.question);
      if (!entry) throw new Error(`Not in the question bank: ${item.question}`);
      const quality = qualities[(i + shift) % qualities.length];
      return {
        question: item.question,
        answer: item.answers[quality],
        metadata: { expectedAnswer: entry.expectedAnswer, rubric: entry.rubric },
        quality,
      };
    }),
  );
}

/** Rows of { question, reference, answer, human }, with human from 0 to 100. */
function loadHumanGraded(file: string): Item[] {
  const rows = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    question: string;
    reference: string;
    answer: string;
    human: number;
  }[];
  return rows.map(({ reference, ...row }) => ({ ...row, metadata: { expectedAnswer: reference } }));
}

function report(name: string, items: Item[], scores: number[]) {
  console.log(`\n${name}`);
  const qualities = [...new Set(items.flatMap((item) => item.quality ?? []))];
  for (const quality of qualities) {
    const average = mean(scores.filter((_, i) => items[i].quality === quality));
    console.log(`  ${quality.padEnd(10)} average ${average.toFixed(0)}`);
  }
  if (qualities.length > 0) {
    if (!qualities.includes('complete')) return;
    const better = items.flatMap((a, i) =>
      items.flatMap((b, j) =>
        a.question === b.question && a.quality === 'complete' && b.quality !== 'complete'
          ? [Number(scores[i] > scores[j])]
          : [],
      ),
    );
    console.log(`  complete answer scored above the others for the same question: ${(mean(better) * 100).toFixed(0)}%`);
    return;
  }
  const human = items.map((item) => item.human!);
  const pairs = items.map((_, i) => i);
  const measures: [string, (index: number[]) => number][] = [
    ['rank correlation with humans', (ix) => spearman(ix.map((i) => scores[i]), ix.map((i) => human[i]))],
    ['average difference from humans', (ix) => meanAbsoluteError(ix.map((i) => scores[i]), ix.map((i) => human[i]))],
  ];
  console.log(`  average score ${mean(scores).toFixed(0)}, humans ${mean(human).toFixed(0)}`);
  for (const [label, measure] of measures) {
    const [low, high] = bootstrapInterval(pairs, measure);
    console.log(`  ${label}: ${measure(pairs).toFixed(2)} (95% interval ${low.toFixed(2)} to ${high.toFixed(2)})`);
  }
}

async function main() {
  logger.silent = true;
  const [source = 'known-quality', only] = process.argv.slice(2);
  const items = OWN_SETS.includes(source) ? loadOwnSet(source) : loadHumanGraded(source);
  console.log(`${items.length} answers`);
  const results: Record<string, number[]> = {};
  for (const [name, scorer] of Object.entries(SCORERS)) {
    if (only && !name.toLowerCase().includes(only.toLowerCase())) continue;
    results[name] = await scorer(items);
    report(name, items, results[name]);
  }
  const output = path.join(__dirname, 'last-run.json');
  fs.writeFileSync(output, JSON.stringify(items.map((item, i) => ({
    question: item.question, answer: item.answer, quality: item.quality, human: item.human,
    scores: Object.fromEntries(Object.entries(results).map(([name, scores]) => [name, scores[i]])),
  })), null, 2));
  console.log(`\nEvery score: ${path.relative(process.cwd(), output)}`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
