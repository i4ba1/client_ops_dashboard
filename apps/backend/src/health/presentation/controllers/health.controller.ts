import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { PrismaService } from '../../../config/prisma.service';
import { Public } from '../../../common/decorators/public.decorator';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @InjectConnection() private readonly mongo: Connection,
  ) {}

  @Public()
  @Get()
  async check() {
    let postgres: 'up' | 'down' = 'down';
    let mongo: 'up' | 'down' = 'down';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      postgres = 'up';
    } catch {
      postgres = 'down';
    }
    mongo = this.mongo.readyState === 1 ? 'up' : 'down';
    const healthy = postgres === 'up' && mongo === 'up';
    return {
      status: healthy ? 'ok' : 'degraded',
      postgres,
      mongo,
      timestamp: new Date().toISOString(),
    };
  }
}
