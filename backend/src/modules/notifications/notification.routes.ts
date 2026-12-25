import { Request, Response, Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { listNotifications, markNotificationRead } from './notification.service';

export const notificationRouter = Router();

notificationRouter.use(authenticate);
notificationRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const data = await listNotifications(req.user!);
    res.status(200).json({ success: true, data });
  }),
);
notificationRouter.patch(
  '/:id/read',
  asyncHandler(async (req: Request, res: Response) => {
    const data = await markNotificationRead(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data });
  }),
);
