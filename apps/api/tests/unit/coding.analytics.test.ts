import { AchievementEngine } from '../../src/modules/coding-analytics/achievement.engine';
import { buildCodingAnalytics } from '../../src/modules/coding-analytics/analytics.builder';

const problems = [
  { id: 'a', difficulty: 'EASY', category: 'ARRAY' },
  { id: 'b', difficulty: 'HARD', category: 'LINKED_LIST' },
];
const at = (day: string, problemId: string, status: string, language = 'PYTHON') => ({
  problemId, status, language, submittedAt: new Date(`${day}T10:00:00Z`),
});

describe('coding analytics', () => {
  it('reports no acceptance rate before the first submission', () => {
    expect(buildCodingAnalytics([], problems)).toMatchObject({
      problemsSolved: 0, totalProblems: 2, acceptanceRate: null, languages: [], dailyActivity: [],
    });
  });

  it('counts a problem once however often it is solved', () => {
    const result = buildCodingAnalytics([
      at('2026-01-01', 'a', 'WRONG_ANSWER'),
      at('2026-01-01', 'a', 'ACCEPTED'),
      at('2026-01-03', 'a', 'ACCEPTED', 'JAVASCRIPT'),
    ], problems);

    expect(result).toMatchObject({ problemsSolved: 1, totalSubmissions: 3, acceptanceRate: 67 });
    expect(result.byDifficulty).toEqual([
      { name: 'EASY', solved: 1, total: 1 },
      { name: 'HARD', solved: 0, total: 1 },
    ]);
    expect(result.dailyActivity).toEqual([
      { date: '2026-01-01', submissions: 2 },
      { date: '2026-01-03', submissions: 1 },
    ]);
  });

  it('dates an achievement by the submission that earned it', () => {
    const second = at('2026-01-03', 'a', 'ACCEPTED', 'JAVASCRIPT');
    const [first, languages, fullSet] = new AchievementEngine().generateAchievements([
      at('2026-01-01', 'b', 'WRONG_ANSWER', 'JAVASCRIPT'),
      at('2026-01-02', 'a', 'ACCEPTED'),
      second,
    ], 2);

    expect(first.unlockedAt).toEqual(new Date('2026-01-02T10:00:00Z'));
    expect(languages.unlockedAt).toEqual(second.submittedAt);
    expect(fullSet).toMatchObject({ unlockedAt: null, progress: 50 });
  });
});
