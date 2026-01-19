import { Lead } from './lead.types';

// In-memory for now, swap for PostgreSQL later
class LeadRepository {
  private leads: Map<string, Lead> = new Map();

  save(lead: Lead): Lead {
    this.leads.set(lead.id, lead);
    return lead;
  }

  findById(id: string): Lead | undefined {
    return this.leads.get(id);
  }

  findAll(): Lead[] {
    return Array.from(this.leads.values());
  }

  update(id: string, updates: Partial<Lead>): Lead | undefined {
    const lead = this.leads.get(id);
    if (!lead) return undefined;

    const updated = { ...lead, ...updates, updatedAt: new Date() };
    this.leads.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.leads.delete(id);
  }
}

export const leadRepository = new LeadRepository();