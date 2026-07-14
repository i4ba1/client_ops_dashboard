import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

@Injectable()
export class ListUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<UserSummary[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, email: true, name: true, role: true },
    });
    return users;
  }
}
