import { Request, Response } from 'express';
import { messageService } from './message.service';
import { leadService } from '../lead';
import { respondSuccess, respondError } from '../../shared/utils/response';
import { Channel } from './message.types';

class MessageController {
  send(req: Request, res: Response): void {
    const { leadId, content, channel = 'email' } = req.body;

    if (!leadId || !content) {
      respondError(res, 400, 'leadId and content are required');
      return;
    }

    const lead = leadService.getById(leadId);
    if (!lead) {
      respondError(res, 404, 'Lead not found');
      return;
    }

    const message = messageService.create({
      leadId,
      channel: channel as Channel,
      direction: 'outbound',
      content,
    });

    respondSuccess(res, 201, { message, queued: true });
  }

  reply(req: Request, res: Response): void {
    const { leadId, content, channel = 'email' } = req.body;

    if (!leadId || !content) {
      respondError(res, 400, 'leadId and content are required');
      return;
    }

    const lead = leadService.getById(leadId);
    if (!lead) {
      respondError(res, 404, 'Lead not found');
      return;
    }

    const message = messageService.recordReply(leadId, content, channel as Channel);

    if (lead.status === 'new' || lead.status === 'contacted') {
      leadService.updateStatus(leadId, 'engaged');
    }

    respondSuccess(res, 201, {
      message,
      leadStatus: leadService.getById(leadId)?.status,
    });
  }

  getByLead(req: Request, res: Response): void {
    const { leadId } = req.params;
    const messages = messageService.getByLead(leadId);
    respondSuccess(res, 200, { messages });
  }
}

export const messageController = new MessageController();
