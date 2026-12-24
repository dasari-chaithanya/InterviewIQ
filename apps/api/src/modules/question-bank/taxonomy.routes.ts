import { Router } from 'express';
import { taxonomyController } from './taxonomy.controller';
import questionRoutes from './question.routes';
import { requireAuth } from '../../middleware/auth';

const router = Router();

// All Question Bank endpoints require authentication
router.use(requireAuth);

// Taxonomy endpoints
router.get('/roles', taxonomyController.getRoles);
router.get('/skills', taxonomyController.getSkills);
router.get('/topics', taxonomyController.getTopics);

// Question CRUD & lifecycle endpoints
router.use(questionRoutes);

export default router;

