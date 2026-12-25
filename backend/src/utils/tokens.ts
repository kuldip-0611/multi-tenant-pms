import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { AccessTokenPayload, UserRole } from '../types/auth';
import { generateSecureToken } from './crypto';

export const createAccessToken = (payload: Omit<AccessTokenPayload, 'jti'>): { token: string; jti: string } => {
  const jti = uuidv4();
  const token = jwt.sign({ ...payload, jti }, env.accessTokenSecret, {
    expiresIn: env.accessTokenTtlSeconds,
  });

  return { token, jti };
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const decoded = jwt.verify(token, env.accessTokenSecret);

  if (typeof decoded === 'string') {
    throw new Error('Invalid access token');
  }

  return {
    sub: String(decoded.sub),
    organizationId: String(decoded.organizationId),
    role: decoded.role as UserRole,
    sessionId: String(decoded.sessionId),
    jti: String(decoded.jti),
  };
};

export const createRefreshToken = (): string => generateSecureToken(48);

export const getAccessTokenExpiryDate = (): Date =>
  new Date(Date.now() + env.accessTokenTtlSeconds * 1000);

export const getRefreshTokenExpiryDate = (): Date =>
  new Date(Date.now() + env.refreshTokenTtlSeconds * 1000);
