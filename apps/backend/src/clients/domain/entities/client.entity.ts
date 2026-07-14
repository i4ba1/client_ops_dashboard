import { ClientStatus } from '@prisma/client';

export interface Client {
  id: string;
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  status: ClientStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const CLIENT_STATUSES = ['ACTIVE', 'PAUSED', 'ARCHIVED'] as const;
export type ClientStatusValue = (typeof CLIENT_STATUSES)[number];
