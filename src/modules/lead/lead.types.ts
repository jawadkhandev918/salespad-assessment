export type LeadStatus = 'new' | 'contacted' | 'engaged' | 'converted' | 'unresponsive';

export interface Lead {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  status: LeadStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLeadInput {
  name: string;
  email?: string;
  phone?: string;
}