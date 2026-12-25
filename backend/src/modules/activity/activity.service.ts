import { Types } from 'mongoose';
import { ActivityLog } from '../../models/ActivityLog';
import { AuthUser } from '../../types/auth';
import { ActivityAction } from '../../types/domain';

type RecordActivityInput = {
  actor: AuthUser;
  action: ActivityAction;
  entityType: 'project' | 'task' | 'user';
  entityId: string;
  previousValue?: Record<string, unknown>;
  updatedValue?: Record<string, unknown>;
};

export const recordActivity = async (input: RecordActivityInput): Promise<void> => {
  await ActivityLog.create({
    organizationId: new Types.ObjectId(input.actor.organizationId),
    actorId: new Types.ObjectId(input.actor.id),
    action: input.action,
    entityType: input.entityType,
    entityId: new Types.ObjectId(input.entityId),
    previousValue: input.previousValue,
    updatedValue: input.updatedValue,
  });
};

export const listActivity = async (actor: AuthUser, page: number, limit: number) => {
  const filter = { organizationId: actor.organizationId };
  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    items: items.map((item) => ({
      id: String(item._id),
      actorId: String(item.actorId),
      action: item.action,
      entityType: item.entityType,
      entityId: String(item.entityId),
      previousValue: item.previousValue ?? null,
      updatedValue: item.updatedValue ?? null,
      createdAt: item.createdAt,
    })),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  };
};
