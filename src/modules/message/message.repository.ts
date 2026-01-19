import { Message } from './message.types';

class MessageRepository {
  private messages: Map<string, Message> = new Map();

  save(message: Message): Message {
    this.messages.set(message.id, message);
    return message;
  }

  findById(id: string): Message | undefined {
    return this.messages.get(id);
  }

  findByLead(leadId: string): Message[] {
    return Array.from(this.messages.values())
      .filter(m => m.leadId === leadId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  update(id: string, updates: Partial<Message>): Message | undefined {
    const message = this.messages.get(id);
    if (!message) return undefined;

    const updated = { ...message, ...updates };
    this.messages.set(id, updated);
    return updated;
  }
}

export const messageRepository = new MessageRepository();
