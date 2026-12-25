import { z } from 'zod';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../types/domain';

export const taskListQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  projectId: z.string().optional(),
  assigneeId: z.string().optional(),
  sortBy: z.enum(['dueDate', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).optional().default(''),
  projectId: z.string().min(1),
  assigneeId: z.string().min(1),
  priority: z.enum(TASK_PRIORITIES),
  dueDate: z.coerce.date(),
});

export const updateTaskSchema = z.object({
  version: z.number().int().min(1),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: z.coerce.date().optional(),
});

export const updateTaskStatusSchema = z.object({
  version: z.number().int().min(1),
  status: z.enum(TASK_STATUSES),
});

export const assignTaskSchema = z.object({
  version: z.number().int().min(1),
  assigneeId: z.string().min(1),
});

export const deleteTaskSchema = z.object({
  version: z.number().int().min(1),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;
