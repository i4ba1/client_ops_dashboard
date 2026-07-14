import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Prisma client wrapper with explicit lifecycle hooks. Kept thin on
 * purpose — it does NOT expose Prisma models to use cases. Use cases
 * depend on domain repository interfaces (e.g. IUserRepository); the
 * Prisma implementation lives in `infrastructure/persistence/`.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
