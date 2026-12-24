export const CacheKeys = {
  resume: {
    analysis: (userId: string) => `resume:analysis:${userId}`,
  },
  interview: {
    analytics: (userId: string) => `interview:analytics:${userId}`,
    statistics: (userId: string) => `interview:statistics:${userId}`,
    achievements: (userId: string) => `interview:achievements:${userId}`,
    learning: (userId: string) => `interview:learning:${userId}`,
    timeline: (userId: string) => `interview:timeline:${userId}`,
  },
  coding: {
    problem: (problemId: string) => `coding:problem:v2:${problemId}`,
    problems: (filtersStr: string, page: number) => `coding:problems:${filtersStr}:${page}`,
    timeline: (userId: string) => `coding:timeline:${userId}`,
  },
  dashboard: {
    summary: (userId: string) => `dashboard:summary:${userId}`,
  }
};
