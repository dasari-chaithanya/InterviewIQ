import { Router } from 'express';
import { InterviewController } from './interview.controller';
import { requireAuth } from '../../middleware/auth';
import { selectFromBankController } from '../question-bank/selection/select-from-bank.controller';
import runtimeRoutes from '../interview-runtime/runtime.routes';
import evaluationRoutes from '../interview-evaluation/evaluation.routes';
import analyticsRoutes from '../interview-analytics/analytics.routes';

const router = Router();
const interviewController = new InterviewController();

// All interview routes require authentication
router.use(requireAuth);

// Static nested routes must come before parameter routes
router.use('/', analyticsRoutes);

// Collection routes
router.post('/', interviewController.create);
router.get('/', interviewController.getAll);
router.get('/:sessionId', interviewController.getById);
router.patch('/:sessionId', interviewController.update);
router.delete('/:sessionId', interviewController.delete);
router.post('/:sessionId/generate', interviewController.generateQuestions);
router.post('/:sessionId/select-from-bank', selectFromBankController.selectFromBank);
router.get('/:sessionId/questions', interviewController.getQuestions);
router.post('/:sessionId/schedule', interviewController.schedule);
router.patch('/:sessionId/schedule', interviewController.reschedule);

// Nested runtime routes
router.use('/:sessionId', runtimeRoutes);

// Nested evaluation routes
router.use('/:sessionId', evaluationRoutes);

export default router;
