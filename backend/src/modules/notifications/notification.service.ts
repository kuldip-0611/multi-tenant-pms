import { Types } from 'mongoose';
import { Notification, NotificationDocument } from '../../models/Notification';
import { publishToRoom } from '../../realtime/bus';
import { AuthUser } from '../../types/auth';
import { AppError } from '../../utils/errors';

const publicNotification = (notification: NotificationDocument | Record<string, unknown>) => {
  const item = notification as NotificationDocument;
  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    body: item.body,
    entityId: item.entityId ? String(item.entityId) : null,
    readAt: item.readAt ?? null,
    createdAt: item.createdAt,
  };
};

export const createNotification = async (input: {
  organizationId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  entityId?: string;
}) => {
  const notification = await Notification.create({
    organizationId: input.organizationId,
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    entityId: input.entityId,
  });

  const payload = publicNotification(notification);
  publishToRoom(`user:${input.userId}`, 'notification:new', payload);
  return payload;
};

export const listNotifications = async (actor: AuthUser) => {
  const items = await Notification.find({
    organizationId: actor.organizationId,
    userId: actor.id,
  })
    .sort({ createdAt: -1 })
    .limit(50);

  return items.map(publicNotification);
};

export const markNotificationRead = async (actor: AuthUser, notificationId: string) => {
  if (!Types.ObjectId.isValid(notificationId)) {
    throw new AppError(404, 'NOT_FOUND', 'Notification not found');
  }

  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      organizationId: actor.organizationId,
      userId: actor.id,
    },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' },
  );

  if (!notification) {
    throw new AppError(404, 'NOT_FOUND', 'Notification not found');
  }

  return publicNotification(notification);
};
