import { Schema, Types, model } from 'mongoose';
import { ACTIVITY_ACTIONS, ActivityAction } from '../types/domain';

export type ActivityLogFields = {
  organizationId: Types.ObjectId;
  actorId: Types.ObjectId;
  action: ActivityAction;
  entityType: 'project' | 'task' | 'user';
  entityId: Types.ObjectId;
  previousValue?: Record<string, unknown>;
  updatedValue?: Record<string, unknown>;
  createdAt: Date;
};

const activityLogSchema = new Schema<ActivityLogFields>(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: ACTIVITY_ACTIONS, required: true },
    entityType: { type: String, enum: ['project', 'task', 'user'], required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    previousValue: { type: Schema.Types.Mixed },
    updatedValue: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activityLogSchema.index({ organizationId: 1, createdAt: -1 });

export const ActivityLog = model<ActivityLogFields>('ActivityLog', activityLogSchema);
