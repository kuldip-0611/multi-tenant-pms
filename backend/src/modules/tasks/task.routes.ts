import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { validateBody } from '../../middlewares/validate';
import { validateQuery } from '../../middlewares/validateQuery';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  assignTaskController,
  createTaskController,
  deleteTaskController,
  getTaskController,
  listTasksController,
  updateTaskController,
  updateTaskStatusController,
} from './task.controller';
import {
  assignTaskSchema,
  createTaskSchema,
  deleteTaskSchema,
  taskListQuerySchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from './task.validation';

export const taskRouter = Router();

taskRouter.use(authenticate);
taskRouter.get('/', validateQuery(taskListQuerySchema), asyncHandler(listTasksController));
taskRouter.get('/:id', asyncHandler(getTaskController));
taskRouter.post(
  '/',
  authorize('admin', 'manager'),
  validateBody(createTaskSchema),
  asyncHandler(createTaskController),
);
taskRouter.patch(
  '/:id',
  authorize('admin', 'manager'),
  validateBody(updateTaskSchema),
  asyncHandler(updateTaskController),
);
taskRouter.patch(
  '/:id/status',
  validateBody(updateTaskStatusSchema),
  asyncHandler(updateTaskStatusController),
);
taskRouter.patch(
  '/:id/assign',
  authorize('admin', 'manager'),
  validateBody(assignTaskSchema),
  asyncHandler(assignTaskController),
);
taskRouter.delete(
  '/:id',
  authorize('admin', 'manager'),
  validateBody(deleteTaskSchema),
  asyncHandler(deleteTaskController),
);
