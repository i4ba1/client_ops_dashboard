import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaCoreModule } from './config/prisma-core.module';
import { ConfigCoreModule } from './config/config-core.module';
import { ClockCoreModule } from './config/clock-core.module';
import { EventsCoreModule } from './config/events-core.module';
import { validateEnv } from './config/env.validation';
import { PasetoAuthGuard } from './common/guards/paseto-auth.guard';
import { AuthModule } from './auth/auth.module';
import { ActivityLogModule } from './activity-log/activity-log.module';
import { ClientsModule } from './clients/clients.module';
import { ProjectsModule } from './projects/projects.module';
import { TasksModule } from './tasks/tasks.module';
import { InvoicesModule } from './invoices/invoices.module';
import { UsersModule } from './users/users.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    PrismaCoreModule,
    ConfigCoreModule,
    ClockCoreModule,
    EventsCoreModule,
    MongooseModule.forRootAsync({
      useFactory: (config: ConfigService) => ({ uri: config.getOrThrow<string>('MONGO_URI') }),
      inject: [ConfigService],
    }),
    ThrottlerModule.forRootAsync({
      useFactory: (config: ConfigService) => [
        { ttl: Number(config.get('RATE_LIMIT_TTL')) * 1000, limit: Number(config.get('RATE_LIMIT_MAX')) },
      ],
      inject: [ConfigService],
    }),
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot({ wildcard: true, delimiter: '.' }),
    AuthModule,
    ActivityLogModule,
    ClientsModule,
    ProjectsModule,
    TasksModule,
    InvoicesModule,
    UsersModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: PasetoAuthGuard },
  ],
})
export class AppModule {}
