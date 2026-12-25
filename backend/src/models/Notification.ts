import { HydratedDocument, Schema, Types, model } from 'mongoose';

export type NotificationFields = {
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  type: string;
  title: string;
  body: string;
  entityId?: Types.ObjectId;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type NotificationDocument = HydratedDocument<NotificationFields>;

const notificationSchema = new Schema<NotificationFields>(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId },
    readAt: { type: Date },
  },
  { timestamps: true },
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = model<NotificationFields>('Notification', notificationSchema);
