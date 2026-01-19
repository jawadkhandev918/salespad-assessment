import { Router } from 'express';
import { queueController } from './queue.controller';

const router = Router();

router.get('/lead/:leadId', (req, res) => queueController.getByLead(req, res));
router.get('/:id', (req, res) => queueController.getById(req, res));

export default router;
