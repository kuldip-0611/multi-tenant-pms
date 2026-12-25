import { Request, Response } from 'express';
import {
  assignProjectMembers,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from './project.service';
import { getProjectBoard } from '../tasks/task.service';

type QueryRequest = Request & { validatedQuery: { search?: string; page: number; limit: number } };

export const listProjectsController = async (req: Request, res: Response): Promise<void> => {
  const query = (req as QueryRequest).validatedQuery;
  const data = await listProjects(req.user!, query);
  res.status(200).json({ success: true, data });
};

export const getProjectController = async (req: Request, res: Response): Promise<void> => {
  const data = await getProject(req.user!, String(req.params.id));
  res.status(200).json({ success: true, data });
};

export const getProjectBoardController = async (req: Request, res: Response): Promise<void> => {
  const data = await getProjectBoard(req.user!, String(req.params.id));
  res.status(200).json({ success: true, data });
};

export const createProjectController = async (req: Request, res: Response): Promise<void> => {
  const data = await createProject(req.user!, req.body);
  res.status(201).json({ success: true, data });
};

export const updateProjectController = async (req: Request, res: Response): Promise<void> => {
  const data = await updateProject(req.user!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data });
};

export const assignMembersController = async (req: Request, res: Response): Promise<void> => {
  const data = await assignProjectMembers(req.user!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data });
};

export const deleteProjectController = async (req: Request, res: Response): Promise<void> => {
  await deleteProject(req.user!, String(req.params.id), req.body.version);
  res.status(200).json({ success: true, data: { message: 'Project deleted' } });
};
