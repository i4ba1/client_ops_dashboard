import { Module } from '@nestjs/common';
import { HealthController } from './presentation/controllers/health.controller';
import { PrismaService } from '../config/prisma.service';

@Module({
  controllers: [HealthController],
  providers: [PrismaService],
})
export class HealthModule {}
