import { Router } from 'express';
import { InterviewEvaluationController } from './evaluation.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router({ mergeParams: true });
const evaluationController = new InterviewEvaluationController();

// All evaluation routes require authentication
router.use(requireAuth);

router.post('/evaluate', evaluationController.evaluate);
router.get('/evaluation', evaluationController.getEvaluation);
router.get('/evaluation/report', evaluationController.getReport);
router.delete('/evaluation', evaluationController.deleteEvaluation);
router.post('/evaluation/reanalyze', evaluationController.reanalyze);

export default router;
