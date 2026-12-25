import { Request, Response, Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { validateQuery } from '../../middlewares/validateQuery';
import { asyncHandler } from '../../utils/asyncHandler';
import { listActivity } from './activity.service';
import { z } from 'zod';

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const activityRouter = Router();

activityRouter.get(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  validateQuery(querySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const query = (req as Request & { validatedQuery: { page: number; limit: number } }).validatedQuery;
    const data = await listActivity(req.user!, query.page, query.limit);
    res.status(200).json({ success: true, data });
  }),
);
