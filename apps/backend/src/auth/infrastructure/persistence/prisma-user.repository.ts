import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../config/prisma.service';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';
import { User } from '../../domain/entities/user.entity';
import { Prisma, Role } from '@prisma/client';

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    return row ? toDomain(row) : null;
  }

  async create(input: {
    email: string;
    name: string;
    passwordHash: string;
    role: 'ADMIN' | 'STAFF';
  }): Promise<User> {
    const row = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        name: input.name,
        passwordHash: input.passwordHash,
        role: input.role,
      },
    });
    return toDomain(row);
  }

  async update(
    id: string,
    patch: Partial<Pick<User, 'failedLoginAttempts' | 'lockedUntil' | 'name' | 'role'>>,
  ): Promise<User> {
    const data: Prisma.UserUpdateInput = {};
    if (patch.failedLoginAttempts !== undefined) data.failedLoginAttempts = patch.failedLoginAttempts;
    if (patch.lockedUntil !== undefined) data.lockedUntil = patch.lockedUntil;
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.role !== undefined) data.role = patch.role;
    const row = await this.prisma.user.update({ where: { id }, data });
    return toDomain(row);
  }
}

function toDomain(row: {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    passwordHash: row.passwordHash,
    failedLoginAttempts: row.failedLoginAttempts,
    lockedUntil: row.lockedUntil,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
