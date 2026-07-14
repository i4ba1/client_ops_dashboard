import { Client, ClientStatus } from '@prisma/client';

export interface ListClientsFilter {
  search?: string;
  status?: ClientStatus;
  sortBy?: 'name' | 'createdAt' | 'updatedAt';
  sortDir?: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface ListClientsResult {
  items: Client[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IClientRepository {
  findById(id: string): Promise<Client | null>;
  findByEmail(email: string): Promise<Client | null>;
  list(filter: ListClientsFilter): Promise<ListClientsResult>;
  create(input: {
    name: string;
    company?: string | null;
    email: string;
    phone?: string | null;
    status?: ClientStatus;
    notes?: string | null;
  }): Promise<Client>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      company: string | null;
      email: string;
      phone: string | null;
      status: ClientStatus;
      notes: string | null;
    }>,
  ): Promise<Client>;
  archive(id: string): Promise<Client>;
}
