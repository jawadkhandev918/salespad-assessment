import { v4 as uuid } from 'uuid';
import { leadRepository } from './lead.repository';
import { Lead, LeadStatus, CreateLeadInput } from './lead.types';
import { logger } from '../../shared/logger';
import { eventBus } from '../../shared/events';

class LeadService {
  create(input: CreateLeadInput): Lead {
    const lead: Lead = {
      id: uuid(),
      name: input.name,
      email: input.email,
      phone: input.phone,
      status: 'new',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    leadRepository.save(lead);
    eventBus.emit('lead.created', lead.id, { name: lead.name, email: lead.email });
    logger.info('Lead created', { leadId: lead.id, name: lead.name });

    return lead;
  }

  getById(id: string): Lead | undefined {
    return leadRepository.findById(id);
  }

  getAll(): Lead[] {
    return leadRepository.findAll();
  }

  updateStatus(id: string, status: LeadStatus): Lead | undefined {
    const lead = leadRepository.update(id, { status });
    if (lead) {
      eventBus.emit('lead.updated', id, { status });
      logger.info('Lead status updated', { leadId: id, status });
    }
    return lead;
  }
}

export const leadService = new LeadService();