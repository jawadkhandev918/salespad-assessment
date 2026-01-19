import { Request, Response } from 'express';
import { leadService } from './lead.service';
import { messageService } from '../message';
import { queueService } from '../queue';
import { eventBus } from '../../shared/events';
import { respondSuccess, respondError } from '../../shared/utils/response';

class LeadController {
  create(req: Request, res: Response): void {
    const { name, email, phone } = req.body;

    if (!name) {
      respondError(res, 400, 'Name is required');
      return;
    }

    if (!email && !phone) {
      respondError(res, 400, 'Email or phone is required');
      return;
    }

    const lead = leadService.create({ name, email, phone });
    respondSuccess(res, 201, lead);
  }

  getById(req: Request, res: Response): void {
    const { id } = req.params;

    const lead = leadService.getById(id);
    if (!lead) {
      respondError(res, 404, 'Lead not found');
      return;
    }

    respondSuccess(res, 200, lead);
  }

  // Aggregates from multiple modules - could move to Aggregator module if this grows
  getFull(req: Request, res: Response): void {
    const { id } = req.params;

    const lead = leadService.getById(id);
    if (!lead) {
      respondError(res, 404, 'Lead not found');
      return;
    }

    respondSuccess(res, 200, {
      lead,
      messages: messageService.getByLead(id),
      jobs: queueService.getByLead(id),
      events: eventBus.getByLead(id),
    });
  }

  getAll(_req: Request, res: Response): void {
    const leads = leadService.getAll();
    respondSuccess(res, 200, { leads, total: leads.length });
  }
}

export const leadController = new LeadController();