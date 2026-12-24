import { Router } from 'express';
import { CodingProblemController } from './problem.controller';
import { requireAuth, optionalAuth } from '../../middleware/auth';

const router = Router();
const controller = new CodingProblemController();

// Optional auth for public browsing, but identifying user if logged in (for bookmarks)
router.get('/', optionalAuth, controller.getProblems);
router.get('/featured', optionalAuth, controller.getFeatured);

// Auth required for bookmarks collection
router.get('/bookmarks', requireAuth, controller.getBookmarks);

// Specific problem
router.get('/:problemId', optionalAuth, controller.getProblem);

// Auth required for bookmark actions
router.post('/:problemId/bookmark', requireAuth, controller.bookmark);
router.delete('/:problemId/bookmark', requireAuth, controller.removeBookmark);

export default router;
