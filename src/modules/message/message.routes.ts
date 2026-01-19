import { Router } from 'express';
import { messageController } from './message.controller';

const router = Router();

router.post('/send', (req, res) => messageController.send(req, res));
router.post('/reply', (req, res) => messageController.reply(req, res));
router.get('/lead/:leadId', (req, res) => messageController.getByLead(req, res));

export default router;
