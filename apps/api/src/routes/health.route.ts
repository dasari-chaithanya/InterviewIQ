import { Router } from 'express';
import { checkHealth, checkLive, checkReady } from '../controllers/health.controller';

const router = Router();

router.get('/', checkHealth);
router.get('/live', checkLive);
router.get('/ready', checkReady);

export default router;
