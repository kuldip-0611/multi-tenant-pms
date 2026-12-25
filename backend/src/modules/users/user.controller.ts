import { Request, Response } from 'express';
import {
  createUser,
  listUsers,
  updateUser,
  updateUserRole,
  updateUserStatus,
} from './user.service';

export const listUsersController = async (req: Request, res: Response): Promise<void> => {
  const users = await listUsers(req.user!);
  res.status(200).json({ success: true, data: users });
};

export const createUserController = async (req: Request, res: Response): Promise<void> => {
  const result = await createUser(req.user!, req.body);
  res.status(201).json({ success: true, data: result });
};

export const updateUserController = async (req: Request, res: Response): Promise<void> => {
  const user = await updateUser(req.user!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data: user });
};

export const updateUserRoleController = async (req: Request, res: Response): Promise<void> => {
  const user = await updateUserRole(req.user!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data: user });
};

export const updateUserStatusController = async (req: Request, res: Response): Promise<void> => {
  const user = await updateUserStatus(req.user!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data: user });
};
