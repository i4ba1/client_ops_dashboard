import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ActivityLogDocument = HydratedDocument<ActivityLogMongo>;

@Schema({ collection: 'activity_logs', timestamps: false })
export class ActivityLogMongo {
  @Prop({ required: true, index: true })
  actorId!: string;

  @Prop({ required: true })
  actorName!: string;

  @Prop({ required: true, enum: ['CREATE', 'UPDATE', 'DELETE'] })
  action!: 'CREATE' | 'UPDATE' | 'DELETE';

  @Prop({ required: true, enum: ['CLIENT', 'PROJECT', 'TASK', 'INVOICE'], index: true })
  entityType!: 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE';

  @Prop({ required: true, index: true })
  entityId!: string;

  @Prop({ type: Object, default: null })
  before!: Record<string, unknown> | null;

  @Prop({ type: Object, default: null })
  after!: Record<string, unknown> | null;

  @Prop({ default: () => new Date(), index: true })
  timestamp!: Date;
}

export const ActivityLogMongoSchema = SchemaFactory.createForClass(ActivityLogMongo);
ActivityLogMongoSchema.index({ entityType: 1, entityId: 1, timestamp: -1 });
