import { Router } from 'express';
import { CodingWorkspaceController } from './workspace.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const controller = new CodingWorkspaceController();

// All workspace routes require authentication
router.use(requireAuth);

router.get('/', controller.getUserWorkspaces);
router.post('/', controller.createOrGetWorkspace);

// Specific Problem mapping
router.get('/problem/:problemId', controller.getWorkspaceByProblem);

// Workspace specific operations
router.get('/:workspaceId', controller.getWorkspaceById);
router.patch('/:workspaceId', controller.updateWorkspace);
router.post('/:workspaceId/reset', controller.resetWorkspace);
router.patch('/:workspaceId/language', controller.changeLanguage);

export default router;
