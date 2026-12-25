import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../types/auth';
import { AppError } from '../utils/errors';

export const authorize =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
      return;
    }

    next();
  };

export const requireSameOrganization = (resourceOrganizationId: string, requestOrganizationId: string): void => {
  if (resourceOrganizationId !== requestOrganizationId) {
    throw new AppError(404, 'NOT_FOUND', 'Resource not found');
  }
};
