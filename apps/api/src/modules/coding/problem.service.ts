import { CodingProblemRepository } from './problem.repository';
import { AppError } from '../../common/errors/AppError';
import { cacheService } from '../../lib/cache/cache.service';
import { CacheKeys } from '../../lib/cache/cache.keys';
import { CACHE_TTL } from '../../lib/cache/cache.ttl';

export class CodingProblemService {
  private repo: CodingProblemRepository;

  constructor() {
    this.repo = new CodingProblemRepository();
  }

  async getProblems(query: any, userId?: string) {
    const { page, limit, search, difficulty, category, company, topic, minTime, maxTime, bookmarkedOnly } = query;
    const filters = { search, difficulty, category, company, topic, minTime, maxTime, bookmarkedOnly };
    const pagination = { page, limit };

    return this.repo.getProblems(filters, pagination, userId);
  }

  async getFeaturedProblems() {
    return cacheService.getOrSet('coding:problems:featured', CACHE_TTL.PROBLEMS, async () => {
      return this.repo.getFeaturedProblems();
    });
  }

  async getProblemById(problemId: string, userId?: string) {
    const cacheKey = CacheKeys.coding.problem(userId ? `${problemId}:${userId}` : problemId);
    
    return cacheService.getOrSet(cacheKey, CACHE_TTL.PROBLEMS, async () => {
      const problem = await this.repo.getProblemById(problemId, userId);
      
      if (!problem) {
        throw new AppError('Problem not found', 404);
      }

      return problem;
    });
  }

  async bookmarkProblem(userId: string, problemId: string) {
    // Validate problem exists first
    const problem = await this.repo.getProblemById(problemId);
    if (!problem) {
      throw new AppError('Problem not found', 404);
    }

    await this.repo.bookmarkProblem(userId, problemId);
    
    // Invalidate user's problem cache
    await cacheService.delete(CacheKeys.coding.problem(`${problemId}:${userId}`));
    
    return { success: true };
  }

  async removeBookmark(userId: string, problemId: string) {
    await this.repo.removeBookmark(userId, problemId);
    
    // Invalidate user's problem cache
    await cacheService.delete(CacheKeys.coding.problem(`${problemId}:${userId}`));

    return { success: true };
  }

  async getUserBookmarks(userId: string) {
    return this.repo.getUserBookmarks(userId);
  }
}
