import { Request, Response, Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { User } from '../../models/User';
import { asyncHandler } from '../../utils/asyncHandler';

export const directoryRouter = Router();

directoryRouter.get(
  '/',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const users = await User.find({
      organizationId: req.user!.organizationId,
      status: 'active',
    })
      .select('name email role')
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      data: users.map((user) => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      })),
    });
  }),
);
