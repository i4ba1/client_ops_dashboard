import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivityLogController } from './presentation/controllers/activity-log.controller';
import { RecordActivityUseCase } from './application/use-cases/record-activity.use-case';
import { FindActivityForEntityUseCase } from './application/use-cases/find-activity-for-entity.use-case';
import { FindRecentActivityUseCase } from './application/use-cases/find-recent-activity.use-case';
import { MongooseActivityLogRepository } from './infrastructure/persistence/mongoose-activity-log.repository';
import { ActivityLogMongo, ActivityLogMongoSchema } from './infrastructure/schemas/activity-log.schema';
import { ActivityLogEventListener } from './infrastructure/event-listeners/activity-log-event.listener';
import { ACTIVITY_LOG_REPOSITORY } from '../config/tokens';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ActivityLogMongo.name, schema: ActivityLogMongoSchema },
    ]),
  ],
  controllers: [ActivityLogController],
  providers: [
    RecordActivityUseCase,
    FindActivityForEntityUseCase,
    FindRecentActivityUseCase,
    MongooseActivityLogRepository,
    ActivityLogEventListener,
    { provide: ACTIVITY_LOG_REPOSITORY, useClass: MongooseActivityLogRepository },
  ],
  exports: [
    RecordActivityUseCase,
    FindActivityForEntityUseCase,
    FindRecentActivityUseCase,
    ACTIVITY_LOG_REPOSITORY,
  ],
})
export class ActivityLogModule {}
