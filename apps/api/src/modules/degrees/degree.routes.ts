import { Router } from 'express';
import { degreeController } from './degree.controller';

const router = Router();

router.get('/', degreeController.getDegrees);

export default router;
