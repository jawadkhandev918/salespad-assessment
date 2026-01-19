import { Router } from 'express';
import { leadController } from './lead.controller';

const router = Router();

router.post('/', (req, res) => leadController.create(req, res));
router.get('/:id/full', (req, res) => leadController.getFull(req, res));
router.get('/:id', (req, res) => leadController.getById(req, res));
router.get('/', (req, res) => leadController.getAll(req, res));

export default router;