import { Request, Response } from 'express';
import { REFRESH_COOKIE_NAME, clearRefreshCookie, setRefreshCookie } from '../../utils/cookies';
import { verifyAccessToken } from '../../utils/tokens';
import {
  getCurrentUser,
  login,
  logout,
  refreshSession,
  registerOrganization,
  resendVerification,
  verifyEmail,
} from './auth.service';

const requestMeta = (req: Request) => ({
  userAgent: req.headers['user-agent'],
  ipAddress: req.ip,
});

export const registerOrganizationController = async (req: Request, res: Response): Promise<void> => {
  const result = await registerOrganization(req.body);
  res.status(201).json({ success: true, data: result });
};

export const verifyEmailController = async (req: Request, res: Response): Promise<void> => {
  const result = await verifyEmail(req.body);
  res.status(200).json({ success: true, data: result });
};

export const resendVerificationController = async (req: Request, res: Response): Promise<void> => {
  const result = await resendVerification(req.body);
  res.status(200).json({ success: true, data: result });
};

export const loginController = async (req: Request, res: Response): Promise<void> => {
  const result = await login(req.body, requestMeta(req));
  setRefreshCookie(res, result.refreshToken);
  res.status(200).json({
    success: true,
    data: {
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
    },
  });
};

export const refreshController = async (req: Request, res: Response): Promise<void> => {
  const result = await refreshSession(req.cookies?.[REFRESH_COOKIE_NAME], requestMeta(req));
  setRefreshCookie(res, result.refreshToken);
  res.status(200).json({
    success: true,
    data: {
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
    },
  });
};

export const logoutController = async (req: Request, res: Response): Promise<void> => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  let tokenId: string | undefined;

  if (token) {
    try {
      tokenId = verifyAccessToken(token).jti;
    } catch {
      tokenId = undefined;
    }
  }

  await logout(req.cookies?.[REFRESH_COOKIE_NAME], tokenId);
  clearRefreshCookie(res);
  res.status(200).json({ success: true, data: { message: 'Logged out' } });
};

export const meController = async (req: Request, res: Response): Promise<void> => {
  const result = await getCurrentUser(req.user!.id, req.user!.organizationId);
  res.status(200).json({ success: true, data: result });
};
