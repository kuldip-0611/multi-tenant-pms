import { Request, Response } from 'express';
import {
  assignTask,
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
  updateTaskStatus,
} from './task.service';
import { TaskListQuery } from './task.validation';

type QueryRequest = Request & { validatedQuery: TaskListQuery };

export const listTasksController = async (req: Request, res: Response): Promise<void> => {
  const data = await listTasks(req.user!, (req as QueryRequest).validatedQuery);
  res.status(200).json({ success: true, data });
};

export const getTaskController = async (req: Request, res: Response): Promise<void> => {
  const data = await getTask(req.user!, String(req.params.id));
  res.status(200).json({ success: true, data });
};

export const createTaskController = async (req: Request, res: Response): Promise<void> => {
  const data = await createTask(req.user!, req.body);
  res.status(201).json({ success: true, data });
};

export const updateTaskController = async (req: Request, res: Response): Promise<void> => {
  const data = await updateTask(req.user!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data });
};

export const updateTaskStatusController = async (req: Request, res: Response): Promise<void> => {
  const data = await updateTaskStatus(req.user!, String(req.params.id), req.body.version, req.body.status);
  res.status(200).json({ success: true, data });
};

export const assignTaskController = async (req: Request, res: Response): Promise<void> => {
  const data = await assignTask(req.user!, String(req.params.id), req.body.version, req.body.assigneeId);
  res.status(200).json({ success: true, data });
};

export const deleteTaskController = async (req: Request, res: Response): Promise<void> => {
  await deleteTask(req.user!, String(req.params.id), req.body.version);
  res.status(200).json({ success: true, data: { message: 'Task deleted' } });
};
