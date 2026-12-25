import { NextFunction, Request, Response } from 'express';
import { Session } from '../models/Session';
import { User } from '../models/User';
import { getCachedSession, cacheSession, isAccessTokenDenied } from '../modules/auth/sessionCache';
import { AppError } from '../utils/errors';
import { verifyAccessToken } from '../utils/tokens';

const extractBearerToken = (header?: string): string | null => {
  if (!header) {
    return null;
  }

  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  return token;
};

export const authenticate = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      const expired = error instanceof Error && error.name === 'TokenExpiredError';
      throw new AppError(
        401,
        expired ? 'ACCESS_TOKEN_EXPIRED' : 'ACCESS_TOKEN_INVALID',
        expired ? 'Access token expired' : 'Invalid access token',
      );
    }

    if (await isAccessTokenDenied(payload.jti)) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer valid');
    }

    const cached = await getCachedSession(payload.sessionId);
    if (cached) {
      if (cached.status !== 'active') {
        throw new AppError(401, 'ACCOUNT_INACTIVE', 'Account is deactivated');
      }
      if (!cached.isVerified) {
        throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email to continue');
      }
      if (cached.organizationId !== payload.organizationId || cached.userId !== payload.sub) {
        throw new AppError(401, 'ACCESS_TOKEN_INVALID', 'Invalid access token');
      }

      req.user = {
        id: cached.userId,
        organizationId: cached.organizationId,
        email: cached.email,
        name: cached.name,
        role: cached.role,
        status: cached.status,
        isVerified: cached.isVerified,
        sessionId: cached.sessionId,
        tokenId: payload.jti,
      };
      next();
      return;
    }

    const session = await Session.findById(payload.sessionId);
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer valid');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw new AppError(401, 'ACCESS_TOKEN_INVALID', 'Invalid access token');
    }
    if (user.status !== 'active') {
      throw new AppError(401, 'ACCOUNT_INACTIVE', 'Account is deactivated');
    }
    if (!user.isVerified) {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email to continue');
    }
    if (String(user.organizationId) !== payload.organizationId) {
      throw new AppError(401, 'ACCESS_TOKEN_INVALID', 'Invalid access token');
    }

    await cacheSession({
      sessionId: String(session._id),
      userId: String(user._id),
      organizationId: String(user.organizationId),
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      isVerified: user.isVerified,
    });

    req.user = {
      id: String(user._id),
      organizationId: String(user.organizationId),
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      isVerified: user.isVerified,
      sessionId: String(session._id),
      tokenId: payload.jti,
    };

    next();
  } catch (error) {
    next(error);
  }
};
