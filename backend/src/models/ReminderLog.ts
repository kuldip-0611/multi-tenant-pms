import { Schema, Types, model } from 'mongoose';

export type ReminderLogFields = {
  organizationId: Types.ObjectId;
  taskId: Types.ObjectId;
  recipientId: Types.ObjectId;
  reminderType: 'due_soon' | 'overdue';
  windowKey: string;
  jobRunId: string;
  createdAt: Date;
};

const reminderLogSchema = new Schema<ReminderLogFields>(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
    taskId: { type: Schema.Types.ObjectId, required: true },
    recipientId: { type: Schema.Types.ObjectId, required: true },
    reminderType: { type: String, enum: ['due_soon', 'overdue'], required: true },
    windowKey: { type: String, required: true },
    jobRunId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

reminderLogSchema.index(
  { taskId: 1, recipientId: 1, reminderType: 1, windowKey: 1 },
  { unique: true },
);

export const ReminderLog = model<ReminderLogFields>('ReminderLog', reminderLogSchema);
