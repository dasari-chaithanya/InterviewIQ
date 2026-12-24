export interface JudgedSubmission {
  problemId: string;
  status: string;
  language: string;
  submittedAt: Date;
}

export interface ProblemSummary {
  id: string;
  difficulty: string;
  category: string;
}

export interface SolvedCount {
  name: string;
  solved: number;
  total: number;
}

export function buildCodingAnalytics(submissions: JudgedSubmission[], problems: ProblemSummary[]) {
  const accepted = submissions.filter((s) => s.status === 'ACCEPTED');
  const solved = new Set(accepted.map((s) => s.problemId));

  const solvedBy = (key: 'difficulty' | 'category'): SolvedCount[] => {
    const groups = new Map<string, SolvedCount>();
    for (const problem of problems) {
      const group = groups.get(problem[key]) ?? { name: problem[key], solved: 0, total: 0 };
      group.total += 1;
      if (solved.has(problem.id)) group.solved += 1;
      groups.set(problem[key], group);
    }
    return [...groups.values()];
  };

  const countBy = (key: (s: JudgedSubmission) => string) => {
    const counts = new Map<string, number>();
    submissions.forEach((s) => counts.set(key(s), (counts.get(key(s)) ?? 0) + 1));
    return counts;
  };

  return {
    problemsSolved: problems.filter((p) => solved.has(p.id)).length,
    totalProblems: problems.length,
    totalSubmissions: submissions.length,
    acceptedSubmissions: accepted.length,
    /** Null until there is something to measure. */
    acceptanceRate: submissions.length === 0 ? null : Math.round((accepted.length / submissions.length) * 100),
    byDifficulty: solvedBy('difficulty'),
    byCategory: solvedBy('category'),
    languages: [...countBy((s) => s.language)].map(([name, count]) => ({ name, submissions: count })),
    /** Submissions per UTC day, oldest first. Days without any are left out. */
    dailyActivity: [...countBy((s) => s.submittedAt.toISOString().slice(0, 10))]
      .map(([date, count]) => ({ date, submissions: count }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
