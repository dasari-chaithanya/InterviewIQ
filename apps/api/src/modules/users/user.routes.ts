import { Router } from 'express';
import multer from 'multer';
import { UserController } from './user.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();
const userController = new UserController();
const upload = multer({ dest: 'uploads/' }); // Temporary local storage placeholder

// All user routes require authentication
router.use(requireAuth);

router.get('/me', userController.getProfile);
router.patch('/me', userController.updateProfile);
router.patch('/preferences', userController.updatePreferences);
router.patch('/avatar', upload.single('avatar'), userController.updateAvatar);
router.delete('/avatar', userController.deleteAvatar);
router.get('/dashboard', userController.getDashboard);

export default router;
