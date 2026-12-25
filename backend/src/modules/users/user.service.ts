import { Types } from 'mongoose';
import { env } from '../../config/env';
import { User, UserDocument } from '../../models/User';
import { AuthUser } from '../../types/auth';
import { generateSecureToken, hashToken } from '../../utils/crypto';
import { sendVerificationEmail } from '../../utils/email';
import { AppError } from '../../utils/errors';
import { hashPassword } from '../../utils/password';
import { cacheSession, clearUserSessionsCache } from '../auth/sessionCache';
import { revokeUserSessions } from '../auth/auth.service';
import { Session } from '../../models/Session';
import { recordActivity } from '../activity/activity.service';
import { CreateUserInput, UpdateRoleInput, UpdateStatusInput, UpdateUserInput } from './user.validation';

const publicUser = (user: UserDocument) => ({
  id: String(user._id),
  organizationId: String(user.organizationId),
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  isVerified: user.isVerified,
  createdAt: user.createdAt,
});

const findOrgUser = async (userId: string, organizationId: string): Promise<UserDocument> => {
  if (!Types.ObjectId.isValid(userId)) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const user = await User.findOne({ _id: userId, organizationId });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  return user;
};

const refreshCachedSessionsForUser = async (user: UserDocument): Promise<void> => {
  const sessions = await Session.find({
    userId: user._id,
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  await Promise.all(
    sessions.map((session) =>
      cacheSession({
        sessionId: String(session._id),
        userId: String(user._id),
        organizationId: String(user.organizationId),
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        isVerified: user.isVerified,
      }),
    ),
  );
};

export const listUsers = async (actor: AuthUser) => {
  const users = await User.find({ organizationId: actor.organizationId }).sort({ createdAt: -1 });
  return users.map(publicUser);
};

export const createUser = async (actor: AuthUser, input: CreateUserInput) => {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const rawToken = generateSecureToken();
  const user = await User.create({
    organizationId: actor.organizationId,
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: input.role,
    status: 'active',
    isVerified: false,
    verificationTokenHash: hashToken(rawToken),
    verificationExpiresAt: new Date(Date.now() + env.verificationTokenTtlMinutes * 60 * 1000),
  });

  const verificationUrl = `${env.clientOrigin}/verify-email?token=${rawToken}`;
  const emailResult = await sendVerificationEmail(user.email, user.name, verificationUrl);

  return {
    user: publicUser(user),
    previewUrl: env.isProduction ? undefined : emailResult.previewUrl,
  };
};

export const updateUser = async (actor: AuthUser, userId: string, input: UpdateUserInput) => {
  const user = await findOrgUser(userId, actor.organizationId);
  if (input.name) {
    user.name = input.name;
  }
  await user.save();
  await refreshCachedSessionsForUser(user);
  return publicUser(user);
};

export const updateUserRole = async (actor: AuthUser, userId: string, input: UpdateRoleInput) => {
  const user = await findOrgUser(userId, actor.organizationId);

  if (String(user._id) === actor.id && input.role !== 'admin') {
    throw new AppError(400, 'INVALID_ROLE_CHANGE', 'You cannot remove your own admin role');
  }

  if (user.role === 'admin' && input.role !== 'admin') {
    const adminCount = await User.countDocuments({
      organizationId: actor.organizationId,
      role: 'admin',
      status: 'active',
    });
    if (adminCount <= 1) {
      throw new AppError(400, 'LAST_ADMIN', 'Organization must keep at least one active admin');
    }
  }

  const previousRole = user.role;
  const updated = await User.findOneAndUpdate(
    { _id: user._id, organizationId: actor.organizationId, role: previousRole },
    { $set: { role: input.role } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    throw new AppError(409, 'VERSION_CONFLICT', 'User role was updated by someone else. Reload and try again.');
  }

  await refreshCachedSessionsForUser(updated);
  await recordActivity({
    actor,
    action: 'USER_ROLE_CHANGED',
    entityType: 'user',
    entityId: String(updated._id),
    previousValue: { role: previousRole },
    updatedValue: { role: updated.role },
  });
  return publicUser(updated);
};

export const updateUserStatus = async (actor: AuthUser, userId: string, input: UpdateStatusInput) => {
  const user = await findOrgUser(userId, actor.organizationId);

  if (String(user._id) === actor.id && input.status === 'inactive') {
    throw new AppError(400, 'INVALID_STATUS_CHANGE', 'You cannot deactivate your own account');
  }

  if (user.role === 'admin' && input.status === 'inactive') {
    const adminCount = await User.countDocuments({
      organizationId: actor.organizationId,
      role: 'admin',
      status: 'active',
    });
    if (adminCount <= 1) {
      throw new AppError(400, 'LAST_ADMIN', 'Organization must keep at least one active admin');
    }
  }

  user.status = input.status;
  await user.save();

  if (input.status === 'inactive') {
    await revokeUserSessions(String(user._id));
  } else {
    await clearUserSessionsCache(String(user._id));
  }

  return publicUser(user);
};
