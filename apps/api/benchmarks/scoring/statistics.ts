export const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export const meanAbsoluteError = (a: number[], b: number[]) => mean(a.map((v, i) => Math.abs(v - b[i])));

/** Ranks from 1, where equal values share their average rank. */
function ranks(values: number[]): number[] {
  const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const result = new Array<number>(values.length);
  for (let start = 0; start < order.length; ) {
    let end = start;
    while (end + 1 < order.length && values[order[end + 1]] === values[order[start]]) end++;
    for (let i = start; i <= end; i++) result[order[i]] = (start + end) / 2 + 1;
    start = end + 1;
  }
  return result;
}

function pearson(a: number[], b: number[]): number {
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((v, i) => {
    ab += (v - ma) * (b[i] - mb);
    aa += (v - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  });
  return aa === 0 || bb === 0 ? 0 : ab / Math.sqrt(aa * bb);
}

export const spearman = (a: number[], b: number[]) => pearson(ranks(a), ranks(b));

/** Percentile bootstrap over the rows, with a fixed seed so that a rerun prints the same interval. */
export function bootstrapInterval(rows: number[], measure: (rows: number[]) => number, rounds = 2000): [number, number] {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const values = Array.from({ length: rounds }, () =>
    measure(rows.map(() => rows[Math.floor(random() * rows.length)])),
  ).sort((x, y) => x - y);
  return [values[Math.floor(rounds * 0.025)], values[Math.floor(rounds * 0.975)]];
}
