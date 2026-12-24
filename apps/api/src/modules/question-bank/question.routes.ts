import { Router } from 'express';
import { questionController } from './question.controller';
import { requireAuth, requireRole } from '../../middleware/auth';
import { UserRole } from '@prisma/client';

const router = Router();

// All question bank routes require authentication
router.use(requireAuth);

// Read endpoints (role-aware: ADMIN gets management DTO, USER gets sanitized candidate DTO)
router.get('/questions', questionController.listQuestions);
router.get('/questions/:id', questionController.getQuestion);

// Admin-only mutation endpoints
router.post('/questions', requireRole(UserRole.ADMIN), questionController.createQuestion);
router.patch('/questions/:id', requireRole(UserRole.ADMIN), questionController.updateQuestion);
router.post('/questions/:id/submit-review', requireRole(UserRole.ADMIN), questionController.submitReview);
router.post('/questions/:id/approve', requireRole(UserRole.ADMIN), questionController.approveQuestion);
router.post('/questions/:id/reject', requireRole(UserRole.ADMIN), questionController.rejectQuestion);
router.post('/questions/:id/retire', requireRole(UserRole.ADMIN), questionController.retireQuestion);
router.delete('/questions/:id', requireRole(UserRole.ADMIN), questionController.deleteQuestion);

export default router;
