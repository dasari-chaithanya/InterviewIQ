import { Router } from 'express';
import { CodeSubmissionController } from './submission.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const controller = new CodeSubmissionController();

router.use(requireAuth);

router.post('/', controller.submit);
router.get('/workspace/:workspaceId', controller.getWorkspaceHistory);
router.get('/problem/:problemId', controller.getProblemHistory);
router.get('/:submissionId', controller.getSubmission);
router.delete('/:submissionId', controller.deleteSubmission);

export default router;
