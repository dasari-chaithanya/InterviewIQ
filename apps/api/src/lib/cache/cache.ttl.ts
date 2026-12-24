export const CACHE_TTL = {
  DEFAULT: parseInt(process.env.CACHE_DEFAULT_TTL || '300', 10), // 5 minutes
  PROBLEMS: parseInt(process.env.CACHE_PROBLEMS_TTL || '1800', 10), // 30 minutes
  ANALYTICS: parseInt(process.env.CACHE_ANALYTICS_TTL || '600', 10), // 10 minutes
  DASHBOARD: parseInt(process.env.CACHE_DASHBOARD_TTL || '600', 10), // 10 minutes
  ACHIEVEMENTS: parseInt(process.env.CACHE_ACHIEVEMENTS_TTL || '3600', 10), // 1 hour
  LEARNING: parseInt(process.env.CACHE_LEARNING_TTL || '1800', 10), // 30 minutes
};
