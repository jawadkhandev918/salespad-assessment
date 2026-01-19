import { eventBus } from '../events';
import { queueService } from '../../modules/queue';
import { messageService } from '../../modules/message';
import { leadService } from '../../modules/lead';
import { logger } from '../logger';

// Wires up cross-module communication
export function initializeEventListeners(): void {
  // New outbound message -> queue it
  eventBus.on('message.created', (leadId, payload) => {
    if (payload.needsProcessing && payload.messageId) {
      queueService.enqueue(leadId, 'send_message', {
        messageId: payload.messageId,
        channel: payload.channel,
        content: payload.content,
      });
    }
  });

  // Message sent successfully -> update status
  eventBus.on('message.sent', (leadId, payload) => {
    if (payload.messageId) {
      messageService.updateStatus(payload.messageId as string, 'sent');

      const lead = leadService.getById(leadId);
      if (lead && lead.status === 'new') {
        leadService.updateStatus(leadId, 'contacted');
      }
    }
  });

  // Message failed -> update status
  eventBus.on('message.failed', (_leadId, payload) => {
    if (payload.messageId) {
      messageService.updateStatus(payload.messageId as string, 'failed');
    }
  });

  logger.info('Event listeners initialized');
}
