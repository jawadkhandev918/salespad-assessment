import { Job } from './queue.types';

class QueueRepository {
  private jobs: Map<string, Job> = new Map();

  save(job: Job): Job {
    this.jobs.set(job.id, job);
    return job;
  }

  findById(id: string): Job | undefined {
    return this.jobs.get(id);
  }

  findByLead(leadId: string): Job[] {
    return Array.from(this.jobs.values())
      .filter(j => j.leadId === leadId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  findPending(): Job[] {
    return Array.from(this.jobs.values())
      .filter(j => j.status === 'pending' || j.status === 'retry');
  }

  update(id: string, updates: Partial<Job>): Job | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;

    const updated = { ...job, ...updates };
    this.jobs.set(id, updated);
    return updated;
  }
}

export const queueRepository = new QueueRepository();
