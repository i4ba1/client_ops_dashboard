import { Injectable } from '@nestjs/common';
import { Prisma, Client, ClientStatus } from '@prisma/client';
import { PrismaService } from '../../../config/prisma.service';
import {
  IClientRepository,
  ListClientsFilter,
  ListClientsResult,
} from '../../domain/repositories/client.repository.interface';

const SORTABLE = new Set<NonNullable<ListClientsFilter['sortBy']>>([
  'name',
  'createdAt',
  'updatedAt',
]);

@Injectable()
export class PrismaClientRepository implements IClientRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<Client | null> {
    return this.prisma.client.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<Client | null> {
    return this.prisma.client.findFirst({ where: { email: email.toLowerCase() } });
  }

  async list(filter: ListClientsFilter): Promise<ListClientsResult> {
    const where: Prisma.ClientWhereInput = {};
    if (filter.status) where.status = filter.status;
    if (filter.search) {
      where.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { company: { contains: filter.search, mode: 'insensitive' } },
        { email: { contains: filter.search, mode: 'insensitive' } },
      ];
    }
    const sortBy = filter.sortBy && SORTABLE.has(filter.sortBy) ? filter.sortBy : 'createdAt';
    const sortDir = filter.sortDir === 'asc' ? 'asc' : 'desc';
    const skip = (filter.page - 1) * filter.limit;

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        orderBy: { [sortBy]: sortDir },
        skip,
        take: filter.limit,
      }),
      this.prisma.client.count({ where }),
    ]);
    return {
      items,
      total,
      page: filter.page,
      limit: filter.limit,
      totalPages: Math.ceil(total / filter.limit),
    };
  }

  create(input: {
    name: string;
    company?: string | null;
    email: string;
    phone?: string | null;
    status?: ClientStatus;
    notes?: string | null;
  }): Promise<Client> {
    return this.prisma.client.create({ data: input });
  }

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
  ): Promise<Client> {
    return this.prisma.client.update({ where: { id }, data: patch });
  }

  archive(id: string): Promise<Client> {
    return this.prisma.client.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }
}
