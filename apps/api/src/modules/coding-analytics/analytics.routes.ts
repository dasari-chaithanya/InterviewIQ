import { Router } from 'express';
import { CodingAnalyticsController } from './analytics.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const controller = new CodingAnalyticsController();

router.use(requireAuth);

router.get('/reports', controller.getReports);
router.get('/history', controller.getHistory);
router.get('/analytics', controller.getAnalytics);
router.get('/statistics', controller.getStatistics);
router.get('/achievements', controller.getAchievements);
router.get('/learning', controller.getLearning);
router.get('/timeline', controller.getTimeline);

export default router;
