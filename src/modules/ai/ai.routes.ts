import { Router } from 'express';
import { aiController } from './ai.controller';

const router = Router();

router.post('/reply', (req, res) => aiController.generateReply(req, res));

export default router;
