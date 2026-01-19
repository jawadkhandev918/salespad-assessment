import { logger } from '../../shared/logger';
import { Message } from '../message';

// Mock implementation - swap for OpenAI/Anthropic
class AIService {
  private mockResponses = [
    "Thanks for reaching out! I'd love to learn more. Can we schedule a call?",
    "This looks interesting. What kind of results have your other clients seen?",
    "I appreciate the follow-up. Could you send me a case study?",
    "Great timing! What's the best way to see a demo?",
    "Thanks for the info. I'll share this with our team and get back to you.",
  ];

  async generateReply(leadName: string, conversationHistory: Message[]): Promise<string> {
    logger.info('Generating AI reply', { leadName, historyLength: conversationHistory.length });

    await this.delay(200);

    const lastInbound = [...conversationHistory]
      .reverse()
      .find(m => m.direction === 'inbound');

    const response = this.buildResponse(leadName, lastInbound?.content);
    logger.info('AI reply generated', { leadName, responseLength: response.length });

    return response;
  }

  private buildResponse(leadName: string, lastMessage?: string): string {
    if (lastMessage) {
      const lower = lastMessage.toLowerCase();

      if (lower.includes('price') || lower.includes('cost')) {
        return `Hi ${leadName}, great question! Our plans start at $99/month. Would you have 15 minutes for a quick call to discuss options?`;
      }

      if (lower.includes('demo')) {
        return `Hi ${leadName}, absolutely! How does tomorrow at 2pm or Thursday at 10am work for a 20-minute demo?`;
      }

      if (lower.includes('not interested') || lower.includes('unsubscribe')) {
        return `Hi ${leadName}, understood. I've noted your preference. Wishing you all the best!`;
      }
    }

    const idx = Math.floor(Math.random() * this.mockResponses.length);
    return `Hi ${leadName}! ${this.mockResponses[idx]}`;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const aiService = new AIService();
