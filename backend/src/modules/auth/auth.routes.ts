import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authRateLimiter, loginRateLimiter, refreshRateLimiter } from '../../middlewares/rateLimit';
import { validateBody } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerOrganizationController,
  resendVerificationController,
  verifyEmailController,
} from './auth.controller';
import {
  loginSchema,
  registerOrganizationSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from './auth.validation';

export const authRouter = Router();

authRouter.post(
  '/register-organization',
  authRateLimiter,
  validateBody(registerOrganizationSchema),
  asyncHandler(registerOrganizationController),
);
authRouter.post(
  '/verify-email',
  authRateLimiter,
  validateBody(verifyEmailSchema),
  asyncHandler(verifyEmailController),
);
authRouter.post(
  '/resend-verification',
  authRateLimiter,
  validateBody(resendVerificationSchema),
  asyncHandler(resendVerificationController),
);
authRouter.post('/login', loginRateLimiter, validateBody(loginSchema), asyncHandler(loginController));
authRouter.post('/refresh', refreshRateLimiter, asyncHandler(refreshController));
authRouter.post('/logout', asyncHandler(logoutController));
authRouter.get('/me', authenticate, asyncHandler(meController));
