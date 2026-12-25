import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { validateBody } from '../../middlewares/validate';
import { validateQuery } from '../../middlewares/validateQuery';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  assignMembersController,
  createProjectController,
  deleteProjectController,
  getProjectBoardController,
  getProjectController,
  listProjectsController,
  updateProjectController,
} from './project.controller';
import {
  assignMembersSchema,
  createProjectSchema,
  deleteProjectSchema,
  projectListQuerySchema,
  updateProjectSchema,
} from './project.validation';

export const projectRouter = Router();

projectRouter.use(authenticate);
projectRouter.get('/', validateQuery(projectListQuerySchema), asyncHandler(listProjectsController));
projectRouter.get('/:id', asyncHandler(getProjectController));
projectRouter.get('/:id/board', asyncHandler(getProjectBoardController));
projectRouter.post(
  '/',
  authorize('admin', 'manager'),
  validateBody(createProjectSchema),
  asyncHandler(createProjectController),
);
projectRouter.patch(
  '/:id',
  authorize('admin', 'manager'),
  validateBody(updateProjectSchema),
  asyncHandler(updateProjectController),
);
projectRouter.post(
  '/:id/members',
  authorize('admin', 'manager'),
  validateBody(assignMembersSchema),
  asyncHandler(assignMembersController),
);
projectRouter.delete(
  '/:id',
  authorize('admin', 'manager'),
  validateBody(deleteProjectSchema),
  asyncHandler(deleteProjectController),
);
