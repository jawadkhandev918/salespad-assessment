import { v4 as uuid } from 'uuid';
import { queueRepository } from './queue.repository';
import { Job, JobType, QueueConfig } from './queue.types';
import { logger } from '../../shared/logger';
import { eventBus } from '../../shared/events';

class QueueService {
  private config: QueueConfig = {
    maxAttempts: 3,
    retryDelayMs: 1000,
    maxRetryDelayMs: 60000,
  };

  private processing = false;

  enqueue(leadId: string, type: JobType, payload: Record<string, unknown>): Job {
    const job: Job = {
      id: uuid(),
      leadId,
      type,
      payload,
      status: 'pending',
      attempts: 0,
      maxAttempts: this.config.maxAttempts,
      createdAt: new Date(),
    };

    queueRepository.save(job);
    eventBus.emit('job.created', leadId, { jobId: job.id, type });
    logger.info('Job enqueued', { jobId: job.id, type, leadId });

    this.processNext();
    return job;
  }

  async processNext(): Promise<void> {
    if (this.processing) return;

    const pendingJobs = queueRepository.findPending();
    if (pendingJobs.length === 0) return;

    const job = pendingJobs.find(j => {
      if (j.status === 'retry' && j.nextRetryAt) {
        return new Date() >= j.nextRetryAt;
      }
      return j.status === 'pending';
    });

    if (!job) return;

    this.processing = true;

    try {
      await this.processJob(job);
    } finally {
      this.processing = false;
      setTimeout(() => this.processNext(), 100);
    }
  }

  private async processJob(job: Job): Promise<void> {
    queueRepository.update(job.id, { status: 'processing', attempts: job.attempts + 1 });
    eventBus.emit('job.processing', job.leadId, { jobId: job.id, attempt: job.attempts + 1 });

    try {
      await this.executeJob(job);

      queueRepository.update(job.id, { status: 'completed', completedAt: new Date() });
      eventBus.emit('job.completed', job.leadId, { jobId: job.id });
      logger.info('Job completed', { jobId: job.id });
    } catch (error) {
      await this.handleFailure(job, error as Error);
    }
  }

  private async executeJob(job: Job): Promise<void> {
    await this.delay(100);

    // 10% failure rate for demo
    if (Math.random() < 0.1) {
      throw new Error('NETWORK_ERROR: Simulated failure');
    }

    if (job.payload.messageId) {
      eventBus.emit('message.sent', job.leadId, { messageId: job.payload.messageId });
    }
  }

  private async handleFailure(job: Job, error: Error): Promise<void> {
    const attempts = job.attempts + 1;

    if (attempts >= job.maxAttempts) {
      queueRepository.update(job.id, {
        status: 'failed',
        error: error.message,
        completedAt: new Date(),
      });
      eventBus.emit('job.failed', job.leadId, { jobId: job.id, error: error.message, attempts });
      logger.error('Job failed permanently', { jobId: job.id, attempts, error: error.message });

      if (job.payload.messageId) {
        eventBus.emit('message.failed', job.leadId, { messageId: job.payload.messageId });
      }
    } else {
      // Exponential backoff
      const delay = Math.min(
        this.config.retryDelayMs * Math.pow(2, attempts - 1),
        this.config.maxRetryDelayMs
      );
      const nextRetryAt = new Date(Date.now() + delay);

      queueRepository.update(job.id, {
        status: 'retry',
        error: error.message,
        nextRetryAt,
      });
      eventBus.emit('job.retry', job.leadId, { jobId: job.id, attempt: attempts, nextRetryAt: nextRetryAt.toISOString() });
      logger.info('Job scheduled for retry', { jobId: job.id, attempt: attempts, delayMs: delay });

      setTimeout(() => this.processNext(), delay);
    }
  }

  getByLead(leadId: string): Job[] {
    return queueRepository.findByLead(leadId);
  }

  getById(id: string): Job | undefined {
    return queueRepository.findById(id);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const queueService = new QueueService();
