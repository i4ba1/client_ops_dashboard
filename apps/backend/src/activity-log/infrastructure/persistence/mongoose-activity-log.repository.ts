import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ActivityLogMongo } from '../schemas/activity-log.schema';
import {
  ActivityLog,
  RecordActivityInput,
} from '../../domain/entities/activity-log.entity';
import {
  ActivityLogPage,
  IActivityLogRepository,
} from '../../domain/repositories/activity-log.repository.interface';

@Injectable()
export class MongooseActivityLogRepository implements IActivityLogRepository {
  private readonly logger = new Logger(MongooseActivityLogRepository.name);

  constructor(
    @InjectModel(ActivityLogMongo.name) private readonly model: Model<ActivityLogMongo>,
  ) {}

  async record(input: RecordActivityInput): Promise<ActivityLog> {
    const doc = await this.model.create({ ...input, timestamp: new Date() });
    return toDomain(doc.toObject());
  }

  async findForEntity(
    entityType: string,
    entityId: string,
    page: number,
    limit: number,
  ): Promise<ActivityLogPage> {
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      this.model
        .find({ entityType, entityId })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.model.countDocuments({ entityType, entityId }),
    ]);
    return {
      items: docs.map((d) => toDomain(d)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findRecent(limit: number): Promise<ActivityLog[]> {
    const docs = await this.model.find().sort({ timestamp: -1 }).limit(limit).lean().exec();
    return docs.map((d) => toDomain(d));
  }
}

function toDomain(doc: {
  _id: unknown;
  actorId: string;
  actorName: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  entityType: 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE';
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  timestamp: Date;
}): ActivityLog {
  return {
    id: String(doc._id),
    actorId: doc.actorId,
    actorName: doc.actorName,
    action: doc.action,
    entityType: doc.entityType,
    entityId: doc.entityId,
    before: doc.before,
    after: doc.after,
    timestamp: doc.timestamp,
  };
}
