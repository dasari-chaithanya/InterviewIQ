import { Router } from 'express';
import { CodeReviewController } from './review.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const controller = new CodeReviewController();

router.use(requireAuth);

router.post('/:submissionId/analyze', controller.analyze);
router.post('/:submissionId/reanalyze', controller.reanalyze);
router.get('/:submissionId', controller.getReview);
router.delete('/:submissionId', controller.deleteReview);

export default router;
