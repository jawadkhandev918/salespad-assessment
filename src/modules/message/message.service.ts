import { v4 as uuid } from 'uuid';
import { messageRepository } from './message.repository';
import { Message, CreateMessageInput, Channel } from './message.types';
import { logger } from '../../shared/logger';
import { eventBus } from '../../shared/events';

class MessageService {
  create(input: CreateMessageInput, enqueue = true): Message {
    const message: Message = {
      id: uuid(),
      leadId: input.leadId,
      channel: input.channel,
      direction: input.direction,
      content: input.content,
      aiGenerated: input.aiGenerated || false,
      status: input.direction === 'outbound' ? 'pending' : 'delivered',
      createdAt: new Date(),
    };

    if (input.direction === 'inbound') {
      message.sentAt = new Date();
    }

    messageRepository.save(message);
    eventBus.emit('message.created', input.leadId, {
      messageId: message.id,
      channel: message.channel,
      direction: message.direction,
    });
    logger.info('Message created', { messageId: message.id, direction: message.direction });

    if (input.direction === 'outbound' && enqueue) {
      eventBus.emit('message.created', input.leadId, {
        messageId: message.id,
        channel: message.channel,
        content: message.content,
        needsProcessing: true,
      });
    }

    return message;
  }

  getById(id: string): Message | undefined {
    return messageRepository.findById(id);
  }

  getByLead(leadId: string): Message[] {
    return messageRepository.findByLead(leadId);
  }

  recordReply(leadId: string, content: string, channel: Channel = 'email'): Message {
    const message = this.create({
      leadId,
      channel,
      direction: 'inbound',
      content,
    }, false);

    eventBus.emit('reply.received', leadId, { messageId: message.id });
    return message;
  }

  updateStatus(id: string, status: Message['status']): Message | undefined {
    const existingMessage = messageRepository.findById(id);
    if (!existingMessage) return undefined;

    // prevents infinite loops by not emitting the event if the status is the same
    if (existingMessage.status === status) {
      return existingMessage;
    }

    const message = messageRepository.update(id, { status, sentAt: new Date() });
    if (message) {
      const eventType = status === 'sent' ? 'message.sent' : 'message.failed';
      eventBus.emit(eventType, message.leadId, { messageId: id, status });
    }
    return message;
  }
}

export const messageService = new MessageService();
