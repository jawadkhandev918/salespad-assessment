export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'retry';
export type JobType = 'send_email' | 'send_whatsapp' | 'send_message' | 'ai_reply';

export interface Job {
  id: string;
  leadId: string;
  type: JobType;
  payload: Record<string, unknown>;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  nextRetryAt?: Date;
  error?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface QueueConfig {
  maxAttempts: number;
  retryDelayMs: number;
  maxRetryDelayMs: number;
}
