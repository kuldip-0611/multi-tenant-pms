import { redisDel, redisGet, redisSet } from '../../config/redis';
import { env } from '../../config/env';
import { UserRole, UserStatus } from '../../types/auth';

export type CachedSession = {
  sessionId: string;
  userId: string;
  organizationId: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
};

const sessionKey = (sessionId: string): string => `session:${sessionId}`;
const denyKey = (tokenId: string): string => `deny:jti:${tokenId}`;
const userSessionsKey = (userId: string): string => `user-sessions:${userId}`;

export const cacheSession = async (session: CachedSession): Promise<void> => {
  await redisSet(sessionKey(session.sessionId), JSON.stringify(session), env.refreshTokenTtlSeconds);
};

export const getCachedSession = async (sessionId: string): Promise<CachedSession | null> => {
  const raw = await redisGet(sessionKey(sessionId));
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as CachedSession;
  } catch {
    return null;
  }
};

export const deleteCachedSession = async (sessionId: string): Promise<void> => {
  await redisDel(sessionKey(sessionId));
};

export const denyAccessToken = async (tokenId: string): Promise<void> => {
  await redisSet(denyKey(tokenId), '1', env.accessTokenTtlSeconds);
};

export const isAccessTokenDenied = async (tokenId: string): Promise<boolean> => {
  const value = await redisGet(denyKey(tokenId));
  return value === '1';
};

export const rememberUserSession = async (userId: string, sessionId: string): Promise<void> => {
  const existing = await redisGet(userSessionsKey(userId));
  const sessionIds = existing ? (JSON.parse(existing) as string[]) : [];
  if (!sessionIds.includes(sessionId)) {
    sessionIds.push(sessionId);
  }
  await redisSet(userSessionsKey(userId), JSON.stringify(sessionIds), env.refreshTokenTtlSeconds);
};

export const clearUserSessionsCache = async (userId: string): Promise<void> => {
  const existing = await redisGet(userSessionsKey(userId));
  if (!existing) {
    return;
  }

  const sessionIds = JSON.parse(existing) as string[];
  await redisDel(userSessionsKey(userId), ...sessionIds.map(sessionKey));
};
