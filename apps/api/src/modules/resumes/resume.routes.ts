import { Router } from 'express';
import multer from 'multer';
import { ResumeController } from './resume.controller';
import { requireAuth } from '../../middleware/auth';
import { AppError } from '../../common/errors/AppError';
import resumeAnalysisRoutes from '../resume-analysis/resume-analysis.routes';

const router = Router();
const resumeController = new ResumeController();

const upload = multer({ 
  dest: 'uploads/temp/',
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Unsupported file type. Only PDF and DOCX are allowed.', 400));
    }
  }
});

// All resume routes require authentication
router.use(requireAuth);

router.post('/', upload.single('file'), resumeController.upload);
router.get('/', resumeController.getAll);
router.get('/primary', resumeController.getPrimary);
router.get('/:resumeId', resumeController.getById);
router.get('/:resumeId/file', resumeController.getFile);
router.patch('/:resumeId', resumeController.update);
router.delete('/:resumeId', resumeController.delete);
router.patch('/:resumeId/primary', resumeController.setPrimary);
router.get('/versions/:resumeId', resumeController.getVersions);

// Nested analysis routes
router.use('/:resumeId/analysis', resumeAnalysisRoutes);

export default router;
