import { Router } from 'express';
import { InterviewRuntimeController } from './runtime.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router({ mergeParams: true });
const runtimeController = new InterviewRuntimeController();

// All runtime routes require authentication
router.use(requireAuth);

router.post('/start', runtimeController.start);
router.post('/pause', runtimeController.pause);
router.post('/resume', runtimeController.resume);
router.post('/end', runtimeController.end);

router.get('/runtime', runtimeController.getRuntime);
router.patch('/runtime', runtimeController.updateRuntime);

router.post('/questions/:questionId/answer', runtimeController.saveAnswer);
router.patch('/questions/:questionId/answer', runtimeController.saveAnswer); // Upsert behavior handles both
router.get('/questions/:questionId/answer', runtimeController.getAnswer);

export default router;
