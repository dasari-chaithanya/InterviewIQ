import { Router } from 'express';
import multer from 'multer';
import { voiceTurnController } from './voice-turn.controller';
import { requireAuth } from '../../middleware/auth';
import { AppError } from '../../common/errors/AppError';
import { env } from '../../config/env';
import { isSupportedAudioMimeType } from '../../lib/stt/stt.validation';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.STT_MAX_AUDIO_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (isSupportedAudioMimeType(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError(`Unsupported audio content type "${file.mimetype}".`, 400));
    }
  },
});

router.use(requireAuth);

router.post('/:sessionId/voice/turn', upload.single('audio'), voiceTurnController.processTurn);

export default router;
