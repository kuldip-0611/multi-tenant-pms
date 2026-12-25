import { Request, Response, Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { getDashboardStats } from './dashboard.service';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/stats',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const data = await getDashboardStats(req.user!);
    res.status(200).json({ success: true, data });
  }),
);
