import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Exposes `PrismaService` as a global provider so any feature module
 * (auth, clients, projects, ...) can inject it via its repository
 * implementation without re-providing.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaCoreModule {}
