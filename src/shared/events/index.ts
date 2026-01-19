import { v4 as uuid } from 'uuid';
import { logger } from '../logger';

export type EventType =
  | 'lead.created'
  | 'lead.updated'
  | 'message.created'
  | 'message.sent'
  | 'message.failed'
  | 'reply.received'
  | 'ai.reply.generated'
  | 'job.created'
  | 'job.processing'
  | 'job.completed'
  | 'job.failed'
  | 'job.retry';

export interface StoredEvent {
  id: string;
  leadId: string;
  type: EventType;
  payload: Record<string, unknown>;
  createdAt: Date;
}

type EventHandler = (leadId: string, payload: Record<string, unknown>) => void;

// Simple pub/sub - swap for Redis or SQS in production
class EventBus {
  private handlers: Map<EventType, EventHandler[]> = new Map();
  private events: StoredEvent[] = [];

  on(type: EventType, handler: EventHandler): void {
    const existing = this.handlers.get(type) || [];
    this.handlers.set(type, [...existing, handler]);
  }

  emit(type: EventType, leadId: string, payload: Record<string, unknown> = {}): void {
    const event: StoredEvent = {
      id: uuid(),
      leadId,
      type,
      payload,
      createdAt: new Date(),
    };
    this.events.push(event);
    logger.info(`[EVENT] ${type}`, { leadId, ...payload });

    const handlers = this.handlers.get(type) || [];
    handlers.forEach(handler => {
      try {
        handler(leadId, payload);
      } catch (error) {
        logger.error('Event handler error', { type, error: (error as Error).message });
      }
    });
  }

  getByLead(leadId: string): StoredEvent[] {
    return this.events
      .filter(e => e.leadId === leadId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
}

export const eventBus = new EventBus();
