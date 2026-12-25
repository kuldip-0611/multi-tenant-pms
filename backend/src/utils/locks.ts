import { v4 as uuidv4 } from 'uuid';
import { redisDel, redisSetNx } from '../config/redis';
import { JobLock } from '../models/JobLock';

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && (error as { code: number }).code === 11000;

export const acquireJobLock = async (key: string, ttlMs: number): Promise<string | null> => {
  const owner = uuidv4();
  const redisLocked = await redisSetNx(`lock:${key}`, owner, Math.ceil(ttlMs / 1000));
  if (!redisLocked) {
    return null;
  }

  const now = new Date();
  const lockedUntil = new Date(Date.now() + ttlMs);

  const updated = await JobLock.findOneAndUpdate(
    { key, lockedUntil: { $lte: now } },
    { $set: { lockedUntil, owner } },
    { returnDocument: 'after' },
  );

  if (updated) {
    return owner;
  }

  try {
    await JobLock.create({ key, owner, lockedUntil });
    return owner;
  } catch (error) {
    if (isDuplicateKey(error)) {
      await redisDel(`lock:${key}`);
      return null;
    }
    throw error;
  }
};

export const releaseJobLock = async (key: string, owner: string): Promise<void> => {
  await JobLock.updateOne({ key, owner }, { $set: { lockedUntil: new Date(0) } });
  await redisDel(`lock:${key}`);
};
