import Redis from 'ioredis';
import { env } from './env';

let redisClient: Redis | null = null;

export const getRedis = (): Redis | null => redisClient;

export const connectRedis = async (): Promise<void> => {
  if (!env.redisUrl) {
    return;
  }

  const client = new Redis(env.redisUrl, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: true,
  });

  try {
    await client.connect();
    redisClient = client;
  } catch {
    redisClient = null;
    client.disconnect();
  }
};

export const redisGet = async (key: string): Promise<string | null> => {
  if (!redisClient) {
    return null;
  }

  try {
    return await redisClient.get(key);
  } catch {
    return null;
  }
};

export const redisSet = async (key: string, value: string, ttlSeconds: number): Promise<void> => {
  if (!redisClient) {
    return;
  }

  try {
    await redisClient.set(key, value, 'EX', ttlSeconds);
  } catch {
    return;
  }
};

export const redisDel = async (...keys: string[]): Promise<void> => {
  if (!redisClient || keys.length === 0) {
    return;
  }

  try {
    await redisClient.del(...keys);
  } catch {
    return;
  }
};

export const redisIncrWithTtl = async (key: string, ttlSeconds: number): Promise<number | null> => {
  if (!redisClient) {
    return null;
  }

  try {
    const count = await redisClient.incr(key);
    if (count === 1) {
      await redisClient.expire(key, ttlSeconds);
    }
    return count;
  } catch {
    return null;
  }
};

export const redisSetNx = async (key: string, value: string, ttlSeconds: number): Promise<boolean> => {
  if (!redisClient) {
    return true;
  }

  try {
    const result = await redisClient.set(key, value, 'EX', ttlSeconds, 'NX');
    return result === 'OK';
  } catch {
    return true;
  }
};
