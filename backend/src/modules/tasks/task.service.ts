import { Types } from 'mongoose';
import { Project } from '../../models/Project';
import { Task, TaskDocument } from '../../models/Task';
import { User } from '../../models/User';
import { publishToRoom } from '../../realtime/bus';
import { AuthUser } from '../../types/auth';
import { AppError } from '../../utils/errors';
import { recordActivity } from '../activity/activity.service';
import { createNotification } from '../notifications/notification.service';
import {
  CreateTaskInput,
  TaskListQuery,
  UpdateTaskInput,
} from './task.validation';

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const publicTask = (task: TaskDocument) => ({
  id: String(task._id),
  organizationId: String(task.organizationId),
  projectId: String(task.projectId),
  title: task.title,
  description: task.description,
  assigneeId: String(task.assigneeId),
  priority: task.priority,
  status: task.status,
  dueDate: task.dueDate,
  createdBy: String(task.createdBy),
  version: task.version,
  overdue: task.status !== 'Completed' && task.dueDate.getTime() < Date.now(),
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
});

const emitTaskEvent = (task: ReturnType<typeof publicTask>, event: string): void => {
  publishToRoom(`org:${task.organizationId}:staff`, event, task);
  publishToRoom(`user:${task.assigneeId}`, event, task);
  publishToRoom(`project:${task.projectId}`, event, task);
};

const findVisibleTask = async (actor: AuthUser, taskId: string): Promise<TaskDocument> => {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }

  const filter: Record<string, unknown> = {
    _id: taskId,
    organizationId: actor.organizationId,
  };
  if (actor.role === 'employee') {
    filter.assigneeId = actor.id;
  }

  const task = await Task.findOne(filter);
  if (!task) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }
  return task;
};

const assertAssignable = async (
  organizationId: string,
  projectId: string,
  assigneeId: string,
): Promise<void> => {
  const [project, assignee] = await Promise.all([
    Project.findOne({ _id: projectId, organizationId, deleting: false }),
    User.findOne({ _id: assigneeId, organizationId, status: 'active' }),
  ]);

  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }
  if (!assignee) {
    throw new AppError(400, 'INVALID_ASSIGNEE', 'Assignee must be an active user in this organization');
  }
  if (!project.memberIds.map(String).includes(assigneeId)) {
    throw new AppError(400, 'ASSIGNEE_NOT_IN_PROJECT', 'Assignee must be a member of the project');
  }
};

export const listTasks = async (actor: AuthUser, query: TaskListQuery) => {
  const filter: Record<string, unknown> = { organizationId: actor.organizationId };

  if (actor.role === 'employee') {
    filter.assigneeId = actor.id;
  } else if (query.assigneeId) {
    filter.assigneeId = query.assigneeId;
  }

  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.projectId) filter.projectId = query.projectId;
  if (query.search) filter.title = { $regex: escapeRegex(query.search), $options: 'i' };
  if (query.overdue) {
    filter.status = { $ne: 'Completed' };
    filter.dueDate = { $lt: new Date() };
  }

  const sort: Record<string, 1 | -1> = {
    [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1,
  };

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Task.countDocuments(filter),
  ]);

  return {
    items: tasks.map(publicTask),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit) || 1,
  };
};

export const getTask = async (actor: AuthUser, taskId: string) => publicTask(await findVisibleTask(actor, taskId));

export const getProjectBoard = async (actor: AuthUser, projectId: string) => {
  const project = await Project.findOne({
    _id: projectId,
    organizationId: actor.organizationId,
    deleting: false,
  });
  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }
  if (actor.role === 'employee' && !project.memberIds.map(String).includes(actor.id)) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  const filter: Record<string, unknown> = {
    organizationId: actor.organizationId,
    projectId,
  };
  if (actor.role === 'employee') {
    filter.assigneeId = actor.id;
  }

  const tasks = await Task.find(filter).sort({ dueDate: 1 }).limit(200);
  return tasks.map(publicTask);
};

export const createTask = async (actor: AuthUser, input: CreateTaskInput) => {
  await assertAssignable(actor.organizationId, input.projectId, input.assigneeId);

  const task = await Task.create({
    organizationId: actor.organizationId,
    projectId: input.projectId,
    title: input.title,
    description: input.description,
    assigneeId: input.assigneeId,
    priority: input.priority,
    status: 'To Do',
    dueDate: input.dueDate,
    createdBy: actor.id,
    version: 1,
  });

  const payload = publicTask(task);
  await recordActivity({
    actor,
    action: 'TASK_CREATED',
    entityType: 'task',
    entityId: payload.id,
    updatedValue: { title: payload.title, assigneeId: payload.assigneeId, status: payload.status },
  });
  await createNotification({
    organizationId: actor.organizationId,
    userId: payload.assigneeId,
    type: 'TASK_ASSIGNED',
    title: 'New task assigned',
    body: payload.title,
    entityId: payload.id,
  });
  emitTaskEvent(payload, 'task:created');
  return payload;
};

