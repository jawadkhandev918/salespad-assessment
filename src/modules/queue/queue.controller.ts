import { Request, Response } from 'express';
import { queueService } from './queue.service';
import { respondSuccess, respondError } from '../../shared/utils/response';

class QueueController {
  getByLead(req: Request, res: Response): void {
    const { leadId } = req.params;
    const jobs = queueService.getByLead(leadId);
    respondSuccess(res, 200, { jobs });
  }

  getById(req: Request, res: Response): void {
    const { id } = req.params;
    const job = queueService.getById(id);

    if (!job) {
      respondError(res, 404, 'Job not found');
      return;
    }

    respondSuccess(res, 200, job);
  }
}

export const queueController = new QueueController();
