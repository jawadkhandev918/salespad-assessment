export type MessageDirection = 'inbound' | 'outbound';
export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'failed';
export type Channel = 'email' | 'whatsapp' | 'linkedin' | 'voice' | 'ads';

export interface Message {
  id: string;
  leadId: string;
  channel: Channel;
  direction: MessageDirection;
  content: string;
  aiGenerated: boolean;
  status: MessageStatus;
  sentAt?: Date;
  createdAt: Date;
}

export interface CreateMessageInput {
  leadId: string;
  channel: Channel;
  direction: MessageDirection;
  content: string;
  aiGenerated?: boolean;
}