const conflictOrMissing = async (actor: AuthUser, taskId: string): Promise<never> => {
  const exists = await Task.exists({ _id: taskId, organizationId: actor.organizationId });
  throw new AppError(
    exists ? 409 : 404,
    exists ? 'VERSION_CONFLICT' : 'NOT_FOUND',
    exists ? 'Task was updated by someone else. Reload and try again.' : 'Task not found',
  );
};

export const updateTask = async (actor: AuthUser, taskId: string, input: UpdateTaskInput) => {
  const current = await findVisibleTask(actor, taskId);
  if (actor.role === 'employee') {
    throw new AppError(403, 'FORBIDDEN', 'Employees can only update task status');
  }

  const updated = await Task.findOneAndUpdate(
    { _id: current._id, organizationId: actor.organizationId, version: input.version },
    {
      $set: {
        ...(input.title ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.priority ? { priority: input.priority } : {}),
        ...(input.dueDate ? { dueDate: input.dueDate } : {}),
      },
      $inc: { version: 1 },
    },
    { returnDocument: 'after' },
  );

  if (!updated) {
    await conflictOrMissing(actor, taskId);
  }

  const payload = publicTask(updated!);
  await recordActivity({
    actor,
    action: 'TASK_UPDATED',
    entityType: 'task',
    entityId: payload.id,
    previousValue: { title: current.title, priority: current.priority, version: current.version },
    updatedValue: { title: payload.title, priority: payload.priority, version: payload.version },
  });
  emitTaskEvent(payload, 'task:updated');
  return payload;
};

export const updateTaskStatus = async (
  actor: AuthUser,
  taskId: string,
  version: number,
  status: TaskDocument['status'],
) => {
  const current = await findVisibleTask(actor, taskId);
  const filter: Record<string, unknown> = {
    _id: current._id,
    organizationId: actor.organizationId,
    version,
  };
  if (actor.role === 'employee') {
    filter.assigneeId = actor.id;
  }

  const updated = await Task.findOneAndUpdate(
    filter,
    { $set: { status }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    await conflictOrMissing(actor, taskId);
  }

  const payload = publicTask(updated!);
  await recordActivity({
    actor,
    action: 'TASK_STATUS_CHANGED',
    entityType: 'task',
    entityId: payload.id,
    previousValue: { status: current.status, version: current.version },
    updatedValue: { status: payload.status, version: payload.version },
  });
  emitTaskEvent(payload, 'task:statusChanged');
  return payload;
};

export const assignTask = async (actor: AuthUser, taskId: string, version: number, assigneeId: string) => {
  const current = await findVisibleTask(actor, taskId);
  await assertAssignable(actor.organizationId, String(current.projectId), assigneeId);

  const updated = await Task.findOneAndUpdate(
    { _id: current._id, organizationId: actor.organizationId, version },
    { $set: { assigneeId }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    await conflictOrMissing(actor, taskId);
  }

  const payload = publicTask(updated!);
  await recordActivity({
    actor,
    action: 'TASK_ASSIGNED',
    entityType: 'task',
    entityId: payload.id,
    previousValue: { assigneeId: String(current.assigneeId) },
    updatedValue: { assigneeId: payload.assigneeId },
  });
  await createNotification({
    organizationId: actor.organizationId,
    userId: payload.assigneeId,
    type: 'TASK_ASSIGNED',
    title: 'Task assigned to you',
    body: payload.title,
    entityId: payload.id,
  });
  emitTaskEvent(payload, 'task:assigned');
  publishToRoom(`user:${String(current.assigneeId)}`, 'task:assigned', payload);
  return payload;
};

export const deleteTask = async (actor: AuthUser, taskId: string, version: number) => {
  const deleted = await Task.findOneAndDelete({
    _id: taskId,
    organizationId: actor.organizationId,
    version,
  });

  if (!deleted) {
    await conflictOrMissing(actor, taskId);
  }

  const payload = publicTask(deleted!);
  await recordActivity({
    actor,
    action: 'TASK_DELETED',
    entityType: 'task',
    entityId: payload.id,
    previousValue: { title: payload.title, status: payload.status },
  });
  emitTaskEvent(payload, 'task:deleted');
};
