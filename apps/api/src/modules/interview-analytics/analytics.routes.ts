import { Router } from 'express';
import { InterviewAnalyticsController } from './analytics.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const analyticsController = new InterviewAnalyticsController();

// All analytics routes require authentication
router.use(requireAuth);

router.get('/history', analyticsController.getHistory);
router.get('/analytics', analyticsController.getAnalytics);
router.get('/statistics', analyticsController.getStatistics);
router.get('/achievements', analyticsController.getAchievements);
router.get('/coach', analyticsController.getCoachRecommendations);
router.get('/timeline', analyticsController.getTimeline);

export default router;
