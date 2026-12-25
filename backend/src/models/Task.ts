import { HydratedDocument, Schema, Types, model } from 'mongoose';
import { TASK_PRIORITIES, TASK_STATUSES, TaskPriority, TaskStatus } from '../types/domain';

export type TaskFields = {
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  title: string;
  description: string;
  assigneeId: Types.ObjectId;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: Date;
  createdBy: Types.ObjectId;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type TaskDocument = HydratedDocument<TaskFields>;

const taskSchema = new Schema<TaskFields>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 4000 },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    priority: { type: String, enum: TASK_PRIORITIES, required: true },
    status: { type: String, enum: TASK_STATUSES, default: 'To Do' },
    dueDate: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true },
);

taskSchema.index({ organizationId: 1, status: 1, dueDate: 1 });
taskSchema.index({ organizationId: 1, projectId: 1, status: 1 });
taskSchema.index({ organizationId: 1, assigneeId: 1, status: 1 });
taskSchema.index({ organizationId: 1, createdAt: -1 });
taskSchema.index({ organizationId: 1, title: 1 });

export const Task = model<TaskFields>('Task', taskSchema);
