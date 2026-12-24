import { Router } from 'express';
import { CodeExecutionController } from './execution.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const controller = new CodeExecutionController();

router.use(requireAuth);

router.post('/run', controller.run);
router.get('/workspace/:workspaceId', controller.getExecutionHistory);
router.get('/:executionId', controller.getExecution);
router.delete('/:executionId', controller.deleteExecution);

export default router;
