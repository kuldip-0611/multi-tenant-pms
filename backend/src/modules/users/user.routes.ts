import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { validateBody } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createUserController,
  listUsersController,
  updateUserController,
  updateUserRoleController,
  updateUserStatusController,
} from './user.controller';
import {
  createUserSchema,
  updateRoleSchema,
  updateStatusSchema,
  updateUserSchema,
} from './user.validation';

export const userRouter = Router();

userRouter.use(authenticate, authorize('admin'));

userRouter.get('/', asyncHandler(listUsersController));
userRouter.post('/', validateBody(createUserSchema), asyncHandler(createUserController));
userRouter.patch('/:id', validateBody(updateUserSchema), asyncHandler(updateUserController));
userRouter.patch('/:id/role', validateBody(updateRoleSchema), asyncHandler(updateUserRoleController));
userRouter.patch('/:id/status', validateBody(updateStatusSchema), asyncHandler(updateUserStatusController));
