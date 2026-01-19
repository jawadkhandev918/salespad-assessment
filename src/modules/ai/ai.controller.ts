import { Request, Response } from 'express';
import { aiService } from './ai.service';
import { leadService } from '../lead';
import { messageService } from '../message';
import { respondSuccess, respondError } from '../../shared/utils/response';
import { eventBus } from '../../shared/events';

class AIController {
  async generateReply(req: Request, res: Response): Promise<void> {
    const { leadId } = req.body;

    if (!leadId) {
      respondError(res, 400, 'leadId is required');
      return;
    }

    const lead = leadService.getById(leadId);
    if (!lead) {
      respondError(res, 404, 'Lead not found');
      return;
    }

    const conversationHistory = messageService.getByLead(leadId);
    const aiContent = await aiService.generateReply(lead.name, conversationHistory);

    const message = messageService.create({
      leadId,
      channel: 'email',
      direction: 'outbound',
      content: aiContent,
      aiGenerated: true,
    });

    eventBus.emit('ai.reply.generated', leadId, { messageId: message.id });

    respondSuccess(res, 201, {
      message,
      aiGenerated: true,
      queued: true,
    });
  }
}

export const aiController = new AIController();
