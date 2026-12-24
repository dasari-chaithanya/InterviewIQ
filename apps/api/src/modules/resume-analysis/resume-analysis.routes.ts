import { Router } from 'express';
import { ResumeAnalysisController } from './resume-analysis.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router({ mergeParams: true });
const analysisController = new ResumeAnalysisController();

// All resume analysis routes require authentication
router.use(requireAuth);

router.post('/', analysisController.analyze);
router.get('/', analysisController.getAnalysis);
router.delete('/', analysisController.deleteAnalysis);
router.post('/reanalyze', analysisController.reanalyze);

export default router;
